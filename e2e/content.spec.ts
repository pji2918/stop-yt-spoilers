import type { BrowserContext, Locator, Page } from "@playwright/test";

import {
    test,
    expect,
    addKeyword,
    routeDataApi,
    routeYoutube,
    saveDataApi,
    videoCard,
    type PlayerAnswer,
} from "./fixtures";

const WATCH_URL = "https://www.youtube.com/watch?v=current";
const CHANNEL_VIDEOS_URL = "https://www.youtube.com/@LCK/videos";
const DAY_MS = 24 * 60 * 60 * 1000;

interface LockupOptions {
    /** 썸네일과 제목 링크의 주소입니다. HTML에서 &는 &amp;로 씁니다. */
    href: string;
    title: string;
    channel: string;
    /** 업로드 시점 텍스트입니다. 둘째 줄 끝에 놓입니다. */
    age: string;
    /** 조회수입니다. 생략하면 둘째 줄에는 업로드 시점만 있습니다. */
    views?: string;
    /** true면 재생목록 묶음 썸네일을 씁니다. */
    collection?: boolean;
}

/**
 * 실제 유튜브 구조의 lockup 영상 카드 HTML을 만듭니다.
 * @returns 카드 HTML 문자열입니다.
 */
function lockupCard({
    href,
    title,
    channel,
    age,
    views,
    collection = false,
}: LockupOptions): string {
    const thumbnail = collection
        ? `<yt-collection-thumbnail-view-model><yt-collections-stack></yt-collections-stack><yt-thumbnail-view-model><img alt=""></yt-thumbnail-view-model></yt-collection-thumbnail-view-model>`
        : `<yt-thumbnail-view-model><img alt=""></yt-thumbnail-view-model>`;
    const stats =
        views === undefined ? "" : `<span>${views}</span><span> </span>`;
    return `<yt-lockup-view-model>
  <a href="${href}" class="ytLockupViewModelContentImage">${thumbnail}</a>
  <yt-lockup-metadata-view-model>
    <h3 title="${title}"><a href="${href}" class="ytLockupMetadataViewModelTitle"><span>${title}</span></a></h3>
    <yt-content-metadata-view-model><div class="ytContentMetadataViewModelMetadataRow" role="group"><span>${channel}</span></div><div class="ytContentMetadataViewModelMetadataRow" role="group">${stats}<span>${age}</span></div></yt-content-metadata-view-model>
  </yt-lockup-metadata-view-model>
</yt-lockup-view-model>`;
}

/**
 * 채널 동영상 탭처럼 카드를 ytd-rich-item-renderer로 감쌉니다.
 * @returns 감싼 카드 HTML 문자열입니다.
 */
function richItem(card: string): string {
    return `<ytd-rich-item-renderer>${card}</ytd-rich-item-renderer>`;
}

/**
 * 키워드 LCK를 업로드 기간 7일로 등록합니다. 옵션 페이지에서 LCK 행을 펼쳐 기간을 입력하고 요약을 확인한 뒤 옵션 페이지를 닫습니다.
 */
async function addLckWithSevenDayPeriod(
    context: BrowserContext,
    extensionId: string,
): Promise<void> {
    await addKeyword(context, extensionId, "LCK");
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();

    await page.getByText("LCK", { exact: true }).click();
    await page.getByRole("textbox", { name: "업로드 기간 숫자" }).fill("7");
    await expect(page.getByText("최근 7일", { exact: true })).toBeVisible();
    await page.close();
}

/**
 * 실험실 화면을 새 탭으로 열고 제목이 보일 때까지 기다립니다.
 * @returns 실험실 화면 페이지입니다.
 */
async function openExperimental(
    context: BrowserContext,
    extensionId: string,
): Promise<Page> {
    const page = await context.newPage();
    await page.goto(
        `chrome-extension://${extensionId}/options.html#/experimental`,
    );
    await expect(page.getByRole("heading", { name: "실험실" })).toBeVisible();
    return page;
}

/**
 * 주어진 카드로 유튜브 주소의 페이지를 열고, 가림 카드 수가 기대값이 될 때까지 기다립니다.
 * 가려지는 카드를 기대값에 포함해 두면, 스캔이 끝난 뒤에 안 가려진 카드를 검사할 수 있습니다.
 * players는 플레이어 API 응답을 영상 ID별로 정합니다. 생략하면 모든 영상이 재생할 수 없는 영상으로 응답합니다.
 * @returns 유튜브 페이지입니다.
 */
