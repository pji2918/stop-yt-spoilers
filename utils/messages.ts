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

/** 확장 내부에서 주고받는 메시지의 유니온입니다. */
export type ExtensionMessage = RecordStatsMessage | TabCountMessage;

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
