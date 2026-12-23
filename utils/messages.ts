import { isDataApiErrorKind } from "./dataApiStorage";
import type { DataApiErrorKind } from "./dataApiStorage";
import type { VideoDetails } from "./match";

/** 가림이 확정된 영상 ID를 background에 기록하도록 요청합니다. */
export interface RecordStatsMessage {
    type: "stats/record";
    /** 가림이 확정된 영상 ID 목록입니다. */
    videoIds: string[];
}

/** 현재 탭의 가림 영상 개수를 content에 묻습니다. */
export interface TabCountMessage {
    type: "stats/tab-count";
}

/** 영상 ID의 설명과 게시 시각을 Data API로 조회하도록 background에 요청합니다. */
export interface LookupVideosMessage {
    type: "data-api/lookup";
    /** 조회할 영상 ID 목록입니다. 한 번에 50개 이하입니다. */
    videoIds: string[];
}

/** 저장된 Data API 키가 유효한지 background에 확인하도록 요청합니다. */
export interface CheckApiKeyMessage {
    type: "data-api/check-key";
}

/** 확장 내부에서 주고받는 메시지의 유니온입니다. */
export type ExtensionMessage =
    | RecordStatsMessage
    | TabCountMessage
    | LookupVideosMessage
    | CheckApiKeyMessage;

/**
 * 메시지가 기록 요청인지 검사합니다. 외부에서 들어온 데이터이므로 videoIds 형식까지 확인합니다.
 * @returns 기록 요청이면 true를 반환합니다.
 */
export function isRecordStatsMessage(
    message: unknown,
): message is RecordStatsMessage {
    return (
        typeof message === "object" &&
        message !== null &&
        "type" in message &&
        message.type === "stats/record" &&
        "videoIds" in message &&
        Array.isArray(message.videoIds) &&
        message.videoIds.every((id: unknown) => typeof id === "string")
    );
}

/**
 * 메시지가 탭 개수 요청인지 검사합니다.
 * @returns 탭 개수 요청이면 true를 반환합니다.
 */
export function isTabCountMessage(
    message: unknown,
): message is TabCountMessage {
    return (
        typeof message === "object" &&
        message !== null &&
        "type" in message &&
        message.type === "stats/tab-count"
    );
}

/**
 * 메시지가 Data API 조회 요청인지 검사합니다. 외부에서 들어온 데이터이므로 videoIds 형식까지 확인합니다.
 * @returns 조회 요청이면 true를 반환합니다.
 */
export function isLookupVideosMessage(
    message: unknown,
): message is LookupVideosMessage {
    return (
        typeof message === "object" &&
        message !== null &&
        "type" in message &&
        message.type === "data-api/lookup" &&
        "videoIds" in message &&
        Array.isArray(message.videoIds) &&
        message.videoIds.every((id: unknown) => typeof id === "string")
    );
}

/**
 * 메시지가 API 키 확인 요청인지 검사합니다.
 * @returns API 키 확인 요청이면 true를 반환합니다.
 */
export function isCheckApiKeyMessage(
    message: unknown,
): message is CheckApiKeyMessage {
    return (
        typeof message === "object" &&
        message !== null &&
        "type" in message &&
        message.type === "data-api/check-key"
    );
}

/**
 * Data API 조회의 응답입니다. background가 content에 돌려줍니다.
 */
export type DataApiReply =
    /** 요청한 영상마다 결과를 넣습니다. 응답에 없는 영상은 null입니다. */
    | { type: "videos"; videos: Record<string, VideoDetails | null> }
    /** 이번 요청 한 번이 실패했습니다. */
    | { type: "failed"; message: string }
    /** 요청을 멈춘 상태입니다. error가 null이면 저장된 API 키가 없습니다. */
    | {
          type: "stopped";
          error: DataApiErrorKind | null;
          retryAt: number | null;
      };

/**
 * 값이 영상 정보 또는 null인지 검사합니다.
 * @returns 영상 정보 형식이거나 null이면 true를 반환합니다.
 */
function isVideoDetailsOrNull(value: unknown): value is VideoDetails | null {
    if (value === null) {
        return true;
    }

    return (
        typeof value === "object" &&
        "description" in value &&
        typeof value.description === "string" &&
        "hashtags" in value &&
        Array.isArray(value.hashtags) &&
        value.hashtags.every((tag: unknown) => typeof tag === "string") &&
        "channel" in value &&
        (value.channel === null || typeof value.channel === "string") &&
        "publishedAt" in value &&
        (value.publishedAt === null || typeof value.publishedAt === "number")
    );
}

/**
 * 메시지가 Data API 조회 응답인지 검사합니다. 외부에서 들어온 데이터이므로 항목 형식까지 확인합니다.
 * @returns 응답 형식이 맞으면 true를 반환합니다.
 */
export function isDataApiReply(value: unknown): value is DataApiReply {
    if (typeof value !== "object" || value === null || !("type" in value)) {
        return false;
    }

    if (value.type === "videos") {
        return (
            "videos" in value &&
            typeof value.videos === "object" &&
            value.videos !== null &&
            Object.values(value.videos).every(isVideoDetailsOrNull)
        );
    }

    if (value.type === "failed") {
        return "message" in value && typeof value.message === "string";
    }

    if (value.type === "stopped") {
        return (
            "error" in value &&
            (value.error === null || isDataApiErrorKind(value.error)) &&
            "retryAt" in value &&
            (value.retryAt === null || typeof value.retryAt === "number")
        );
    }

    return false;
}