async function openYoutube(
    context: BrowserContext,
    url: string,
    cards: string[],
    hiddenCardCount: number,
    players: Record<string, PlayerAnswer> = {},
): Promise<Page> {
    await routeYoutube(context, cards, players);
    const page = await context.newPage();
    await page.goto(url);
    await expect(page.locator("[data-syspoiler]")).toHaveCount(hiddenCardCount);
    return page;
}

/**
 * 제목 텍스트를 포함하고 가려진 카드를 찾습니다.
 * @returns 가려진 카드의 Locator입니다.
 */
function hiddenCard(page: Page, title: string): Locator {
    return page.locator("[data-syspoiler]").filter({ hasText: title });
}

/**
 * 검색 카드 HTML을 만듭니다. 기존 설명 조각 없이 새 영상 요약만 있는 실제 검색 카드 구조입니다.
 * @returns 카드 HTML 문자열입니다.
 */
function searchCard(id: string, title: string, summary: string): string {
    return `<ytd-video-renderer>
        <ytd-thumbnail><a id="thumbnail" href="/watch?v=${id}"><yt-image><img alt=""></yt-image></a></ytd-thumbnail>
        <a id="video-title" href="/watch?v=${id}">${title}</a>
        <a href="/@TestChannel">TestChannel</a>
        <div id="metadata-line">조회수 1만회 1일 전</div>
        <div class="text-wrapper">
            <yt-formatted-string id="description-text">${summary}</yt-formatted-string>
            <div id="expandable-metadata"><ytd-expandable-metadata-renderer>${summary}</ytd-expandable-metadata-renderer></div>
        </div>
    </ytd-video-renderer>`;
}

/**
 * 쇼츠 카드 HTML을 만듭니다. 업로드 시점 없이 조회수만 있는 실제 쇼츠 카드 구조입니다.
 * @returns 카드 HTML 문자열입니다.
 */
function shortsCard(id: string, title: string): string {
    return `<ytm-shorts-lockup-view-model-v2>
        <a href="/shorts/${id}"><yt-thumbnail-view-model><img alt=""></yt-thumbnail-view-model></a>
        <h3><a href="/shorts/${id}">${title}</a></h3>
        <div class="shortsLockupViewModelHostMetadataSubhead">조회수 1만회</div>
    </ytm-shorts-lockup-view-model-v2>`;
}

/** 제목에 키워드 LCK가 있는 시청 추천 카드입니다. */
function lckCard(): string {
    return lockupCard({
        href: "/watch?v=lck",
        title: "LCK 하이라이트",
        channel: "LCK",
        age: "2일 전",
        views: "5.4만",
    });
}

/** 제목에는 키워드가 없고, 재생 설명에만 키워드가 있을 수 있는 시청 추천 카드입니다. */
function vlogCard(): string {
    return lockupCard({
        href: "/watch?v=vlog",
        title: "오늘의 브이로그",
        channel: "Vlogger",
        age: "1일 전",
        views: "1만",
    });
}

/**
 * 키워드 LCK에 채널 핸들을 추가합니다. 옵션 페이지에서 LCK 행을 펼쳐 채널을 입력하고 목록에 나타나면 옵션 페이지를 닫습니다.
 */
async function addChannelToLck(
    context: BrowserContext,
    extensionId: string,
    handle: string,
): Promise<void> {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();

    await page.getByText("LCK", { exact: true }).click();
    await expect(page.getByText("가릴 대상")).toBeVisible();
    await page
        .getByRole("textbox", { name: "채널 핸들", exact: true })
        .fill(handle);
    await page.getByRole("button", { name: "채널 추가" }).click();
    await expect(
        page.getByRole("button", { name: `${handle} 수정` }),
    ).toBeVisible();
    await page.close();
}

/**
 * oEmbed 요청에 영상 ID별 채널 주소를 응답하도록 등록합니다. routeYoutube보다 나중에 등록해야 이 응답이 먼저 쓰입니다.
 * 주소를 적지 않은 영상은 author_url이 없는 응답을 줍니다.
 * @returns 요청받은 영상 ID가 쌓이는 배열입니다.
 */
