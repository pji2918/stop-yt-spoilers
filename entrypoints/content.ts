import "../assets/content.css";
import {
    fetchDataApiDetails,
    readDataApiDetails,
    resumeDataApi,
} from "../utils/dataApiClient";
import { watchDataApi } from "../utils/dataApiStorage";
import { extractCard, findCards } from "../utils/extract";
import type { ExtractedCard } from "../utils/extract";
import { isLogEnabled, logInfoOnce } from "../utils/logger";
import {
    applyDetails,
    getHideTarget,
    matchesKeyword,
    needsDetails,
} from "../utils/match";
import type { VideoDetails, VideoInfo } from "../utils/match";
import { isTabCountMessage } from "../utils/messages";
import type { RecordStatsMessage } from "../utils/messages";
import { fetchChannelHandle } from "../utils/oembed";
import { fetchVideoDetails, readVideoDetails } from "../utils/playerApi";
import { useSettingsStore } from "../utils/settings";
import type { KeywordTarget } from "../utils/types";

/** 가림 대상 카드에 붙는 속성입니다. 값은 KeywordTarget("all" 또는 "thumbnail")입니다. */
const HIDE_ATTR = "data-syspoiler";

/** 마우스 올려서 보기로 공개된 카드에 붙는 속성입니다. */
const REVEAL_ATTR = "data-syspoiler-revealed";

/** 카드별로 마지막에 판정한 영상 ID입니다. 카드 요소가 재사용되어 영상이 바뀌었는지 확인합니다. */
const cardVideoIds = new WeakMap<Element, string>();

/** 카드별로 조회 응답을 기다리는 영상 ID입니다. 스캔할 때마다 콜백이 쌓이지 않게 합니다. */
const awaitedVideoIds = new WeakMap<Element, string>();

/** 재판정이 이미 예약되어 있으면 true입니다. */
let scanScheduled = false;

/** 현재 마우스 올려서 보기로 공개된 카드입니다. 없으면 null입니다. */
let revealedCard: Element | null = null;

/** 가림 영상을 묶어서 보내기까지 기다리는 시간(ms)입니다. */
const REPORT_DELAY_MS = 500;

/** 세션 중 background에 이미 보낸 영상 ID입니다. */
const reportedIds = new Set<string>();

/** background에 보내기를 기다리는 영상 ID입니다. */
const pendingIds = new Set<string>();

/** 묶어 보내기가 이미 예약돼 있으면 true입니다. */
let reportScheduled = false;

export default defineContentScript({
    matches: ["*://*.youtube.com/*"],
    main() {
        // 팝업의 개수 요청은 hydration을 기다리지 않도록 즉시 등록합니다.
        // 리스너가 반환한 Promise가 응답으로 쓰임
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        browser.runtime.onMessage.addListener((message: unknown) => {
            if (!isTabCountMessage(message)) {
                return undefined;
            }

            if (useSettingsStore.persist.hasHydrated()) {
                return Promise.resolve(countHiddenVideos());
            }

            return new Promise<number>((resolve) => {
                // 응답은 hydration이 끝난 뒤 한 번만 보내므로 리스너를 바로 해제
                const stopListening =
                    useSettingsStore.persist.onFinishHydration(() => {
                        stopListening();
                        resolve(countHiddenVideos());
                    });
            });
        });

        // 저장소 읽기가 끝나기 전에는 기본값으로 판정하므로 hydration을 기다립니다.
        if (useSettingsStore.persist.hasHydrated()) {
            start();
        } else {
            // 설정이 바뀌어 다시 불러올 때마다 호출되므로 첫 호출 때 해제
            const stopListening = useSettingsStore.persist.onFinishHydration(
                () => {
                    stopListening();
                    start();
                },
            );
        }
    },
});

