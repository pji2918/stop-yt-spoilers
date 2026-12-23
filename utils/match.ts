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
    /** 조회한 게시 시각부터 지난 시간(밀리초)입니다. 카드에서 업로드 시점을 읽지 못했을 때만 씁니다. 모르면 null입니다. */
    publishedAgeMs: number | null;
}

/** 영상 ID로 조회한 정보입니다. 카드에 없는 내용을 채울 때 씁니다. */
export interface VideoDetails {
    /** 영상 설명 전체입니다. 설명이 없으면 빈 문자열입니다. */
    description: string;
    /** 설명에 있는 해시태그 목록입니다. */
    hashtags: string[];
    /** "@handle" 형식의 채널 핸들입니다. 알 수 없으면 null입니다. */
    channel: string | null;
    /** 게시 시각(epoch 밀리초)입니다. 알 수 없거나 진행 중 또는 예정된 라이브이면 null입니다. */
    publishedAt: number | null;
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

/** 설명에 있는 링크를 찾는 정규식입니다. 링크 안의 #조각은 해시태그가 아니므로 먼저 지웁니다. */
const LINK_PATTERN = /https?:\/\/\S+/gi;

/** 해시태그를 찾는 정규식입니다. */
const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/gu;

/**
 * 문자열을 NFC 정규화하고 소문자로 바꾼 뒤 모든 공백을 제거합니다.
 * @returns 정규화된 문자열입니다.
 */
export function normalizeText(text: string): string {
    return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

/**
 * 텍스트에서 해시태그를 찾습니다.
 * @returns 찾은 해시태그 목록입니다. 없으면 빈 배열을 반환합니다.
 */
export function findHashtags(text: string): string[] {
    // 링크의 #조각(예: #part1)을 해시태그로 읽지 않도록 먼저 지움
    return text.replace(LINK_PATTERN, " ").match(HASHTAG_PATTERN) ?? [];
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

/** 설명 본문에서 단어 경계를 검사할 때 쓰는 라틴 문자 클래스입니다. */
const LATIN_CLASS = "\\p{Script=Latin}";

/** 설명 본문에서 단어 경계를 검사할 때 쓰는 숫자 클래스입니다. */
const DIGIT_CLASS = "\\p{Nd}";

/**
 * 문자의 종류에 맞는 단어 경계 클래스를 찾습니다. 라틴 문자와 숫자만 경계를 검사합니다.
 * @returns 정규식 클래스 문자열입니다. 경계를 검사하지 않는 문자이면 null을 반환합니다.
 */
function boundaryClassOf(char: string | undefined): string | null {
    if (char === undefined) {
        return null;
    }

    if (new RegExp(LATIN_CLASS, "u").test(char)) {
        return LATIN_CLASS;
    }

    return new RegExp(DIGIT_CLASS, "u").test(char) ? DIGIT_CLASS : null;
}

/**
 * 정규화한 키워드를 설명 본문에서 단어 단위로 찾는 정규식을 만듭니다.
 * 글자 사이의 공백은 허용하고, 키워드의 앞이나 뒤가 라틴 문자나 숫자에 붙어 있으면 일치로 보지 않습니다.
 * 예를 들어 "T1"은 "T1이 우승"과 일치하지만 "BOOST 13:04"나 "part 1"과는 일치하지 않고,
 * "리그오브레전드"는 "리그 오브 레전드"와 일치합니다.
 * 캐시한 정규식을 test()로 반복해 쓰므로 g나 y 플래그를 붙이지 않습니다. lastIndex가 남아 결과가 어긋나기 때문입니다.
 * @returns 단어 단위로 찾는 정규식입니다.
 */
function buildWordPattern(text: string): RegExp {
    const chars = [...text];
    const body = chars.map((char) => RegExp.escape(char)).join("\\s*");
    const before = boundaryClassOf(chars[0]);
    const after = boundaryClassOf(chars.at(-1));
    const prefix = before === null ? "" : `(?<!${before})`;
    const suffix = after === null ? "" : `(?!${after})`;
    return new RegExp(`${prefix}${body}${suffix}`, "u");
}

/** 판정에 쓰도록 준비한 키워드입니다. */
interface PreparedKeyword {
    /** 정규화한 키워드입니다. 제목과 해시태그에서 찾습니다. */
    text: string;
    /** 설명 본문에서 단어 단위로 찾는 정규식입니다. */
    wordPattern: RegExp;
}

/** 키워드 원문별로 준비한 값을 담는 캐시입니다. */
const keywordCache = new Map<string, PreparedKeyword>();

/**
 * 키워드를 정규화하고 단어 단위 정규식을 만듭니다. 같은 원문은 캐시에서 꺼냅니다.
 * @returns 준비한 키워드입니다.
 */
function prepareKeyword(text: string): PreparedKeyword {
    const cached = keywordCache.get(text);
    if (cached !== undefined) {
        return cached;
    }

    const normalized = normalizeText(text);
    const prepared = {
        text: normalized,
        wordPattern: buildWordPattern(normalized),
    };
    keywordCache.set(text, prepared);
    return prepared;
}

/** 판정에 쓰도록 준비한 영상 정보입니다. */
interface PreparedVideo {
    /** 정규화한 제목입니다. */
    title: string;
    /** 정규화한 해시태그를 공백으로 이은 문자열입니다. */
    hashtags: string;
    /** 설명 본문입니다. 단어 경계 검사에 쓰도록 공백을 남깁니다. 설명이 없으면 빈 문자열입니다. */
    description: string;
    /** 정규화한 채널 핸들입니다. 알 수 없으면 null입니다. */
    channel: string | null;
    /** 업로드 후 지난 시간(밀리초)입니다. 알 수 없으면 null입니다. */
    ageMs: number | null;
}

/**
 * 판정에 쓰도록 영상 정보를 준비합니다. 검사는 거의 모든 프레임에서 반복되고 설명은 길 수 있으므로, 영상마다 한 번만 정규화합니다.
 * @returns 준비한 영상 정보입니다.
 */
function prepareVideo(video: VideoInfo): PreparedVideo {
    const { channel, uploadText, description, publishedAgeMs } = video;
    return {
        title: normalizeText(video.title),
        // 해시태그 사이에 공백을 넣어 키워드가 두 태그에 걸치지 않게 함
        hashtags: video.hashtags.map((value) => normalizeText(value)).join(" "),
        description:
            description === null
                ? ""
                : description
                      .normalize("NFC")
                      .toLowerCase()
                      .replace(LINK_PATTERN, " "),
        channel: channel === null ? null : normalizeText(channel),
        ageMs:
            (uploadText === null ? null : parseAge(uploadText)) ??
            publishedAgeMs,
    };
}

/**
 * 준비한 영상 정보로 키워드가 영상을 가려야 하는지 판정합니다.
 * @returns 영상을 가려야 하면 true, 아니면 false를 반환합니다.
 */
function matchesPrepared(video: PreparedVideo, keyword: Keyword): boolean {
    const { channel, ageMs } = video;
    const { period } = keyword;
    const { text, wordPattern } = prepareKeyword(keyword.text);

    // 키워드가 영상 제목, 해시태그 또는 설명에 포함되어 있는지 검사
    // 제목과 해시태그는 부분 문자열로, 설명은 단어 단위로 검사
    if (!(
        video.title.includes(text) ||
        video.hashtags.includes(text) ||
        wordPattern.test(video.description)
    )) {
        return false;
    }

    // 채널 화이트리스트 검사
    // 채널 화이트리스트가 키워드에 존재하고 영상에서 채널을 찾을 수 있으면,
    // 영상의 채널이 화이트리스트 목록에 존재하는지 검사
    if (
        keyword.channels.length >= 1 &&
        channel &&
        keyword.channels.some((value) => normalizeText(value) === channel)
    ) {
        return false;
    }

    // 업로드 기간 검사
    // 업로드 시점을 알고 기간이 지정되어 있다면,
    // 업로드 시점이 설정된 기간 내인지 검사
    if (period && ageMs !== null) {
        return ageMs <= periodToMs(period);
    }

    // 모든 조건에 충족하지 않으면 가림
    return true;
}

/**
 * 키워드가 영상을 가려야 하는지 판정합니다.
 * 제목과 해시태그에는 키워드가 부분 문자열로 포함되어야 하고(대소문자와 공백 무시), 설명은 단어 단위로 일치해야 합니다.
 * 화이트리스트 채널에 속한 영상은 제외합니다. 기간이 설정된 경우 업로드 시점이 기간 밖이면 제외하고, 채널 또는 업로드 시점을 확인할 수 없으면 가립니다.
 * @returns 영상을 가려야 하면 true, 아니면 false를 반환합니다.
 */
export function matchesKeyword(video: VideoInfo, keyword: Keyword): boolean {
    return matchesPrepared(prepareVideo(video), keyword);
}

/**
 * 키워드 목록 중 영상을 가리는 키워드의 대상을 구합니다.
 * @returns 일치하는 키워드 중 하나라도 "all"이면 "all", 그 외 일치하면 "thumbnail", 일치하는 키워드가 없으면 null을 반환합니다.
 */
export function getHideTarget(
    video: VideoInfo,
    keywords: Keyword[],
): KeywordTarget | null {
    const prepared = prepareVideo(video);
    const matched = keywords.filter((keyword) =>
        matchesPrepared(prepared, keyword),
    );

    if (matched.some((keyword) => keyword.target === "all")) {
        return "all";
    }

    return matched.length > 0 ? "thumbnail" : null;
}

/**
 * 카드 정보에 조회한 정보를 합칩니다. 설명과 해시태그는 이어 붙이고, 채널과 게시 시각은 카드에 없을 때만 채웁니다.
 * @returns 합친 영상 정보입니다. 원본은 바꾸지 않습니다.
 */
export function applyDetails(
    info: VideoInfo,
    details: VideoDetails,
    now = Date.now(),
): VideoInfo {
    return {
        ...info,
        description:
            info.description === null
                ? details.description
                : `${info.description}\n${details.description}`,
        hashtags: [...info.hashtags, ...details.hashtags],
        channel: info.channel ?? details.channel,
        publishedAgeMs:
            info.publishedAgeMs ??
            (details.publishedAt === null ? null : now - details.publishedAt),
    };
}

/**
 * 영상 정보를 조회하면 카드의 판정이 달라질 수 있는지 확인합니다.
 * 조회는 설명과 해시태그를 더하고, 카드에 없는 채널과 게시 시각을 채웁니다.
 * @param info 카드에서 읽은 영상 정보입니다.
 * @param keywords 사용자가 등록한 키워드 전체입니다.
 * @returns 조회 결과에 따라 getHideTarget의 값이 바뀔 수 있으면 true, 카드 정보만으로 판정이 확정되면 false를 반환합니다.
 */
export function needsDetails(info: VideoInfo, keywords: Keyword[]): boolean {
    const prepared = prepareVideo(info);

    // 조회 뒤에 영상을 가릴 수 있는 키워드
    // 제목에 키워드가 있다고 가정해도 화이트리스트나 기간으로 제외되면, 설명을 더 읽어도 가리지 않음
    const possible = keywords.filter((keyword) =>
        matchesPrepared(
            { ...prepared, title: prepareKeyword(keyword.text).text },
            keyword,
        ),
    );

    // 조회 결과와 상관없이 영상을 가리는 키워드
    // 지금 일치하고, 키워드가 따지는 채널과 업로드 시점을 이미 아는 경우
    const certain = possible.filter(
        (keyword) =>
            matchesPrepared(prepared, keyword) &&
            (keyword.channels.length === 0 || prepared.channel !== null) &&
            (keyword.period === null || prepared.ageMs !== null),
    );

    // "all"로 확정되면 더 바뀌지 않음
    if (certain.some((keyword) => keyword.target === "all")) {
        return false;
    }

    // "thumbnail"로 확정되면 "all"로 바뀔 수 있을 때만 조회
    if (certain.length > 0) {
        return possible.some((keyword) => keyword.target === "all");
    }

    // 확정된 키워드가 없으면 가릴 수 있는 키워드가 있을 때만 조회
    return possible.length > 0;
}