async function routeOembed(
    context: BrowserContext,
    authorUrls: Record<string, string>,
): Promise<string[]> {
    const requested: string[] = [];
    await context.route("https://www.youtube.com/oembed**", async (route) => {
        const watchUrl =
            new URL(route.request().url()).searchParams.get("url") ?? "";
        const videoId = new URL(watchUrl).searchParams.get("v") ?? "";
        requested.push(videoId);
        await route.fulfill({
            contentType: "application/json",
            body: JSON.stringify({ author_url: authorUrls[videoId] }),
        });
    });
    return requested;
}

test("시청 추천에서 제목에 키워드가 있는 영상만 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=lck",
                title: "LCK 하이라이트",
                channel: "LCK",
                age: "2일 전",
                views: "5.4만",
            }),
            lockupCard({
                href: "/watch?v=vlog",
                title: "오늘의 브이로그",
                channel: "Vlogger",
                age: "1일 전",
                views: "1만",
            }),
        ],
        1,
    );

    await expect(hiddenCard(page, "LCK 하이라이트")).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(0);
});

test("기간 7일이면 시청 추천과 채널 동영상 탭에서 7일 밖의 영상은 가리지 않음", async ({
    context,
    extensionId,
}) => {
    await addLckWithSevenDayPeriod(context, extensionId);
    const cards = [
        lockupCard({
            href: "/watch?v=recent",
            title: "LCK 4일 전 영상",
            channel: "LCK",
            age: "4일 전",
            views: "5.4만",
        }),
        lockupCard({
            href: "/watch?v=old",
            title: "LCK 스트리밍 다시보기",
            channel: "LCK",
            age: "스트리밍 시간: 2개월 전",
            views: "5.4만",
        }),
    ];

    const watch = await openYoutube(context, WATCH_URL, cards, 1);
    await expect(hiddenCard(watch, "LCK 4일 전 영상")).toHaveCount(1);
    await expect(hiddenCard(watch, "LCK 스트리밍 다시보기")).toHaveCount(0);

    const channel = await openYoutube(
        context,
        CHANNEL_VIDEOS_URL,
        cards.map(richItem),
        1,
    );
    await expect(hiddenCard(channel, "LCK 4일 전 영상")).toHaveCount(1);
    await expect(hiddenCard(channel, "LCK 스트리밍 다시보기")).toHaveCount(0);
});

test("채널명 끝 숫자를 업로드 시점과 붙여 읽지 않아 기간 7일 안의 영상으로 가림", async ({
    context,
    extensionId,
}) => {
    await addLckWithSevenDayPeriod(context, extensionId);
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=f1",
                title: "LCK 레이스 하이라이트",
                channel: "Formula 1",
                age: "3일 전",
            }),
        ],
        1,
    );

    await expect(hiddenCard(page, "LCK 레이스 하이라이트")).toHaveCount(1);
});

test("일반 영상 링크에 list=RD와 start_radio가 있어도 믹스로 보지 않아 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=plain&amp;list=RDplain&amp;start_radio=1",
                title: "LCK 일반 영상",
                channel: "LCK",
                age: "1일 전",
                views: "5.4만",
            }),
        ],
        1,
    );

    await expect(hiddenCard(page, "LCK 일반 영상")).toHaveCount(1);
});

test("재생목록 묶음 썸네일이 있는 믹스 카드는 제목이 일치해도 가리지 않음", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=lck",
                title: "LCK 하이라이트",
                channel: "LCK",
                age: "1일 전",
                views: "5.4만",
            }),
            lockupCard({
                href: "/watch?v=mix1&amp;list=RDmix1&amp;start_radio=1",
                title: "LCK 믹스",
                channel: "LCK",
                age: "1일 전",
                collection: true,
            }),
        ],
        1,
    );

    await expect(hiddenCard(page, "LCK 하이라이트")).toHaveCount(1);
    await expect(hiddenCard(page, "LCK 믹스")).toHaveCount(0);
});

test("검색 카드의 설명에만 있는 해시태그도 키워드로 보고 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        "https://www.youtube.com/results?search_query=LCK",
        [
            videoCard({
                id: "tagged",
                title: "오늘의 브이로그",
                description: "#LCK 하이라이트 모음",
            }),
        ],
        1,
    );

    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
});