/** hydration이 끝난 뒤 한 번 호출합니다. 설정 반영과 DOM 감시를 시작합니다. */
function start(): void {
    syncRootAttributes();

    useSettingsStore.subscribe(() => {
        syncRootAttributes();
        setRevealedCard(null);
        scheduleScan();
    });

    // 키나 중지 상태가 바뀌면 멈춘 Data API 조회를 다시 보내도록 카드를 다시 판정
    watchDataApi(() => {
        resumeDataApi();
        scheduleScan();
    });

    new MutationObserver(scheduleScan).observe(document.body, {
        childList: true,
        subtree: true,
    });
    window.addEventListener("mouseenter", blockPreview, { capture: true });
    window.addEventListener("mouseover", trackReveal, { capture: true });
    document.addEventListener("yt-navigate-finish", scheduleScan);

    scheduleScan();
}

/**
 * 가림 카드 안에서 발생한 mouseenter를 막아 영상 미리보기 재생을 막습니다.
 * mouseenter는 버블링하지 않고 카드 안쪽 요소마다 따로 발생하므로, 페이지 리스너보다 먼저 받도록 capture 단계에서 처리합니다.
 */
function blockPreview(event: Event): void {
    const root = document.documentElement;
    if (
        root.hasAttribute("data-syspoiler-off") ||
        root.hasAttribute("data-syspoiler-hover")
    ) {
        return;
    }

    if (
        event.target instanceof Element &&
        event.target.closest(`[${HIDE_ATTR}]`) !== null
    ) {
        event.stopImmediatePropagation();
    }
}

/**
 * mouseover마다 공개 카드를 갱신합니다.
 * 미리보기 오버레이는 카드 밖(#video-preview)에 붙어 포인터가 오버레이로 넘어가면 카드가 :hover를 잃으므로,
 * 오버레이 위에서는 JS로 공개 상태를 유지합니다.
 */
function trackReveal(event: Event): void {
    const root = document.documentElement;
    if (
        root.hasAttribute("data-syspoiler-off") ||
        !root.hasAttribute("data-syspoiler-hover")
    ) {
        setRevealedCard(null);
        return;
    }

    const target = event.target;
    if (!(target instanceof Element)) {
        return;
    }

    const card = target.closest(`[${HIDE_ATTR}]`);
    if (card !== null) {
        setRevealedCard(card);
        return;
    }

    if (target.closest("#video-preview") !== null) {
        return;
    }

    setRevealedCard(null);
}

/** 공개 카드를 바꿉니다. 이전 카드의 공개 속성을 지우고 새 카드에 설정합니다. 같은 카드면 아무것도 하지 않습니다. */
function setRevealedCard(card: Element | null): void {
    if (card === revealedCard) {
        return;
    }

    revealedCard?.removeAttribute(REVEAL_ATTR);
    card?.setAttribute(REVEAL_ATTR, "");
    revealedCard = card;
}

/** 전역 on/off와 마우스 올려서 보기 설정을 <html> 속성에 반영합니다. */
function syncRootAttributes(): void {
    const { enabled, revealOnHover } = useSettingsStore.getState();
    document.documentElement.toggleAttribute("data-syspoiler-off", !enabled);
    document.documentElement.toggleAttribute(
        "data-syspoiler-hover",
        revealOnHover,
    );
}

/** 여러 DOM 변경을 한 프레임에 묶어 전체 카드를 다시 판정합니다. */
function scheduleScan(): void {
    if (scanScheduled) {
        return;
    }

    scanScheduled = true;
    requestAnimationFrame(() => {
        scanScheduled = false;
        scanCards();
    });
}

function scanCards(): void {
    for (const card of findCards(document)) {
        processCard(card);
    }
}

/** 카드 정보를 읽어 판정합니다. 처리하지 않는 카드는 가림 속성을 제거합니다. */
function processCard(card: Element): void {
    const extracted = extractCard(card);
    if (extracted === null) {
        cardVideoIds.delete(card);
        setHideAttr(card, null);
        return;
    }

    cardVideoIds.set(card, extracted.videoId);
    judgeCard(card, extracted);
}

