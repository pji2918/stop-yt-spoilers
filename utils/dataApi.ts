import ky from "ky";
import {
    clearDataApiStatus,
    readApiKey,
    readDataApiStatus,
    saveDataApiStatus,
} from "./dataApiStorage";
import type { DataApiErrorKind } from "./dataApiStorage";
import { hasDataConsent } from "./dataConsent";
import { findHashtags } from "./match";
import type { VideoDetails } from "./match";
import type { DataApiReply } from "./messages";

/** YouTube Data API의 videos 엔드포인트입니다. */
const DATA_API_ENDPOINT = "https://www.googleapis.com/youtube/v3/videos";

/** 응답에서 받을 필드입니다. 필요한 필드만 받아 전송량을 줄입니다. */
const FIELDS =
    "items(id,snippet(description,publishedAt,liveBroadcastContent))";

/** 이 횟수만큼 연속으로 실패하면 네트워크 오류로 보고 조회를 멈춥니다. */
const MAX_CONSECUTIVE_FAILURES = 5;

/** 네트워크 오류로 멈춘 조회를 다시 보내기까지의 시간(밀리초)입니다. */
const NETWORK_STOP_MS = 5 * 60 * 1000;

/** 할당량 초과나 거부로 멈춘 조회를 다시 보내기까지의 시간(밀리초)입니다. */
const REFUSAL_STOP_MS = 60 * 60 * 1000;

/** 키를 확인할 때만 쓰는 영상 ID입니다. 영상이 실제로 있는지는 상관없습니다. */
const PROBE_VIDEO_ID = "jNQXAC9IVRw";

/** HTTP 헤더에 넣을 수 있는 출력 가능한 ASCII 문자만 허용하는 정규식입니다. */
const HEADER_SAFE_PATTERN = /^[\x21-\x7e]+$/;

/** 연속 실패 횟수입니다. 성공하면 0으로 돌립니다. */
let consecutiveFailures = 0;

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
 * YouTube Data API로 영상의 설명과 게시 시각을 조회합니다. API 키는 헤더로만 보냅니다.
 * 이 함수는 거부되지 않습니다. 키가 없거나 조회가 멈춘 상태이면 요청 없이 stopped를 반환합니다.
 * @param videoIds 조회할 영상 ID 목록입니다. 한 번에 50개 이하입니다.
 * @returns 조회 결과, 한 번의 실패, 또는 멈춘 상태입니다.
 */
export async function lookupVideos(videoIds: string[]): Promise<DataApiReply> {
    try {
        const apiKey = await readApiKey();
        if (apiKey === "") {
            return { type: "stopped", error: null, retryAt: null };
        }

        // 동의를 철회했으면 아무것도 보내지 않음
        if (!(await hasDataConsent())) {
            return await stop("no-consent");
        }

        const status = await readDataApiStatus();
        // 동의 없음 상태는 동의를 다시 받았으면 막지 않음
        if (
            status !== null &&
            status.error !== "no-consent" &&
            (status.retryAt === null || Date.now() < status.retryAt)
        ) {
            return {
                type: "stopped",
                error: status.error,
                retryAt: status.retryAt,
            };
        }

        // Headers는 이런 키에 TypeError를 던지며, 이를 요청 오류로 세면 네트워크 오류로 잘못 멈춤
        if (!HEADER_SAFE_PATTERN.test(apiKey)) {
            return await stop("invalid-key");
        }

        const response = await ky.get(DATA_API_ENDPOINT, {
            searchParams: {
                part: "snippet",
                id: videoIds.join(","),
                fields: FIELDS,
            },
            headers: { "X-Goog-Api-Key": apiKey },
            credentials: "omit",
            retry: 0,
            throwHttpErrors: false,
        });
        const data: unknown = await response.json();

        if (!response.ok) {
            const error = classify(response.status, data);
            if (error === null) {
                throw new Error(`Data API 응답 오류: HTTP ${response.status}`);
            }

            // 조회하는 사이 키가 바뀌었으면 이 거부는 이전 키의 것이므로 새 키로 다시 조회
            if ((await readApiKey()) !== apiKey) {
                return lookupVideos(videoIds);
            }

            return await stop(error);
        }

        const videos = parseVideos(data, videoIds);
        consecutiveFailures = 0;
        // 만료된 중지 상태가 남아 있으면 성공했으므로 지움
        if (status !== null && (await readApiKey()) === apiKey) {
            await clearDataApiStatus();
        }

        return { type: "videos", videos };
    } catch (error) {
        return recordFailure(error);
    }
}

/**
 * 저장된 API 키가 유효한지 확인합니다. 결과는 저장된 중지 상태에 남으므로, 호출자는 그 상태를 읽어 판단합니다.
 */
export async function checkApiKey(): Promise<void> {
    await clearDataApiStatus();
    await lookupVideos([PROBE_VIDEO_ID]);
}

/**
 * 응답 본문과 HTTP 상태에서 조회를 멈춰야 하는 오류 종류를 찾습니다.
 * @returns 멈춰야 하는 오류 종류입니다. 일반 실패이면 null을 반환합니다.
 */