test("검색 카드의 새 영상 요약에만 있는 키워드도 가리고, 전체 가림이면 요약과 확장 영역을 블러 처리", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        "https://www.youtube.com/results?search_query=LCK",
        [
            searchCard("summary", "오늘의 브이로그", "LCK 경기 요약 영상"),
            searchCard("plain", "오늘의 먹방", "맛집 탐방 요약 영상"),
        ],
        1,
    );

    const hidden = hiddenCard(page, "오늘의 브이로그");
    await expect(hidden).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 먹방")).toHaveCount(0);
    await expect(hidden.locator("#description-text")).toHaveCSS(
        "filter",
        "blur(6px)",
    );
    await expect(hidden.locator("#expandable-metadata")).toHaveCSS(
        "filter",
        "blur(6px)",
    );

    const plain = page
        .locator("ytd-video-renderer")
        .filter({ hasText: "오늘의 먹방" });
    await expect(plain.locator("#description-text")).toHaveCSS(
        "filter",
        "none",
    );
});

test("시청 추천 카드는 재생 설명에 있는 해시태그로 키워드를 찾아 가리고, 맞지 않는 카드는 가리지 않음", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=vlog",
                title: "오늘의 브이로그",
                channel: "Vlogger",
                age: "1일 전",
                views: "1만",
            }),
            lockupCard({
                href: "/watch?v=food",
                title: "오늘의 먹방",
                channel: "Vlogger",
                age: "1일 전",
                views: "1만",
            }),
        ],
        1,
        {
            vlog: { description: "오늘 경기 #LCK" },
            food: { description: "맛집 탐방" },
        },
    );

    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 먹방")).toHaveCount(0);
});

test("쇼츠 카드는 재생 설명에만 있는 키워드로도 가리고, 맞지 않는 카드는 가리지 않음", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            shortsCard("short-vlog", "오늘의 브이로그"),
            shortsCard("short-food", "오늘의 먹방"),
        ],
        1,
        {
            "short-vlog": { description: "오늘 경기 LCK 요약" },
            "short-food": { description: "맛집 탐방" },
        },
    );

    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 먹방")).toHaveCount(0);
});

test("쇼츠 카드는 게시 시점으로 기간을 판정해 7일 밖의 영상은 가리지 않음", async ({
    context,
    extensionId,
}) => {
    await addLckWithSevenDayPeriod(context, extensionId);
    const now = Date.now();
    // 처음에는 두 카드가 모두 가려지고, 응답을 받은 뒤에야 개수가 1이 됨
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            shortsCard("new-short", "LCK 최신 쇼츠"),
            shortsCard("old-short", "LCK 지난 쇼츠"),
        ],
        1,
        {
            "new-short": {
                publishDate: new Date(now - DAY_MS).toISOString(),
            },
            "old-short": {
                publishDate: new Date(now - 60 * DAY_MS).toISOString(),
            },
        },
    );

    await expect(hiddenCard(page, "LCK 최신 쇼츠")).toHaveCount(1);
    await expect(hiddenCard(page, "LCK 지난 쇼츠")).toHaveCount(0);
});

test("플레이어 응답이 실패해도 게시 시점을 모르는 쇼츠 카드는 가려진 상태를 유지함", async ({
    context,
    extensionId,
}) => {
    await addLckWithSevenDayPeriod(context, extensionId);
    const failed = context.waitForEvent(
        "response",
        (response) =>
            response.url().includes("/youtubei/v1/player") &&
            response.status() === 500,
    );
    const page = await openYoutube(
        context,
        WATCH_URL,
        [shortsCard("error-short", "LCK 쇼츠")],
        1,
        { "error-short": { httpStatus: 500 } },
    );

    await failed;
    // 확장 프로그램이 응답을 처리할 시간을 줌
    await page.waitForTimeout(100);
    await expect(hiddenCard(page, "LCK 쇼츠")).toHaveCount(1);
});

