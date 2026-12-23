import ky from "ky";
import { logDebug, logError } from "./logger";
import { findHashtags } from "./match";
import type { VideoDetails } from "./match";
import { useSettingsStore } from "./settings";

/** 유튜브 내부 player API의 엔드포인트입니다. API 키가 필요 없습니다. */
const PLAYER_ENDPOINT = "https://www.youtube.com/youtubei/v1/player";

/** 요청에 넣는 웹 클라이언트 버전입니다. 오래된 버전도 동작하므로 고정합니다. */
const CLIENT_VERSION = "2.20240101.00.00";

/** 응답에서 받을 필드입니다. 필요한 필드만 받아 전송량을 줄입니다. */
const FIELD_MASK = [
    "videoDetails.videoId",
    "videoDetails.shortDescription",
    "playabilityStatus.status",
    "microformat.playerMicroformatRenderer(publishDate,ownerProfileUrl,liveBroadcastDetails)",
].join(",");

/** 동시에 보낼 수 있는 최대 요청 수입니다. */
const MAX_CONCURRENT_REQUESTS = 12;

/** 이 횟수만큼 연속으로 실패하면 요청을 잠시 멈춥니다. */
const MAX_CONSECUTIVE_FAILURES = 5;

/** 요청을 멈추는 시간(밀리초)입니다. */
const SUSPEND_MS = 5 * 60 * 1000;

/** 확정된 조회 결과입니다. 실패는 null로 저장합니다. */
const settled = new Map<string, VideoDetails | null>();

/** 진행 중이거나 자리를 기다리는 조회입니다. */
const pending = new Map<string, Promise<VideoDetails | null>>();

/** 자리가 나면 호출할 함수들입니다. 먼저 기다린 요청부터 자리를 받습니다. */
const slotWaiters: (() => void)[] = [];

/** 지금 보내고 있는 요청 수입니다. */
let activeRequests = 0;

/** 연속 실패 횟수입니다. 성공하면 0으로 돌립니다. */
let consecutiveFailures = 0;

/** 요청 중지가 끝나는 시각(epoch 밀리초)입니다. 이 시각 전까지는 새 요청을 보내지 않습니다. */
let suspendedUntil = 0;

/**
 * 영상 정보를 캐시에서 꺼냅니다. 조회를 시작하지는 않습니다.
 * @returns 확정된 정보입니다. 조회에 실패했거나 요청이 중지돼 조회할 수 없으면 null, 아직 모르면(조회 전 또는 진행 중) undefined를 반환합니다.
 */
export function readVideoDetails(
    videoId: string,
): VideoDetails | null | undefined {
    const cached = settled.get(videoId);
    if (cached !== undefined) {
        return cached;
    }

    return isSuspended() && !pending.has(videoId) ? null : undefined;
}

/**
 * 영상 정보를 조회합니다. 같은 영상은 한 번만 요청하고, 확정된 결과는 메모리에 캐시합니다.
 * 이 함수는 거부되지 않습니다. 실패하면 null로 끝납니다.
 * @returns 조회한 정보입니다. 실패하거나, 요청이 중지됐거나 설정이 꺼져 조회하지 못했으면 null을 반환합니다.
 */
export function fetchVideoDetails(
    videoId: string,
): Promise<VideoDetails | null> {
    const cached = settled.get(videoId);
    if (cached !== undefined) {
        return Promise.resolve(cached);
    }

    const inFlight = pending.get(videoId);
    if (inFlight !== undefined) {
        return inFlight;
    }

    // 요청 없이 바로 끝나는 경우에도 아래 set 다음에 지워지도록 Promise에 연결
    const request = loadVideoDetails(videoId).finally(() => {
        pending.delete(videoId);
    });
    pending.set(videoId, request);
    return request;
}

/**
 * 자리를 얻은 뒤 영상 정보를 조회하고, 확정된 결과를 캐시에 저장합니다.
 * @returns 조회한 정보입니다. 실패하거나, 요청이 중지됐거나 설정이 꺼졌으면 null을 반환합니다.
 */
async function loadVideoDetails(videoId: string): Promise<VideoDetails | null> {
    await acquireSlot();
    try {
        // 기다리는 동안 요청이 중지되거나 설정이 꺼졌으면 캐시하지 않고 건너뜀
        if (isSuspended() || !isLookupEnabled()) {
            return null;
        }

        const details = await requestVideoDetails(videoId);
        settled.set(videoId, details);
        return details;
    } finally {
        releaseSlot();
    }
}

/**
 * 동시 요청 수에 여유가 있으면 바로, 없으면 자리가 날 때까지 기다린 뒤 자리를 얻습니다.
 * @returns 자리를 얻으면 끝나는 Promise입니다.
 */
function acquireSlot(): Promise<void> {
    if (activeRequests < MAX_CONCURRENT_REQUESTS) {
        activeRequests++;
        return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
        slotWaiters.push(resolve);
    });
}

/**
 * 자리를 돌려줍니다. 기다리는 요청이 있으면 자리를 그 요청에 넘기므로 사용 중인 수는 그대로 둡니다.
 */
function releaseSlot(): void {
    const next = slotWaiters.shift();
    if (next === undefined) {
        activeRequests--;
    } else {
        next();
    }
}

/** 요청을 멈춘 상태인지 확인합니다. */
function isSuspended(): boolean {
    return Date.now() < suspendedUntil;
}