/**
 * 카드를 가릴지 판정합니다. 조회한 정보가 있으면 카드 정보와 합쳐서 판정합니다.
 * 비공식 API 결과가 없고 Data API 결과가 있으면 Data API 결과를 쓰며, 채널이 없으므로 oEmbed로 채널을 확인합니다.
 * 아직 조회하지 않았으면 카드 정보로 먼저 판정하고, 조회가 결과를 바꿀 수 있을 때만 조회합니다.
 */
function judgeCard(card: Element, extracted: ExtractedCard): void {
    const { videoId, info } = extracted;
    const details = readUsableDetails(videoId);
    if (details === null) {
        judgeByCard(card, extracted);
        return;
    }

    const { keywords } = useSettingsStore.getState();
    if (details !== undefined) {
        const merged = applyDetails(info, details);
        // 비공식 API 결과가 객체가 아니면(null 또는 undefined) 결과는 Data API의 것이므로 채널을 oEmbed로 확인
        const unofficial = readUnofficialDetails(videoId);
        if (unofficial === null || unofficial === undefined) {
            judgeByCard(card, { ...extracted, info: merged }, info);
            return;
        }

        confirmInfo(card, videoId, merged, info);
        return;
    }

    const target = getHideTarget(info, keywords);
    if (!needsDetails(info, keywords)) {
        confirmTarget(card, videoId, target);
        return;
    }

    // 응답 전까지는 임시 판정이므로 누적 기록에 넣지 않음
    setHideAttr(card, target);
    awaitDetails(card, videoId);
}

/**
 * 비공식 API로 조회한 정보를 읽습니다. 전역 on/off나 비공식 API 설정이 꺼져 있으면 조회하지 않고 null을 반환합니다.
 * @returns 확정된 정보입니다. 조회에 실패했거나 중지됐으면 null, 아직 모르면 undefined를 반환합니다.
 */
function readUnofficialDetails(
    videoId: string,
): VideoDetails | null | undefined {
    const { enabled, unofficialApiEnabled } = useSettingsStore.getState();
    return enabled && unofficialApiEnabled ? readVideoDetails(videoId) : null;
}

/**
 * 영상 정보를 읽습니다. 비공식 API로 조회한 정보를 먼저 보고, 객체가 아니면 Data API로 조회한 정보를 봅니다.
 * 비공식 API 결과는 중지나 설정 변경으로 null에서 undefined로 바뀔 수 있습니다. 이때 Data API 결과를 버리면
 * 카드가 잠깐 풀리고 조회가 다시 나가므로, Data API 결과가 있으면 그대로 씁니다.
 * 전역 on/off가 꺼져 있으면 조회하지 않고 null을 반환합니다.
 * @returns 확정된 정보입니다. 조회에 실패했거나 중지됐으면 null, 아직 모르면 undefined를 반환합니다.
 */
function readUsableDetails(videoId: string): VideoDetails | null | undefined {
    const { enabled, dataApiEnabled } = useSettingsStore.getState();
    if (!enabled) {
        return null;
    }

    const details = readUnofficialDetails(videoId);
    if (details !== null && details !== undefined) {
        return details;
    }

    if (!dataApiEnabled) {
        return details;
    }

    const dataApiDetails = readDataApiDetails(videoId);
    if (details === null) {
        return dataApiDetails;
    }

    // 비공식 API를 아직 모르면 Data API 결과가 객체일 때만 쓰고, 아니면 비공식 API를 먼저 조회
    return dataApiDetails === null ? undefined : dataApiDetails;
}

/**
 * 아직 모르는 영상 정보를 조회합니다. 비공식 API 조회가 끝나지 않았으면 비공식 API를, 그 밖에는 Data API를 조회합니다.
 * @returns 조회가 끝나면 끝나는 Promise입니다. 결과는 캐시에 남습니다.
 */
function fetchUsableDetails(videoId: string): Promise<VideoDetails | null> {
    if (readUnofficialDetails(videoId) === undefined) {
        return fetchVideoDetails(videoId);
    }

    return fetchDataApiDetails(videoId);
}

