import type { Keyword, PeriodUnit } from "./types";

/** 기간 단위별 한글 라벨입니다. UI에서도 함께 사용합니다. */
export const PERIOD_UNIT_LABELS: Record<PeriodUnit, string> = {
    day: "일",
    week: "주",
    month: "개월",
};

/**
 * 키워드 설정을 한 줄 요약 문자열로 만듭니다. 섬네일만 가리는 경우, 기간, 예외 채널 수 순서로 " · "로 이어 붙입니다.
 * @returns 요약 문자열입니다. 예: "최근 7일 · 예외 채널 2개", "전체 기간", "섬네일만 · 전체 기간 · 예외 채널 1개"
 */
export function summarizeKeyword(keyword: Keyword): string {
    const parts: string[] = [];

    if (keyword.target === "thumbnail") {
        parts.push("섬네일만");
    }

    if (keyword.period === null) {
        parts.push("전체 기간");
    } else {
        const { value, unit } = keyword.period;
        parts.push(`최근 ${value}${PERIOD_UNIT_LABELS[unit]}`);
    }

    if (keyword.channels.length > 0) {
        parts.push(`예외 채널 ${keyword.channels.length}개`);
    }

    return parts.join(" · ");
}
