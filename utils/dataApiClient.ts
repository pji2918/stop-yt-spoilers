import type { DataApiErrorKind } from "./dataApiStorage";
import { logDebug, logError } from "./logger";
import type { VideoDetails } from "./match";
import { isDataApiReply } from "./messages";
import type { DataApiReply, LookupVideosMessage } from "./messages";
import { useSettingsStore } from "./settings";

/** 한 번에 background로 보낼 최대 영상 수입니다. */
const BATCH_SIZE = 50;

/** 조회 요청을 모으기까지 기다리는 시간(밀리초)입니다. */
const BATCH_DELAY_MS = 100;

/** 멈춘 사유를 로그에 쓸 한국어 문구입니다. 키가 없는 경우는 null로 나타냅니다. */
const STOP_REASONS: Record<DataApiErrorKind | "no-key", string> = {
    "no-key": "API 키 없음",
    "invalid-key": "잘못된 키",
    quota: "한도 초과",
    denied: "거부",
    network: "연속 실패",
    "no-consent": "데이터 전송 권한이 없거나 회수됨",
};

/** 대기열에 든 조회의 결과를 받는 함수입니다. */
type Resolver = (details: VideoDetails | null) => void;

/** 확정된 조회 결과입니다. 실패는 null로 저장합니다. */
const settled = new Map<string, VideoDetails | null>();

/** 진행 중이거나 대기열에 있는 조회입니다. */
const pending = new Map<string, Promise<VideoDetails | null>>();

/** 아직 background로 보내지 않은 조회입니다. */
const queued = new Map<string, Resolver>();

/** 대기열을 보내는 작업이 이미 예약돼 있으면 true입니다. */
let flushScheduled = false;

/** 조회를 다시 보내도 되는 시각(epoch 밀리초)입니다. 이 시각 전까지는 보내지 않습니다. */
let blockedUntil = 0;

/**
 * Data API 정보를 캐시에서 꺼냅니다. 조회를 시작하지는 않습니다.
 * @returns 확정된 정보입니다. 조회에 실패했거나 멈춰서 조회할 수 없으면 null, 아직 모르면 undefined를 반환합니다.
 */
export function readDataApiDetails(
    videoId: string,
): VideoDetails | null | undefined {
    const cached = settled.get(videoId);
    if (cached !== undefined) {
        return cached;
    }

    return Date.now() < blockedUntil && !pending.has(videoId)
        ? null
        : undefined;
}

/**
 * Data API로 영상 정보를 조회합니다. 여러 요청을 모아 한 번에 background로 보내고, 확정된 결과는 메모리에 캐시합니다.
 * 이 함수는 거부되지 않습니다. 실패하거나 멈췄으면 null로 끝납니다.
 * @returns 조회한 정보입니다. 실패하거나, 멈췄거나 설정이 꺼져 조회하지 못했으면 null을 반환합니다.
 */
export function fetchDataApiDetails(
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

    // resolve 함수는 대기열에 두었다가 응답이 오면 호출
    const request = new Promise<VideoDetails | null>((resolve) => {
        queued.set(videoId, resolve);
    }).finally(() => {
        pending.delete(videoId);
    });
    pending.set(videoId, request);
    scheduleFlush();
    return request;
}

/**
 * 키나 중지 상태가 바뀌었을 때 호출합니다. 멈춘 조회를 다시 보낼 수 있게 합니다.
 */
export function resumeDataApi(): void {
    blockedUntil = 0;
}

/** 대기열을 BATCH_DELAY_MS 뒤에 보내도록 예약합니다. 이미 예약돼 있으면 다시 예약하지 않습니다. */
function scheduleFlush(): void {
    if (flushScheduled) {
        return;
    }

    flushScheduled = true;
    setTimeout(() => {
        flushScheduled = false;
        flushQueue();
    }, BATCH_DELAY_MS);
}

/** 대기열을 모두 꺼내 BATCH_SIZE개씩 나누고, 나눈 묶음마다 요청 하나를 보냅니다. */
function flushQueue(): void {
    const entries = [...queued];
    queued.clear();

    for (let start = 0; start < entries.length; start += BATCH_SIZE) {
        void lookupBatch(entries.slice(start, start + BATCH_SIZE));
    }
}

/**
 * 묶음 하나를 background에 보내고 응답에 따라 결과를 반영합니다.
 * 응답을 기다리기 전에 멈췄거나 설정이 꺼졌으면 보내지 않고 모두 null로 끝냅니다. 이때는 캐시하지 않습니다.
 */
async function lookupBatch(entries: [string, Resolver][]): Promise<void> {
    if (!canLookup()) {
        for (const [, resolve] of entries) {
            resolve(null);
        }
        return;
    }

    const reply = await sendLookup(entries.map(([videoId]) => videoId));
    switch (reply.type) {
        case "videos":
            for (const [videoId, resolve] of entries) {
                const details = reply.videos[videoId] ?? null;
                settled.set(videoId, details);
                resolve(details);
                logDebug(`Data API 조회 결과: ${videoId}`, details);
            }
            break;
        case "failed":
            // 실패한 영상은 탭을 다시 열기 전까지 다시 묻지 않음
            for (const [videoId, resolve] of entries) {
                settled.set(videoId, null);
                resolve(null);
            }
            logError(
                `Data API 조회에 실패했습니다: ${entries.map(([id]) => id).join(", ")}`,
                reply.message,
            );
            break;
        case "stopped":
            blockedUntil = reply.retryAt ?? Infinity;
            for (const [, resolve] of entries) {
                resolve(null);
            }
            logError(
                `Data API 조회를 멈춥니다: ${STOP_REASONS[reply.error ?? "no-key"]}`,
            );
            break;
    }
}

/**
 * background에 조회 요청을 보내고 응답을 검사합니다. 응답 형식이 맞지 않거나 보내지 못하면 실패 응답으로 바꿉니다.
 * @returns 검사한 응답입니다.
 */
async function sendLookup(videoIds: string[]): Promise<DataApiReply> {
    try {
        const reply: unknown = await browser.runtime.sendMessage({
            type: "data-api/lookup",
            videoIds,
        } satisfies LookupVideosMessage);
        return isDataApiReply(reply)
            ? reply
            : { type: "failed", message: "응답 형식이 맞지 않습니다." };
    } catch (error) {
        // 확장 컨텍스트가 무효화된 경우 등
        return { type: "failed", message: String(error) };
    }
}

/**
 * 지금 조회해도 되는지 확인합니다.
 * @returns 멈추지 않았고 전역 on/off와 Data API 설정이 모두 켜져 있으면 true를 반환합니다.
 */
function canLookup(): boolean {
    const { enabled, dataApiEnabled } = useSettingsStore.getState();
    return Date.now() >= blockedUntil && enabled && dataApiEnabled;
}