/**
 * 지금 설정에서 조회해도 되는지 확인합니다.
 * @returns 전역 on/off와 비공식 API 설정이 모두 켜져 있으면 true를 반환합니다.
 */
function isLookupEnabled(): boolean {
    const { enabled, unofficialApiEnabled } = useSettingsStore.getState();
    return enabled && unofficialApiEnabled;
}

/**
 * player API를 호출해 영상 정보를 읽습니다.
 * 응답 본문을 받는 중 연결이 끊기면 ky가 분류하지 못한 TypeError가 나옵니다. 이를 던지면 카드가 임시 판정 상태로 남으므로, 모든 예외를 실패로 처리하고 다시 던지지 않습니다. 오류는 로그에 남깁니다.
 * hl은 보내지 않습니다. 잘못된 hl은 삭제된 영상과 같은 응답을 주기 때문입니다.
 * @returns 조회한 정보입니다. 실패하면 null을 반환합니다.
 */
async function requestVideoDetails(
    videoId: string,
): Promise<VideoDetails | null> {
    try {
        const data: unknown = await ky
            .post(PLAYER_ENDPOINT, {
                searchParams: { prettyPrint: "false" },
                headers: { "X-Goog-FieldMask": FIELD_MASK },
                json: {
                    context: {
                        client: {
                            clientName: "WEB",
                            clientVersion: CLIENT_VERSION,
                        },
                    },
                    videoId,
                },
                credentials: "omit",
                retry: 0,
            })
            .json();
        const details = parsePlayerResponse(data, videoId);
        consecutiveFailures = 0;
        logDebug(`영상 정보 조회 결과: ${videoId}`, details);
        return details;
    } catch (error) {
        recordFailure(videoId, error);
        return null;
    }
}

/**
 * 조회 실패를 기록합니다. 연속 실패가 최대치에 이르면 요청을 잠시 멈춥니다.
 */
function recordFailure(videoId: string, error: unknown): void {
    logError(`영상 정보를 불러오지 못했습니다: ${videoId}`, error);
    // 중지 전에 보낸 요청의 실패는 세지 않음
    if (isSuspended()) {
        return;
    }

    consecutiveFailures++;
    if (consecutiveFailures < MAX_CONSECUTIVE_FAILURES) {
        return;
    }

    consecutiveFailures = 0;
    suspendedUntil = Date.now() + SUSPEND_MS;
    logError(
        `${MAX_CONSECUTIVE_FAILURES}회 연속으로 실패해 5분 동안 요청을 멈춥니다.`,
    );
}

/**
 * 값이 객체인지 확인합니다.
 * @returns 객체이면 true를 반환합니다.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

/**
 * 값을 객체로 다룹니다. 객체가 아니면 빈 객체로 다룹니다.
 * @returns 객체이거나 빈 객체입니다.
 */
function toRecord(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

/**
 * player API 응답에서 영상 정보를 꺼냅니다.
 * 응답에 영상 정보가 없고 재생 상태가 "ERROR"이면 볼 수 없는 영상이므로 null을 반환합니다. 그 밖에 영상 ID가 다르거나 응답 형식이 다르면 오류를 던집니다.
 * 설명이나 microformat이 없는 것은 실패로 보지 않습니다.
 * @returns 영상 정보입니다. 볼 수 없는 영상이면 null을 반환합니다.
 */
function parsePlayerResponse(
    data: unknown,
    videoId: string,
): VideoDetails | null {
    const response = toRecord(data);
    const videoDetails = toRecord(response.videoDetails);
    if (videoDetails.videoId !== videoId) {
        if (
            response.videoDetails === undefined &&
            toRecord(response.playabilityStatus).status === "ERROR"
        ) {
            return null;
        }

        throw new Error("player API 응답이 예상한 형식이 아닙니다.");
    }

    const description =
        typeof videoDetails.shortDescription === "string"
            ? videoDetails.shortDescription
            : "";
    const microformat = toRecord(
        toRecord(response.microformat).playerMicroformatRenderer,
    );

    return {
        description,
        hashtags: findHashtags(description),
        channel: parseOwnerHandle(microformat.ownerProfileUrl),
        publishedAt: parsePublishedAt(microformat),
    };
}

/**
 * 채널 URL에서 @핸들을 꺼냅니다.
 * @returns "@handle" 형식의 핸들입니다. 형식이 맞지 않으면 null을 반환합니다.
 */
function parseOwnerHandle(url: unknown): string | null {
    if (typeof url !== "string") {
        return null;
    }

    const handle = /\/(@[^/?#]+)/.exec(url)?.[1];
    if (handle === undefined) {
        return null;
    }

    try {
        return decodeURIComponent(handle);
    } catch (error) {
        if (error instanceof URIError) {
            return null;
        }

        throw error;
    }
}

/**
 * microformat에서 게시 시각을 꺼냅니다.
 * @returns 게시 시각(epoch 밀리초)입니다. 알 수 없으면 null을 반환합니다.
 */
function parsePublishedAt(microformat: Record<string, unknown>): number | null {
    const live = microformat.liveBroadcastDetails;
    // 진행 중이거나 예정된 라이브는 게시일이 몇 년 전일 수 있으므로, 종료 시각이 없으면 알 수 없음으로 봄
    if (isRecord(live) && live.endTimestamp === undefined) {
        return null;
    }

    if (typeof microformat.publishDate !== "string") {
        return null;
    }

    const time = Date.parse(microformat.publishDate);
    return Number.isNaN(time) ? null : time;
}