test("비공식 API 사용을 끄면 조회하지 않아 설명에만 키워드가 있는 카드는 가리지 않고, 다시 켜면 열려 있던 탭에서 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const labPage = await openExperimental(context, extensionId);
    const apiSwitch = labPage.getByRole("switch", { name: "비공식 API 사용" });
    await apiSwitch.click();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "false");

    // 저장된 뒤에 유튜브를 열도록 다시 불러와 확인
    await labPage.reload();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "false");

    const playerRequests: string[] = [];
    context.on("request", (request) => {
        if (request.url().includes("/youtubei/v1/player")) {
            playerRequests.push(request.url());
        }
    });
    const youtubePage = await openYoutube(
        context,
        WATCH_URL,
        [
            lockupCard({
                href: "/watch?v=lck",
                title: "LCK 하이라이트",
                channel: "LCK",
                age: "2일 전",
                views: "5.4만",
            }),
            lockupCard({
                href: "/watch?v=vlog",
                title: "오늘의 브이로그",
                channel: "Vlogger",
                age: "1일 전",
                views: "1만",
            }),
        ],
        1,
        { vlog: { description: "오늘 경기 #LCK" } },
    );
    await expect(hiddenCard(youtubePage, "LCK 하이라이트")).toHaveCount(1);
    await expect(hiddenCard(youtubePage, "오늘의 브이로그")).toHaveCount(0);

    // 잘못 보낸 요청이 나타날 시간을 줌
    await youtubePage.waitForTimeout(100);
    expect(playerRequests).toHaveLength(0);

    await labPage.bringToFront();
    await apiSwitch.click();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "true");

    await youtubePage.bringToFront();
    await expect(hiddenCard(youtubePage, "오늘의 브이로그")).toHaveCount(1);
    expect(playerRequests.length).toBeGreaterThan(0);
});

test("콘솔 로그가 꺼져 있으면 유튜브 탭 콘솔에 아무것도 남기지 않고, 정보면 가린 이유만, 디버그면 조회 결과까지 남김", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const logs: string[] = [];
    context.on("console", (message) => {
        if (message.text().includes("[Stop YT Spoilers]")) {
            logs.push(message.text());
        }
    });
    const cards = [
        lockupCard({
            href: "/watch?v=vlog",
            title: "오늘의 브이로그",
            channel: "Vlogger",
            age: "1일 전",
            views: "1만",
        }),
    ];
    const players: Record<string, PlayerAnswer> = {
        vlog: { description: "오늘 경기 #LCK" },
    };

    const youtubePage = await openYoutube(
        context,
        WATCH_URL,
        cards,
        1,
        players,
    );
    // 카드는 조회가 끝난 뒤에 가려지므로, 가려진 시점에 로그가 없어야 함
    expect(logs).toHaveLength(0);
    await youtubePage.close();

    const labPage = await openExperimental(context, extensionId);
    const slider = labPage.getByRole("slider", { name: "콘솔 로그" });
    await slider.press("ArrowRight");
    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuetext", "정보");

    await labPage.reload();
    await expect(slider).toHaveAttribute("aria-valuetext", "정보");

    const infoPage = await openYoutube(context, WATCH_URL, cards, 1, players);
    await expect
        .poll(() =>
            logs.some((log) =>
                log.includes("설명 때문에 가린 영상: vlog (키워드: LCK)"),
            ),
        )
        .toBe(true);
    expect(logs.some((log) => log.includes("영상 정보 조회 결과"))).toBe(false);
    await infoPage.close();
    // 다음 검사가 이전 로그로 통과하지 않도록 비움
    logs.length = 0;

    await labPage.bringToFront();
    await slider.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "디버그");

    await labPage.reload();
    await expect(slider).toHaveAttribute("aria-valuetext", "디버그");

    await openYoutube(context, WATCH_URL, cards, 1, players);
    await expect
        .poll(() =>
            logs.some((log) => log.includes("영상 정보 조회 결과: vlog")),
        )
        .toBe(true);
    await expect
        .poll(() =>
            logs.some((log) =>
                log.includes("설명 때문에 가린 영상: vlog (키워드: LCK)"),
            ),
        )
        .toBe(true);
});

test("비공식 API가 실패하면 설명에만 있는 키워드를 Data API로 찾아 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    await saveDataApi(context, extensionId, {
        apiKey: "test-key",
        enabled: true,
    });
    const requests = await routeDataApi(
        context,
        { vlog: "오늘 경기 #LCK", food: "맛집 탐방" },
        "test-key",
    );
    const page = await openYoutube(
        context,
        WATCH_URL,
        [
            vlogCard(),
            lockupCard({
                href: "/watch?v=food",
                title: "오늘의 먹방",
                channel: "Vlogger",
                age: "1일 전",
                views: "1만",
            }),
        ],
        1,
        { vlog: { httpStatus: 500 }, food: { httpStatus: 500 } },
    );

    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 먹방")).toHaveCount(0);
    expect(
        requests.some(
            (request) =>
                request.apiKey === "test-key" && request.ids.includes("vlog"),
        ),
    ).toBe(true);
});

