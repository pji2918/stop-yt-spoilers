/** 팝업이 보여 줄 상태입니다. */
export type PopupState = "notYoutube" | "noKeywords" | "default";

/**
 * 키워드 개수와 현재 탭의 차단 개수로 팝업 상태를 정합니다. 유튜브 페이지가 아니면 키워드 개수보다 먼저 판정합니다.
 * @param keywordCount 등록된 키워드 개수입니다.
 * @param tabCount 현재 탭의 차단 영상 개수입니다. 유튜브 페이지가 아니면 null입니다.
 * @returns 팝업 상태입니다.
 */
export function getPopupState(
    keywordCount: number,
    tabCount: number | null,
): PopupState {
    if (tabCount === null) {
        return "notYoutube";
    }

    if (keywordCount === 0) {
        return "noKeywords";
    }

    return "default";
}
