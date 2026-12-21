import type { Keyword, KeywordTarget, PeriodUnit, UploadPeriod } from "./types";

/** 영상 카드에서 읽은 정보입니다. */
export interface VideoInfo {
    /** 영상 제목입니다. */
    title: string;
    /** 영상 해시태그 목록입니다. */
    hashtags: string[];
    /** 카드에 보이는 영상 설명(요약)입니다. 없으면 null입니다. */
    description: string | null;
    /** "@handle" 형식의 채널 핸들입니다. 알 수 없으면 null입니다. */
    channel: string | null;
    /** 카드의 원본 메타데이터 텍스트입니다 (예: "조회수 38만회 · 19시간 전"). 없으면 null입니다. */
    uploadText: string | null;
}

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const MONTH_MS = 30 * DAY_MS;
const YEAR_MS = 365 * DAY_MS;

/** 기간 단위별 일수입니다. 월은 30일로 계산합니다. */
const PERIOD_UNIT_DAYS: Record<PeriodUnit, number> = {
    day: 1,
    week: 7,
    month: 30,
};

/** 한국어 상대 시간 단위별 밀리초입니다. */
const KOREAN_UNIT_MS: Record<string, number> = {
    초: SECOND_MS,
    분: MINUTE_MS,
    시간: HOUR_MS,
    일: DAY_MS,
    주: WEEK_MS,
    개월: MONTH_MS,
    년: YEAR_MS,
};

/** 영어 상대 시간 단위별 밀리초입니다. 소문자 단위를 키로 사용합니다. */
const ENGLISH_UNIT_MS: Record<string, number> = {
    s: SECOND_MS,
    sec: SECOND_MS,
    secs: SECOND_MS,
    second: SECOND_MS,
    seconds: SECOND_MS,
    min: MINUTE_MS,
    mins: MINUTE_MS,
    minute: MINUTE_MS,
    minutes: MINUTE_MS,
    h: HOUR_MS,
    hour: HOUR_MS,
    hours: HOUR_MS,
    d: DAY_MS,
    day: DAY_MS,
    days: DAY_MS,
    w: WEEK_MS,
    week: WEEK_MS,
    weeks: WEEK_MS,
    mo: MONTH_MS,
    month: MONTH_MS,
    months: MONTH_MS,
    y: YEAR_MS,
    yr: YEAR_MS,
    yrs: YEAR_MS,
    year: YEAR_MS,
    years: YEAR_MS,
};

/** "N시간 전" 형식의 한국어 상대 시간을 찾는 정규식입니다. */
const KOREAN_AGE_PATTERN = /(\d+)\s*(초|분|시간|일|주|개월|년)\s*전/;

/** "N hours ago" 형식의 영어 상대 시간을 찾는 정규식입니다. 대소문자를 구분하지 않습니다. */
const ENGLISH_AGE_PATTERN =
    /(\d+)\s*(seconds?|secs?|s|minutes?|mins?|hours?|h|days?|d|weeks?|w|months?|mo|years?|yrs?|y)\s+ago/i;

/**
 * 문자열을 NFC 정규화하고 소문자로 바꾼 뒤 모든 공백을 제거합니다.
 * @returns 정규화된 문자열입니다.
 */
export function normalizeText(text: string): string {
    return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

/**
 * 단위 이름으로 단위별 밀리초를 찾습니다.
 * @returns 단위의 밀리초입니다. 단위가 없거나 표에 없으면 null을 반환합니다.
 */
function findUnitMs(
    unit: string | undefined,
    table: Record<string, number>,
): number | null {
    if (unit === undefined) {
        return null;
    }

    return table[unit] ?? null;
}

/**
 * 업로드 텍스트에서 경과 시간을 찾아 밀리초로 변환합니다.
 * @returns 경과 밀리초입니다. 상대 시간을 찾지 못하면 null을 반환합니다.
 */
export function parseAge(uploadText: string): number | null {
    const korean = KOREAN_AGE_PATTERN.exec(uploadText);
    if (korean) {
        const unitMs = findUnitMs(korean[2], KOREAN_UNIT_MS);
        return unitMs === null ? null : Number(korean[1]) * unitMs;
    }

    const english = ENGLISH_AGE_PATTERN.exec(uploadText);
    if (english) {
        const unitMs = findUnitMs(english[2]?.toLowerCase(), ENGLISH_UNIT_MS);
        return unitMs === null ? null : Number(english[1]) * unitMs;
    }

    return null;
}

/**
 * 기간 설정을 밀리초로 변환합니다. 월은 30일로 계산합니다.
 * @returns 기간의 길이(밀리초)입니다.
 */
export function periodToMs(period: UploadPeriod): number {
    return period.value * PERIOD_UNIT_DAYS[period.unit] * DAY_MS;
}

/**
 * 키워드가 영상을 가려야 하는지 판정합니다.
 * 제목, 해시태그 또는 설명에 키워드가 포함되어야 하며(대소문자와 공백 무시), 화이트리스트 채널에 속한 영상은 제외합니다.
 * 기간이 설정된 경우 업로드 시점이 기간 밖이면 제외하고, 채널 또는 업로드 시점을 확인할 수 없으면 가립니다.
 * @returns 영상을 가려야 하면 true, 아니면 false를 반환합니다.
 */
export function matchesKeyword(video: VideoInfo, keyword: Keyword): boolean {
    const { channel, uploadText, description } = video;
    const { period } = keyword;

    // 키워드가 영상 제목, 해시태그 또는 설명에 포함되어 있는지 검사
    if (!(
        normalizeText(video.title).includes(normalizeText(keyword.text)) ||
        video.hashtags.some((value) =>
            normalizeText(value).includes(normalizeText(keyword.text)),
        ) ||
        (description !== null &&
            normalizeText(description).includes(normalizeText(keyword.text)))
    )) {
        return false;
    }

    // 채널 화이트리스트 검사
    // 채널 화이트리스트가 키워드에 존재하고 영상에서 채널을 찾을 수 있으면,
    // 영상의 채널이 화이트리스트 목록에 존재하는지 검사
    if (
        keyword.channels.length >= 1 &&
        channel &&
        keyword.channels.some(
            (value) => normalizeText(value) === normalizeText(channel),
        )
    ) {
        return false;
    }

    // 업로드 기간 검사
    // 영상의 메타데이터 텍스트를 가져올 수 있고 기간이 지정되어 있다면,
    // 업로드 날짜가 설정된 기간 내인지 검사
    if (uploadText && period) {
        const uploadAge = parseAge(uploadText);
        if (uploadAge !== null) {
            return uploadAge <= periodToMs(period);
        }
    }

    // 모든 조건에 충족하지 않으면 가림
    return true;
}

/**
 * 키워드 목록 중 영상을 가리는 키워드의 대상을 구합니다.
 * @returns 일치하는 키워드 중 하나라도 "all"이면 "all", 그 외 일치하면 "thumbnail", 일치하는 키워드가 없으면 null을 반환합니다.
 */
export function getHideTarget(
    video: VideoInfo,
    keywords: Keyword[],
): KeywordTarget | null {
    const matched = keywords.filter((keyword) =>
        matchesKeyword(video, keyword),
    );

    if (matched.some((keyword) => keyword.target === "all")) {
        return "all";
    }

    return matched.length > 0 ? "thumbnail" : null;
}
