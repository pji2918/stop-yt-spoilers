import type { VideoInfo } from "./match";

/** 영상 카드에서 읽은 결과입니다. */
export interface ExtractedCard {
    /** 카드가 가리키는 영상의 ID입니다. */
    videoId: string;
    /** 키워드 판정에 쓰는 카드 정보입니다. */
    info: VideoInfo;
    /**
     * 카드 종류입니다.
     * - "standard": 검색, 홈, 구독, 채널 탭 카드입니다. 채널 핸들을 페이지 URL로도 얻을 수 있습니다.
     * - "watch-next": 시청 추천 카드입니다. 채널 핸들이 카드에 없습니다.
     * - "shorts": 쇼츠 카드입니다. 채널 핸들은 카드의 채널 링크나 현재 페이지 URL에서 얻을 수 있습니다.
     */
    kind: "standard" | "watch-next" | "shorts";
}

/** 쇼츠 카드 요소의 이름입니다. 구버전 쇼츠 요소가 안에 중첩되므로 바깥 v2 요소만 카드로 봅니다. */
const SHORTS_CARD_TAG = "ytm-shorts-lockup-view-model-v2";

/** 재생목록 묶음 썸네일 요소의 이름입니다. 재생목록 카드에만 있고 일반 영상 카드에는 없습니다. */
const COLLECTION_THUMBNAIL_TAG = "yt-collection-thumbnail-view-model";

/** 카드 요소를 찾는 선택자입니다. 시청 추천 선택자는 홈 카드 안에도 있으므로 findCards에서 거릅니다. */
const CARD_SELECTOR =
    "ytd-video-renderer, ytd-rich-item-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2";

/** 광고 카드가 들어 있는 요소 이름입니다. */
const AD_SELECTOR = [
    "ytd-ad-slot-renderer",
    "ytd-display-ad-renderer",
    "ytd-promoted-video-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-promoted-sparkles-web-renderer",
].join(", ");

/** 광고 배지의 텍스트입니다. */
const AD_LABELS = ["스폰서", "Sponsored"];

/** 제목을 찾는 선택자를 우선순위 순서대로 나열합니다. */
const TITLE_SELECTORS = [
    "#video-title",
    ".yt-lockup-metadata-view-model__title",
    "h3",
    "a[title]",
];

/**
 * 조회수와 업로드 시점이 있는 메타데이터 요소의 선택자입니다. 우선순위 순서대로 시도합니다.
 * 새 lockup 카드는 채널명 줄과 조회수·시점 줄이 각각 나뉘어 있습니다. 감싸는 태그의 전체 텍스트는 줄 사이에 공백이 없어 채널명 끝 숫자와 "3일 전"이 붙으므로, 태그는 줄 단위 선택자 뒤에 둡니다.
 */
const UPLOAD_TEXT_SELECTORS = [
    "#metadata-line",
    ".ytContentMetadataViewModelMetadataRow",
    ".yt-content-metadata-view-model__metadata-row",
    "yt-content-metadata-view-model",
    ".yt-lockup-metadata-view-model__metadata",
    "ytd-video-meta-block",
    ".shortsLockupViewModelHostMetadataSubhead",
];

/**
 * 카드에 보이는 설명(요약) 요소의 선택자입니다. 기존 설명 조각과 새 영상 요약이 모두 대상이며, 한 카드에 여러 개일 수 있습니다.
 */
const DESCRIPTION_SELECTOR = ".metadata-snippet-text, #description-text";

/** 카드에 보이는 해시태그 텍스트를 찾는 정규식입니다. */
const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/gu;

const YOUTUBE_ORIGIN = "https://www.youtube.com";

/**
 * 요소의 텍스트를 공백을 정리해 반환합니다.
 * @returns 정리한 텍스트입니다. 요소가 없거나 비어 있으면 null을 반환합니다.
 */
function readText(el: Element | null): string | null {
    const text = el?.textContent?.replace(/\s+/g, " ").trim();
    return text || null;
}

/**
 * "/@handle/..." 형태의 경로에서 @핸들을 찾습니다.
 * @returns "@handle" 형식의 핸들입니다. 찾지 못하면 null을 반환합니다.
 */
