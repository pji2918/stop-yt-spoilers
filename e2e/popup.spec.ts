import type { BrowserContext, Locator, Page } from "@playwright/test";

import { test, expect, addKeyword, routeYoutube, videoCard } from "./fixtures";

/**
 * 키워드 LCK를 등록하고 주어진 카드로 유튜브 페이지를 연 뒤, 가림 카드 수가 기대값이 될 때까지 기다립니다.
 * hiddenCardCount는 영상 수가 아니라 가려진 카드 수입니다. 같은 영상의 카드가 여러 개면 각각 셉니다.
 * 스캔은 requestAnimationFrame으로 돌기 때문에 유튜브 페이지가 앞에 있는 상태에서 기다립니다.
 * @returns 유튜브 페이지입니다.
 */
async function openBlockedYoutube(
    context: BrowserContext,
    extensionId: string,
    cards: string[],
    hiddenCardCount: number,
): Promise<Page> {
    await addKeyword(context, extensionId, "LCK");
    await routeYoutube(context, cards);
    const youtube = await context.newPage();
    await youtube.goto("https://www.youtube.com/");
    await expect(youtube.locator("[data-syspoiler]")).toHaveCount(
        hiddenCardCount,
    );
    return youtube;
}

/**
 * 팝업을 탭으로 열고 현재 탭의 개수를 조회하게 합니다.
 * 팝업을 탭으로 열면 팝업 자신이 활성 탭이 되어 유튜브 페이지의 개수를 조회할 수 없으므로,
 * 팝업을 연 뒤 활성 페이지를 앞으로 가져오고 팝업을 다시 불러와 조회를 시작합니다.
 * 팝업은 열려 있는 동안 1초마다 다시 조회하므로, 이후에는 팝업을 앞으로 가져오지 않아야 합니다. 팝업이 앞에 있으면 자신이 활성 탭이 되어 "유튜브 페이지가 아닙니다."가 됩니다.
 * @returns 팝업 페이지입니다.
 */
async function openPopup(
    context: BrowserContext,
    extensionId: string,
    activePage: Page,
): Promise<Page> {
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await activePage.bringToFront();
    await popup.reload();
    return popup;
}

type LabelType = "현재 탭" | "누적";

/** 팝업에서 라벨 아래에 있는 숫자 값을 찾습니다. */
function countValue(popup: Page, label: LabelType): Locator {
    return popup.locator(`p:text-is("${label}") + p`);
}

test("유튜브 페이지가 아니면 안내 문구를 보여 줌", async ({
    context,
    extensionId,
}) => {
    const activePage = await context.newPage();
    const popup = await openPopup(context, extensionId, activePage);

    await expect(popup.getByText("유튜브 페이지가 아닙니다.")).toBeVisible();
    await expect(popup.getByText("차단된 영상")).toHaveCount(0);
    await expect(
        popup.getByRole("switch", { name: "전체 켜기/끄기" }),
    ).toBeEnabled();
});

test("키워드가 없으면 안내 문구와 전체 switch 비활성을 보여 줌", async ({
    context,
    extensionId,
}) => {
    await routeYoutube(context, [
        videoCard({ id: "vlog", title: "오늘의 브이로그" }),
    ]);
    const youtube = await context.newPage();
    await youtube.goto("https://www.youtube.com/");
    const popup = await openPopup(context, extensionId, youtube);

    await expect(popup.getByText("차단한 키워드가 없습니다.")).toBeVisible();
    await expect(
        popup.getByText("설정에서 키워드를 추가해 주세요."),
    ).toBeVisible();
    await expect(
        popup.getByRole("switch", { name: "전체 켜기/끄기" }),
    ).toBeDisabled();
    await expect(
        popup.getByRole("switch", { name: "마우스를 올려서 보기" }),
    ).toBeEnabled();
});

test("키워드가 포함된 영상만 현재 탭과 누적에 셈", async ({
    context,
    extensionId,
}) => {
    const youtube = await openBlockedYoutube(
        context,
        extensionId,
        [
            videoCard({ id: "lck", title: "LCK 하이라이트" }),
            videoCard({ id: "vlog", title: "오늘의 브이로그" }),
        ],
        1,
    );
    const popup = await openPopup(context, extensionId, youtube);

    await expect(countValue(popup, "현재 탭")).toHaveText("1");
    await expect(countValue(popup, "누적")).toHaveText("1");
});

test("팝업을 다시 열지 않아도 전체를 끄면 현재 탭은 0이 되고 누적은 유지됨", async ({
    context,
    extensionId,
}) => {
    const youtube = await openBlockedYoutube(
        context,
        extensionId,
        [
            videoCard({ id: "lck", title: "LCK 하이라이트" }),
            videoCard({ id: "vlog", title: "오늘의 브이로그" }),
        ],
        1,
    );
    const popup = await openPopup(context, extensionId, youtube);
    // 누적은 500ms 뒤에 기록되므로 끄기 전 반영 확인
    await expect(countValue(popup, "누적")).toHaveText("1");

    const toggle = popup.getByRole("switch", { name: "전체 켜기/끄기" });
    await toggle.dispatchEvent("click");
    await expect(youtube.locator("html")).toHaveAttribute(
        "data-syspoiler-off",
        "",
    );
    await expect(countValue(popup, "현재 탭")).toHaveText("0");
    await expect(countValue(popup, "누적")).toHaveText("1");
    await expect(toggle).toHaveAttribute("aria-checked", "false");

    await toggle.dispatchEvent("click");
    await expect(countValue(popup, "현재 탭")).toHaveText("1");
});

test("설정 열기를 누르면 옵션 페이지가 열림", async ({
    context,
    extensionId,
}) => {
    const activePage = await context.newPage();
    const popup = await openPopup(context, extensionId, activePage);

    await popup.bringToFront();
    const optionsPagePromise = context.waitForEvent("page");
    await popup.getByRole("button", { name: "설정 열기" }).click();
    const optionsPage = await optionsPagePromise;

    await expect(optionsPage).toHaveURL(/options\.html/);
});

test("같은 영상의 카드가 여러 개면 한 번만 셈", async ({
    context,
    extensionId,
}) => {
    // Given: 같은 영상 2개와 다른 영상 1개
    const cards = [
        videoCard({
            id: "lck",
            title: "LCK 하이라이트",
        }),
        videoCard({
            id: "lck",
            title: "LCK 하이라이트",
        }),
        videoCard({
            id: "lck2",
            title: "LCK 다시보기",
        }),
    ];

    // When
    // 페이지 열기
    const page = await openBlockedYoutube(context, extensionId, cards, 3);
    // 확장 프로그램 팝업 열기
    const popup = await openPopup(context, extensionId, page);
    // Then: 2개 차단 예상
    await expect(countValue(popup, "누적")).toHaveText("2");
    await expect(countValue(popup, "현재 탭")).toHaveText("2");
});