/**
 * 영상 정보 조회가 끝나면 카드를 처음부터 다시 읽고 판정합니다. 기다리는 동안 바뀐 설정과 카드 내용이 반영됩니다.
 * 비공식 API가 실패해 Data API로 넘어가는 경우도 조회가 끝날 때마다 다시 판정하므로 같은 흐름을 탑니다.
 */
function awaitDetails(card: Element, videoId: string): void {
    if (awaitedVideoIds.get(card) === videoId) {
        return;
    }

    awaitedVideoIds.set(card, videoId);
    void fetchUsableDetails(videoId).then(() => {
        // 기다리는 동안 카드가 다른 영상으로 바뀌었으면 새 영상의 콜백이 처리
        if (awaitedVideoIds.get(card) !== videoId) {
            return;
        }

        awaitedVideoIds.delete(card);
        // 페이지에서 빠진 카드는 가린 적이 없으므로 제외
        if (card.isConnected) {
            processCard(card);
        }
    });
}

/**
 * 판정 결과를 카드에 반영합니다. 가림 대상이면 영상 ID를 누적 기록에 넣습니다.
 */
function confirmTarget(
    card: Element,
    videoId: string,
    target: KeywordTarget | null,
): void {
    setHideAttr(card, target);
    if (target !== null) {
        reportHidden(videoId);
    }
}

/**
 * 현재 키워드 설정으로 판정 대상을 구해 카드에 반영합니다. 설명 때문에 가려졌으면 로그를 남깁니다.
 * @param info 판정에 쓸 영상 정보입니다. 조회한 정보를 합친 값일 수 있습니다.
 * @param cardInfo 카드에서 읽은 원본 영상 정보입니다. 설명을 뺀 판정과 비교할 때 씁니다.
 */
function confirmInfo(
    card: Element,
    videoId: string,
    info: VideoInfo,
    cardInfo: VideoInfo,
): void {
    const target = getHideTarget(info, useSettingsStore.getState().keywords);
    confirmTarget(card, videoId, target);
    if (target !== null) {
        logHiddenByDescription(videoId, cardInfo, info);
    }
}

/**
 * 설명 때문에 가려진 영상을 정보 로그로 남깁니다. 설명을 뺀 카드 정보로는 판정이 달라지는 경우에만 남깁니다.
 */
function logHiddenByDescription(
    videoId: string,
    info: VideoInfo,
    merged: VideoInfo,
): void {
    if (!isLogEnabled("info")) {
        return;
    }

    const { keywords } = useSettingsStore.getState();
    const withoutDescription = {
        ...merged,
        description: info.description,
        hashtags: info.hashtags,
    };
    if (
        getHideTarget(withoutDescription, keywords) ===
        getHideTarget(merged, keywords)
    ) {
        return;
    }

    const texts = keywords
        .filter(
            (keyword) =>
                matchesKeyword(merged, keyword) &&
                !matchesKeyword(withoutDescription, keyword),
        )
        .map((keyword) => keyword.text);
    logInfoOnce(
        videoId,
        `설명 때문에 가린 영상: ${videoId} (키워드: ${texts.join(", ")})`,
    );
}

/**
 * 현재 키워드 설정으로 카드를 가릴지 판정합니다. 카드 정보만으로 판정하며, 비공식 API와 Data API가 모두 꺼져 있거나 조회에 실패했을 때 씁니다.
 * 시청 추천 카드와 쇼츠 카드는 채널을 DOM에서 알 수 없는 경우가 있으므로, 채널을 못 찾았고 화이트리스트가 있는 키워드에 일치하면 oEmbed로 채널을 확인합니다.
 * 확인 전까지는 가려 둡니다. 조회한 정보를 합쳐 판정할 때는 cardInfo에 카드 원본 정보를 넘깁니다.
 */