test("Data API가 꺼져 있으면 키가 있어도 비공식 API가 실패할 때 Data API를 조회하지 않음", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    await saveDataApi(context, extensionId, { apiKey: "test-key" });
    const requests = await routeDataApi(
        context,
        { vlog: "오늘 경기 #LCK" },
        "test-key",
    );
    const failed = context.waitForEvent(
        "response",
        (response) =>
            response.url().includes("/youtubei/v1/player") &&
            response.status() === 500,
    );
    const page = await openYoutube(context, WATCH_URL, [vlogCard()], 0, {
        vlog: { httpStatus: 500 },
    });

    await failed;
    // 확장 프로그램이 응답을 처리할 시간을 줌
    await page.waitForTimeout(100);
    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(0);
    expect(requests).toHaveLength(0);
});

test("키가 틀리면 설명 키워드 카드를 가리지 않고, 올바른 키를 저장하면 새로고침 없이 같은 탭에서 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    await saveDataApi(context, extensionId, {
        apiKey: "wrong-key",
        enabled: true,
    });
    const requests = await routeDataApi(
        context,
        { vlog: "오늘 경기 #LCK" },
        "right-key",
    );
    const page = await openYoutube(
        context,
        WATCH_URL,
        [lckCard(), vlogCard()],
        1,
        { vlog: { httpStatus: 500 } },
    );

    // 잘못된 키의 응답을 처리할 시간을 줌
    await expect.poll(() => requests.length).toBe(1);
    await page.waitForTimeout(100);
    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(0);

    await saveDataApi(context, extensionId, { apiKey: "right-key" });
    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
    await expect(hiddenCard(page, "LCK 하이라이트")).toHaveCount(1);
    expect(requests.map((request) => request.apiKey)).toEqual([
        "wrong-key",
        "right-key",
    ]);
});

test("쇼츠 카드는 채널이 예외 채널이면 설명 키워드가 있어도 가리지 않고, 다른 채널이면 가림", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    await addChannelToLck(context, extensionId, "@TestChannel");
    await saveDataApi(context, extensionId, {
        apiKey: "test-key",
        enabled: true,
    });
    await routeDataApi(
        context,
        {
            "short-ok": "오늘 경기 LCK 요약",
            "short-other": "오늘 경기 LCK 요약",
        },
        "test-key",
    );
    const cards = [
        shortsCard("short-ok", "오늘의 먹방"),
        shortsCard("short-other", "오늘의 브이로그"),
    ];
    await routeYoutube(context, cards, {
        "short-ok": { httpStatus: 500 },
        "short-other": { httpStatus: 500 },
    });
    // routeYoutube 뒤에 등록해 oEmbed 요청이 이 응답을 받도록 함
    const oembedRequests = await routeOembed(context, {
        "short-ok": "https://www.youtube.com/@TestChannel",
        "short-other": "https://www.youtube.com/@Other",
    });

    const page = await context.newPage();
    await page.goto(WATCH_URL);
    await expect
        .poll(() => oembedRequests)
        .toEqual(expect.arrayContaining(["short-ok", "short-other"]));
    await expect(hiddenCard(page, "오늘의 브이로그")).toHaveCount(1);
    await expect(hiddenCard(page, "오늘의 먹방")).toHaveCount(0);
});

test("Data API로 가린 카드는 비공식 API를 다시 켜도 가려진 상태를 유지하고 플레이어 요청을 보내지 않음", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    await saveDataApi(context, extensionId, {
        apiKey: "test-key",
        enabled: true,
    });
    await routeDataApi(context, { vlog: "오늘 경기 #LCK" }, "test-key");
    const labPage = await openExperimental(context, extensionId);
    const apiSwitch = labPage.getByRole("switch", { name: "비공식 API 사용" });
    await apiSwitch.click();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "false");

    const playerBodies: string[] = [];
    context.on("request", (request) => {
        if (request.url().includes("/youtubei/v1/player")) {
            playerBodies.push(request.postData() ?? "");
        }
    });
    const youtubePage = await openYoutube(context, WATCH_URL, [vlogCard()], 1, {
        vlog: { description: "오늘 경기 #LCK" },
    });

    await labPage.bringToFront();
    await apiSwitch.click();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "true");

    await youtubePage.bringToFront();
    // 설정 변경 뒤 카드를 다시 판정할 시간을 줌
    await youtubePage.waitForTimeout(100);
    await expect(hiddenCard(youtubePage, "오늘의 브이로그")).toHaveCount(1);
    expect(playerBodies.some((body) => body.includes('"videoId":"vlog"'))).toBe(
        false,
    );
});