function handleFromPath(path: string): string | null {
    const handle = /^\/(@[^/?#]+)/.exec(path)?.[1];
    return handle === undefined ? null : decodeURIComponent(handle);
}

/** 카드가 광고이면 true를 반환합니다. 광고 요소 조상이나 광고 배지 텍스트로 판단합니다. */
function isAd(el: Element): boolean {
    if (el.closest(AD_SELECTOR) !== null) {
        return true;
    }

    return Array.from(el.querySelectorAll("*")).some(
        (node) =>
            node.childElementCount === 0 &&
            AD_LABELS.includes(node.textContent?.trim() ?? ""),
    );
}

/**
 * 카드가 믹스 재생목록이면 true를 반환합니다. 믹스는 RD로 시작하는 list 링크를 가진 재생목록 묶음 카드입니다.
 * 일반 영상 링크에도 list=RD가 붙으므로, RD 링크는 카드에 묶음 썸네일이 있을 때만 믹스로 봅니다. /playlist 링크는 그대로 재생목록으로 봅니다.
 */
function isMix(el: Element): boolean {
    const isCollection = el.querySelector(COLLECTION_THUMBNAIL_TAG) !== null;
    return Array.from(el.querySelectorAll("a[href]")).some((link) => {
        const href = link.getAttribute("href") ?? "";
        const list =
            new URL(href, YOUTUBE_ORIGIN).searchParams.get("list") ?? "";
        return (
            (list.startsWith("RD") && isCollection) ||
            href.startsWith("/playlist")
        );
    });
}

/**
 * 카드의 영상 ID를 읽습니다. `a[href^="/watch"]`의 v 파라미터를 먼저 보고, 없으면 쇼츠 링크(`/shorts/ID`)의 경로에서 읽습니다.
 * @returns 영상 ID입니다. 찾지 못하면 null을 반환합니다.
 */
function readVideoId(el: Element): string | null {
    const watchLink = el.querySelector('a[href^="/watch"]');
    const watchHref = watchLink?.getAttribute("href");
    if (watchHref) {
        return new URL(watchHref, YOUTUBE_ORIGIN).searchParams.get("v");
    }

    const shortsLink = el.querySelector('a[href^="/shorts/"]');
    const shortsHref = shortsLink?.getAttribute("href");
    if (!shortsHref) {
        return null;
    }

    // 경로는 "/shorts/ID" 형태이므로 두 번째 조각이 ID입니다. 쿼리와 해시는 URL 파싱에서 빠집니다.
    return new URL(shortsHref, YOUTUBE_ORIGIN).pathname.split("/")[2] || null;
}

/** 카드 제목을 선택자 순서대로 찾습니다. 없으면 null을 반환합니다. */
function readTitle(el: Element): string | null {
    for (const selector of TITLE_SELECTORS) {
        const node = el.querySelector(selector);
        if (node === null) {
            continue;
        }

        const title = readText(node) ?? node.getAttribute("title");
        if (title) {
            return title;
        }
    }

    return null;
}

/**
 * 카드의 채널 핸들을 찾습니다.
 * 카드 안의 채널 링크를 먼저 보고, 시청 추천 카드를 제외한 카드는 채널 페이지 URL(예: /@handle/videos)을 확인합니다.
 * @returns "@handle" 형식의 핸들입니다. 알 수 없으면 null을 반환합니다.
 */
function readChannel(el: Element, kind: ExtractedCard["kind"]): string | null {
    const href = el.querySelector('a[href^="/@"]')?.getAttribute("href");
    if (href !== null && href !== undefined) {
        return handleFromPath(href);
    }

    return kind !== "watch-next" ? handleFromPath(location.pathname) : null;
}

/**
 * 카드에 보이는 설명 요소의 텍스트를 모두 모아 공백으로 잇습니다.
 * @returns 이어 붙인 설명입니다. 설명 요소가 없으면 null을 반환합니다.
 */
function readDescription(el: Element): string | null {
    const texts = Array.from(el.querySelectorAll(DESCRIPTION_SELECTOR))
        .map((node) => readText(node))
        .filter((text): text is string => text !== null);

    return texts.length > 0 ? texts.join(" ") : null;
}

/**
 * 카드의 메타데이터 텍스트를 모읍니다. 조회수와 업로드 시점은 여기에서 찾습니다.
 * @returns 메타데이터 텍스트입니다. 없으면 null을 반환합니다.
 */
function readUploadText(el: Element): string | null {
    for (const selector of UPLOAD_TEXT_SELECTORS) {
        const texts = Array.from(el.querySelectorAll(selector))
            .map((node) => readText(node))
            .filter((text): text is string => text !== null);

        if (texts.length > 0) {
            return texts.join(" · ");
        }
    }

    return null;
}

/**
 * 페이지에서 카드 요소를 찾습니다. 시청 추천이 홈 카드 안에 중첩된 경우에는 바깥 카드만 반환합니다.
 * 쇼츠 카드를 감싼 rich-item 래퍼는 빼고, 안쪽 쇼츠 카드만 반환합니다.
 * @returns 카드 요소 목록입니다.
 */
export function findCards(root: ParentNode): Element[] {
    return Array.from(root.querySelectorAll(CARD_SELECTOR)).filter(
        (el) =>
            !(
                el.tagName.toLowerCase() === "yt-lockup-view-model" &&
                el.closest("ytd-rich-item-renderer") !== null
            ) &&
            !(
                el.tagName.toLowerCase() === "ytd-rich-item-renderer" &&
                el.querySelector(SHORTS_CARD_TAG) !== null
            ),
    );
}

/**
 * 카드 요소에서 영상 정보를 읽습니다.
 * 광고, 믹스, 영상 ID를 찾을 수 없는 카드는 null을 반환합니다. 쇼츠 카드는 kind가 "shorts"입니다.
 * @returns 읽은 카드 정보입니다. 처리하지 않을 카드이면 null을 반환합니다.
 */
export function extractCard(el: Element): ExtractedCard | null {
    if (isAd(el) || isMix(el)) {
        return null;
    }

    const videoId = readVideoId(el);
    const title = readTitle(el);
    if (videoId === null || title === null) {
        return null;
    }

    const tag = el.tagName.toLowerCase();
    const kind: ExtractedCard["kind"] =
        tag === "yt-lockup-view-model"
            ? "watch-next"
            : tag === SHORTS_CARD_TAG
              ? "shorts"
              : "standard";
    const description = readDescription(el);
    const hashtags =
        `${title} ${description ?? ""}`.match(HASHTAG_PATTERN) ?? [];

    return {
        videoId,
        kind,
        info: {
            title,
            hashtags,
            description,
            channel: readChannel(el, kind),
            uploadText: readUploadText(el),
        },
    };
}