function judgeByCard(
    card: Element,
    { videoId, info, kind }: ExtractedCard,
    cardInfo: VideoInfo = info,
): void {
    // 조회 결과가 바뀌었는지 확인하려고 판정할 때의 결과를 기억
    const details = readUsableDetails(videoId);
    const { keywords } = useSettingsStore.getState();
    const needsChannel =
        kind !== "standard" &&
        info.channel === null &&
        keywords.some(
            (keyword) =>
                keyword.channels.length > 0 && matchesKeyword(info, keyword),
        );
    if (!needsChannel) {
        confirmInfo(card, videoId, info, cardInfo);
        return;
    }

    setHideAttr(card, getHideTarget(info, keywords));
    void fetchChannelHandle(videoId).then((handle) => {
        // 조회하는 동안 카드의 영상이 바뀌었거나 조회 결과가 바뀌었으면 결과를 무시합니다.
        // 늦게 온 oEmbed 응답이 조회 결과로 내린 판정을 덮어쓰지 않게 함
        if (
            handle === null ||
            cardVideoIds.get(card) !== videoId ||
            readUsableDetails(videoId) !== details
        ) {
            return;
        }

        confirmInfo(card, videoId, { ...info, channel: handle }, cardInfo);
    });
}

/** 가림 속성을 설정합니다. 대상이 null이면 속성을 제거합니다. 값이 같으면 다시 쓰지 않습니다. */
function setHideAttr(card: Element, target: KeywordTarget | null): void {
    if (target === null) {
        card.removeAttribute(HIDE_ATTR);
        return;
    }

    if (card.getAttribute(HIDE_ATTR) !== target) {
        card.setAttribute(HIDE_ATTR, target);
    }
}

/**
 * 현재 탭에서 가림 중인 영상 수를 셉니다. 같은 영상이 여러 카드에 있으면 한 번만 셉니다.
 * 설정이 꺼져 있으면 0을 반환하고, 조회를 기다리는 임시 가림도 포함합니다.
 * @returns 가림 중인 영상 수입니다.
 */
function countHiddenVideos(): number {
    if (!useSettingsStore.getState().enabled) {
        return 0;
    }

    const cards = Array.from(document.querySelectorAll(`[${HIDE_ATTR}]`));
    const videoIds = new Set<string>();
    for (const card of cards) {
        const videoId = cardVideoIds.get(card);
        if (videoId !== undefined) {
            videoIds.add(videoId);
        }
    }

    return videoIds.size;
}

/**
 * 가림이 확정된 영상 ID를 보낼 목록에 넣습니다.
 * 설정이 꺼져 있으면 아무것도 하지 않습니다. 이미 보냈거나 보내기를 기다리는 ID는 무시합니다.
 */
function reportHidden(videoId: string): void {
    if (
        !useSettingsStore.getState().enabled ||
        reportedIds.has(videoId) ||
        pendingIds.has(videoId)
    ) {
        return;
    }

    pendingIds.add(videoId);
    scheduleReport();
}

/** 보낼 영상 ID를 REPORT_DELAY_MS 뒤에 한 번에 보내도록 예약합니다. 이미 예약돼 있으면 다시 예약하지 않습니다. */
function scheduleReport(): void {
    if (reportScheduled) {
        return;
    }

    reportScheduled = true;
    setTimeout(() => {
        reportScheduled = false;
        void sendReport();
    }, REPORT_DELAY_MS);
}

/**
 * 보류 중인 영상 ID를 background에 보냅니다. 전송 시점에 설정이 꺼졌으면 보내지 않고 비웁니다.
 * 전송에 실패하면 오류를 삼키고, 보낸 것으로 기록하지 않습니다.
 */
async function sendReport(): Promise<void> {
    const videoIds = [...pendingIds];
    pendingIds.clear();

    if (!useSettingsStore.getState().enabled) {
        return;
    }

    try {
        await browser.runtime.sendMessage({
            type: "stats/record",
            videoIds,
        } satisfies RecordStatsMessage);
        for (const videoId of videoIds) {
            reportedIds.add(videoId);
        }
    } catch {
        // 확장 컨텍스트가 무효화된 경우 등이므로 무시합니다
    }
}