function classify(status: number, data: unknown): DataApiErrorKind | null {
    const reasons = collectReasons(data);
    if (reasons.includes("API_KEY_INVALID")) {
        return "invalid-key";
    }

    if (reasons.includes("quotaExceeded")) {
        return "quota";
    }

    if (status === 401 || status === 403) {
        return "denied";
    }

    return null;
}

/**
 * 오류 응답의 error.errors와 error.details에서 reason 값을 모읍니다.
 * @returns reason 문자열 목록입니다. 없으면 빈 배열을 반환합니다.
 */
function collectReasons(data: unknown): string[] {
    const error = toRecord(toRecord(data).error);
    const errors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
    const details: unknown[] = Array.isArray(error.details)
        ? error.details
        : [];
    return [...errors, ...details]
        .map((item) => toRecord(item).reason)
        .filter((reason): reason is string => typeof reason === "string");
}

/**
 * 오류 종류에 따라 중지 상태를 저장하고, 중지 응답을 만듭니다. 저장된 상태와 같으면 다시 쓰지 않습니다.
 * 저장소가 바뀌면 열린 유튜브 탭마다 다시 조회하므로, 같은 상태를 계속 쓰면 조회가 끝없이 반복됩니다.
 * @returns 중지 응답입니다.
 */
async function stop(error: DataApiErrorKind): Promise<DataApiReply> {
    consecutiveFailures = 0;
    const retryAt = stopUntil(error);
    const stored = await readDataApiStatus();
    const unchanged =
        stored !== null && stored.error === error && stored.retryAt === retryAt;
    if (!unchanged) {
        await saveDataApiStatus({ error, retryAt });
    }

    return { type: "stopped", error, retryAt };
}

/**
 * 오류 종류별로 조회를 다시 보낼 수 있는 시각을 구합니다.
 * @returns 다시 보낼 수 있는 시각(epoch 밀리초)입니다. 키가 바뀌거나, 다시 확인하거나, 동의를 다시 받을 때까지 멈추면 null을 반환합니다.
 */
function stopUntil(error: DataApiErrorKind): number | null {
    if (error === "invalid-key" || error === "no-consent") {
        return null;
    }

    if (error === "network") {
        return Date.now() + NETWORK_STOP_MS;
    }

    return Date.now() + REFUSAL_STOP_MS;
}

/**
 * 조회 실패를 세고, 연속 실패가 최대치에 이르면 네트워크 오류로 멈춥니다.
 * @returns 한 번의 실패 응답이거나 멈춘 응답입니다.
 */
async function recordFailure(error: unknown): Promise<DataApiReply> {
    consecutiveFailures++;
    if (consecutiveFailures < MAX_CONSECUTIVE_FAILURES) {
        return { type: "failed", message: String(error) };
    }

    return stop("network");
}

/**
 * Data API 응답에서 요청한 영상의 정보를 꺼냅니다. 요청한 ID마다 결과를 넣으며, 응답에 없는 영상은 null로 둡니다.
 * @returns 요청한 영상 ID를 키로 하는 결과입니다.
 * @throws 응답 형식이 맞지 않으면 오류를 던집니다.
 */
function parseVideos(
    data: unknown,
    videoIds: string[],
): Record<string, VideoDetails | null> {
    if (!isRecord(data)) {
        throw new Error("Data API 응답이 예상한 형식이 아닙니다.");
    }

    // 결과가 없으면 fields 필터에 따라 items가 빠질 수 있음
    const items: unknown = data.items === undefined ? [] : data.items;
    if (!Array.isArray(items)) {
        throw new Error("Data API 응답이 예상한 형식이 아닙니다.");
    }

    const requested = new Set(videoIds);
    const videos: Record<string, VideoDetails | null> = {};
    for (const videoId of videoIds) {
        videos[videoId] = null;
    }

    for (const item of items) {
        const record = toRecord(item);
        if (typeof record.id === "string" && requested.has(record.id)) {
            videos[record.id] = parseItem(record);
        }
    }

    return videos;
}

/**
 * Data API 응답 항목에서 영상 정보를 꺼냅니다. 채널 핸들은 Data API에 없으므로 항상 null입니다.
 * @returns 영상 정보입니다.
 */
function parseItem(item: Record<string, unknown>): VideoDetails {
    const snippet = toRecord(item.snippet);
    const description =
        typeof snippet.description === "string" ? snippet.description : "";
    // 진행 중이거나 예정된 라이브는 게시일이 몇 년 전일 수 있으므로 알 수 없음으로 봄
    const isLive =
        snippet.liveBroadcastContent === "live" ||
        snippet.liveBroadcastContent === "upcoming";

    return {
        description,
        hashtags: findHashtags(description),
        channel: null,
        publishedAt: isLive ? null : parsePublishedAt(snippet.publishedAt),
    };
}

/**
 * 게시 시각 문자열을 epoch 밀리초로 바꿉니다.
 * @returns 게시 시각(epoch 밀리초)입니다. 알 수 없으면 null을 반환합니다.
 */
function parsePublishedAt(value: unknown): number | null {
    if (typeof value !== "string") {
        return null;
    }

    const time = Date.parse(value);
    return Number.isNaN(time) ? null : time;
}
