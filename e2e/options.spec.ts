import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import type { BrowserContext, Locator, Page } from "@playwright/test";

import { test, expect, addKeyword, routeDataApi } from "./fixtures";

/**
 * 옵션 페이지를 새 탭으로 열고 서랍이 그려질 때까지 기다립니다.
 * @returns 옵션 페이지입니다.
 */
async function openOptions(
    context: BrowserContext,
    extensionId: string,
): Promise<Page> {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();
    return page;
}

/**
 * 키워드 LCK를 등록한 뒤 옵션 페이지에서 LCK 행을 펼칩니다.
 * @returns 옵션 페이지입니다.
 */
async function openLckSettings(
    context: BrowserContext,
    extensionId: string,
): Promise<Page> {
    await addKeyword(context, extensionId, "LCK");
    const page = await openOptions(context, extensionId);
    await page.getByText("LCK", { exact: true }).click();
    await expect(page.getByText("가릴 대상")).toBeVisible();
    return page;
}

/**
 * 옵션 페이지에서 실험실 탭을 눌러 실험실 화면을 엽니다.
 * @returns 옵션 페이지입니다.
 */
async function openExperimental(
    context: BrowserContext,
    extensionId: string,
): Promise<Page> {
    const page = await openOptions(context, extensionId);
    await page.getByRole("link", { name: "실험실", exact: true }).click();
    return page;
}

/** 펼쳐진 키워드에 채널 핸들을 입력해 추가합니다. */
async function addChannel(page: Page, handle: string): Promise<void> {
    await page
        .getByRole("textbox", { name: "채널 핸들", exact: true })
        .fill(handle);
    await page.getByRole("button", { name: "채널 추가" }).click();
}

/**
 * Toggle 노브의 여백을 테두리 안쪽 기준으로 잽니다.
 * @returns 왼쪽, 오른쪽, 위, 아래 여백(px)입니다.
 */
async function knobSpacing(toggle: Locator): Promise<{
    left: number;
    right: number;
    top: number;
    bottom: number;
}> {
    const track = await toggle.boundingBox();
    const knob = await toggle.locator('span[aria-hidden="true"]').boundingBox();
    if (track === null || knob === null) {
        throw new Error("Toggle 또는 노브의 위치를 읽지 못했습니다.");
    }

    // 테두리 두께 1px
    return {
        left: knob.x - (track.x + 1),
        right: track.x + track.width - 1 - (knob.x + knob.width),
        top: knob.y - (track.y + 1),
        bottom: track.y + track.height - 1 - (knob.y + knob.height),
    };
}

/**
 * 슬라이더 입력 뒤에 오는 그림 요소의 중심을 슬라이더 왼쪽 가장자리 기준으로 잽니다.
 * 입력 뒤의 span은 차례로 레일, 채워진 부분, 단계마다 하나씩의 눈금, 마지막으로 손잡이입니다.
 * @returns 그림 요소 중심의 x 좌표(px)입니다.
 */
async function spanCenter(slider: Locator, position: string): Promise<number> {
    const input = await slider.boundingBox();
    const span = await slider
        .locator(`xpath=following-sibling::span[${position}]`)
        .boundingBox();
    if (input === null || span === null) {
        throw new Error("슬라이더 또는 그림 요소의 위치를 읽지 못했습니다.");
    }

    return span.x + span.width / 2 - input.x;
}

test("키워드를 추가하면 목록과 기본 요약이 보임", async ({
    context,
    extensionId,
}) => {
    const page = await openOptions(context, extensionId);
    await expect(page.getByText("차단한 키워드가 없습니다.")).toBeVisible();

    await page.getByRole("textbox", { name: "차단할 키워드" }).fill("LCK");
    await page.getByRole("button", { name: "추가", exact: true }).click();

    await expect(page.getByText("LCK", { exact: true })).toBeVisible();
    await expect(page.getByText("전체 기간", { exact: true })).toBeVisible();
});

test("이미 있는 키워드는 중복 오류를 보여 줌", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openOptions(context, extensionId);

    await page.getByRole("textbox", { name: "차단할 키워드" }).fill("l c k");
    await page.getByRole("button", { name: "추가", exact: true }).click();

    await expect(page.getByText("이미 추가한 키워드입니다.")).toBeVisible();
});

test("삭제는 확인 후에만 실행됨", async ({ context, extensionId }) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openOptions(context, extensionId);

    await page.getByRole("button", { name: "LCK 삭제" }).click();
    await expect(page.getByText("이 키워드를 삭제하시겠습니까?")).toBeVisible();
    await expect(page.getByText("가릴 대상")).toHaveCount(0);

    await page.getByRole("button", { name: "취소" }).click();
    await expect(page.getByText("이 키워드를 삭제하시겠습니까?")).toBeHidden();
    await expect(page.getByRole("button", { name: "LCK 삭제" })).toBeVisible();

    await page.getByRole("button", { name: "LCK 삭제" }).click();
    await page.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(page.getByText("차단한 키워드가 없습니다.")).toBeVisible();
});

test("키워드 글자를 누르면 설정이 펼쳐지고 다시 누르면 접힘", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openOptions(context, extensionId);

    await page.getByText("LCK", { exact: true }).click();
    await expect(page.getByText("가릴 대상")).toBeVisible();

    await page.getByText("LCK", { exact: true }).click();
    await expect(page.getByText("가릴 대상")).toBeHidden();
});

test("화살표 버튼을 누르면 설정이 한 번만 토글됨", async ({
    context,
    extensionId,
}) => {
    await addKeyword(context, extensionId, "LCK");
    const page = await openOptions(context, extensionId);

    await page.getByRole("button", { name: "LCK 설정 펼치기" }).click();
    const collapse = page.getByRole("button", { name: "LCK 설정 접기" });
    await expect(collapse).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("가릴 대상")).toBeVisible();

    await collapse.click();
    await expect(
        page.getByRole("button", { name: "LCK 설정 펼치기" }),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("가릴 대상")).toBeHidden();
});

test("업로드 기간을 입력하면 단위를 고를 수 있고 비우면 전체 기간이 됨", async ({
    context,
    extensionId,
}) => {
    const page = await openLckSettings(context, extensionId);
    const unitGroup = page.getByRole("radiogroup", {
        name: "업로드 기간 단위",
    });
    const periodInput = page.getByRole("textbox", { name: "업로드 기간 숫자" });

    await expect(unitGroup.getByRole("radio", { name: "일" })).toBeDisabled();

    await periodInput.fill("7");
    await expect(unitGroup.getByRole("radio", { name: "일" })).toBeEnabled();
    await expect(page.getByText("최근 7일", { exact: true })).toBeVisible();

    await unitGroup.getByText("주", { exact: true }).click();
    await expect(unitGroup.getByRole("radio", { name: "주" })).toBeChecked();
    await expect(page.getByText("최근 7주", { exact: true })).toBeVisible();

    await periodInput.fill("");
    await expect(unitGroup.getByRole("radio", { name: "일" })).toBeDisabled();
    await expect(page.getByText("전체 기간", { exact: true })).toBeVisible();
});

test("예외 채널은 @로 시작해야 추가되고 삭제할 수 있음", async ({
    context,
    extensionId,
}) => {
    const page = await openLckSettings(context, extensionId);

    await addChannel(page, "LCK");
    await expect(
        page.getByText("@로 시작하는 핸들을 입력해 주세요."),
    ).toBeVisible();

    await page
        .getByRole("textbox", { name: "채널 핸들", exact: true })
        .fill("@LCK");
    await page.getByRole("button", { name: "채널 추가" }).click();
    await expect(page.getByRole("button", { name: "@LCK 수정" })).toBeVisible();

    await page.getByRole("button", { name: "@LCK 삭제" }).click();
    await expect(page.getByRole("button", { name: "@LCK 수정" })).toHaveCount(
        0,
    );
});

test("채널 칩을 Enter로 저장함", async ({ context, extensionId }) => {
    const page = await openLckSettings(context, extensionId);
    await addChannel(page, "@LCK");

    await page.getByRole("button", { name: "@LCK 수정" }).click();
    const editInput = page.getByRole("textbox", {
        name: "채널 핸들 수정",
        exact: true,
    });
    await editInput.fill("@A");
    await editInput.press("Enter");

    await expect(page.getByRole("button", { name: "@A 수정" })).toBeVisible();
    await expect(page.getByRole("button", { name: "@LCK 수정" })).toHaveCount(
        0,
    );
});

test("채널 칩을 Esc로 수정 취소함", async ({ context, extensionId }) => {
    const page = await openLckSettings(context, extensionId);
    await addChannel(page, "@LCK");

    await page.getByRole("button", { name: "@LCK 수정" }).click();
    const editInput = page.getByRole("textbox", {
        name: "채널 핸들 수정",
        exact: true,
    });
    await editInput.fill("@TEMP");
    await editInput.press("Escape");

    await expect(
        page.getByRole("textbox", { name: "채널 핸들 수정", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "@LCK 수정" })).toBeVisible();
});

test("Esc로 취소한 뒤 다시 수정해 blur하면 저장됨", async ({
    context,
    extensionId,
}) => {
    const page = await openLckSettings(context, extensionId);
    await addChannel(page, "@LCK");

    await page.getByRole("button", { name: "@LCK 수정" }).click();
    await page
        .getByRole("textbox", { name: "채널 핸들 수정", exact: true })
        .press("Escape");

    await page.getByRole("button", { name: "@LCK 수정" }).click();
    const editInput = page.getByRole("textbox", {
        name: "채널 핸들 수정",
        exact: true,
    });
    await editInput.fill("@C");
    await page.getByRole("heading", { name: "차단 목록", exact: true }).click();

    await expect(page.getByRole("button", { name: "@C 수정" })).toBeVisible();
});

test("이미 있는 다른 채널과 중복이면 Enter 시 오류를 보여 주고 편집을 유지함", async ({
    context,
    extensionId,
}) => {
    const page = await openLckSettings(context, extensionId);
    await addChannel(page, "@LCK");
    await addChannel(page, "@OTHER");

    await page.getByRole("button", { name: "@LCK 수정" }).click();
    const editInput = page.getByRole("textbox", {
        name: "채널 핸들 수정",
        exact: true,
    });
    await editInput.fill("@OTHER");
    await editInput.press("Enter");

    await expect(page.getByText("이미 추가한 채널입니다.")).toBeVisible();
    await expect(editInput).toBeVisible();
});

test("채널 칩의 이름 버튼은 좌우 여백 8px이고 hover하면 배경이 투명하지 않음", async ({
    context,
    extensionId,
}) => {
    const page = await openLckSettings(context, extensionId);
    await addChannel(page, "@LCK");

    const chipName = page.getByRole("button", { name: "@LCK 수정" });
    await expect(chipName).toHaveCSS("padding-left", "8px");
    await expect(chipName).toHaveCSS("padding-right", "8px");

    await chipName.hover();
    await expect(chipName).not.toHaveCSS(
        "background-color",
        "rgba(0, 0, 0, 0)",
    );
});

test("표시 설정을 켜면 다시 불러와도 켜져 있음", async ({
    context,
    extensionId,
}) => {
    const page = await openOptions(context, extensionId);
    await page.getByRole("link", { name: "표시 설정", exact: true }).click();

    const hoverSwitch = page.getByRole("switch", {
        name: "마우스를 올려서 보기",
    });
    await hoverSwitch.click();
    await expect(hoverSwitch).toHaveAttribute("aria-checked", "true");

    await page.reload();
    await expect(
        page.getByRole("switch", { name: "마우스를 올려서 보기" }),
    ).toHaveAttribute("aria-checked", "true");
});

test("Toggle 노브는 꺼짐에서는 왼쪽 2px, 켜짐에서는 오른쪽 2px이고 위아래는 3px임", async ({
    context,
    extensionId,
}) => {
    const page = await openOptions(context, extensionId);
    await page.getByRole("link", { name: "표시 설정", exact: true }).click();

    const toggle = page.getByRole("switch", { name: "마우스를 올려서 보기" });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    const off = await knobSpacing(toggle);
    expect(off.left).toBeCloseTo(2, 1);
    expect(off.top).toBeCloseTo(3, 1);
    expect(off.bottom).toBeCloseTo(3, 1);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    const on = await knobSpacing(toggle);
    expect(on.right).toBeCloseTo(2, 1);
    expect(on.top).toBeCloseTo(3, 1);
    expect(on.bottom).toBeCloseTo(3, 1);
});

test("비공식 API 사용은 기본으로 켜져 있고, 끄면 다시 불러와도 꺼져 있음", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);
    const apiSwitch = page.getByRole("switch", { name: "비공식 API 사용" });
    await expect(apiSwitch).toHaveAttribute("aria-checked", "true");

    await apiSwitch.click();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "false");

    await page.reload();
    await expect(apiSwitch).toHaveAttribute("aria-checked", "false");
});

/** Data API 테스트에서 쓰는 올바른 키와 잘못된 키입니다. */
const RIGHT_KEY = "right-key";
const WRONG_KEY = "wrong-key";

/** Data API 오류별로 입력란 아래에 보이는 문구입니다. */
const INVALID_KEY_MESSAGE = "API 키가 올바르지 않습니다.";
const QUOTA_MESSAGE = "오늘 사용할 수 있는 한도를 모두 사용했습니다.";
const DENIED_MESSAGE =
    "YouTube Data API를 사용할 수 없습니다. API 키 설정을 확인해 주세요.";

/**
 * 실험실 페이지에서 YouTube Data API 사용을 켭니다.
 * @returns 옵션 페이지입니다.
 */
async function openDataApi(
    context: BrowserContext,
    extensionId: string,
): Promise<Page> {
    const page = await openExperimental(context, extensionId);
    const dataApiSwitch = page.getByRole("switch", {
        name: "YouTube Data API 사용",
    });
    await dataApiSwitch.click();
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "true");
    return page;
}

/** API 키 입력란에 키를 한 번에 넣고 바로 입력란을 떠납니다. */
async function submitKey(page: Page, key: string): Promise<void> {
    const keyInput = page.getByLabel("API 키", { exact: true });
    await keyInput.fill(key);
    await keyInput.blur();
}

/**
 * role="alert" 요소가 페이지에 새로 추가될 때마다 셉니다. 이미 있던 요소는 세지 않습니다.
 * @returns 지금까지 센 횟수를 읽는 함수입니다.
 */
async function startCountingAlerts(page: Page): Promise<() => Promise<number>> {
    const handle = await page.evaluateHandle(() => {
        const state = { count: 0 };
        const observer = new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (
                        node instanceof Element &&
                        (node.matches('[role="alert"]') ||
                            node.querySelector('[role="alert"]') !== null)
                    ) {
                        state.count += 1;
                    }
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        return state;
    });
    return () => handle.evaluate((state) => state.count);
}

test("YouTube Data API 사용은 기본으로 꺼져 있고, 켜야 키 입력란이 활성화되며 다시 불러와도 유지됨", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);
    const dataApiSwitch = page.getByRole("switch", {
        name: "YouTube Data API 사용",
    });
    const keyInput = page.getByLabel("API 키", { exact: true });
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "false");
    await expect(keyInput).toBeVisible();
    await expect(keyInput).toBeDisabled();

    await dataApiSwitch.click();
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "true");
    await expect(keyInput).toBeEnabled();

    await page.reload();
    await expect(
        page.getByRole("switch", { name: "YouTube Data API 사용" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("API 키", { exact: true })).toBeEnabled();
});

test("잘못된 키를 한 글자씩 입력하면 멈춘 뒤 한 번만 확인해 오류를 보여 주고, 올바른 키로 바꾸면 오류가 사라짐", async ({
    context,
    extensionId,
}) => {
    const requests = await routeDataApi(context, {}, RIGHT_KEY);
    const page = await openDataApi(context, extensionId);
    const keyInput = page.getByLabel("API 키", { exact: true });

    await keyInput.click();
    await keyInput.pressSequentially(WRONG_KEY);
    // 입력하는 동안에는 요청하지 않음
    expect(requests).toHaveLength(0);

    await expect(page.getByText(INVALID_KEY_MESSAGE)).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.apiKey).toBe(WRONG_KEY);

    await keyInput.fill(RIGHT_KEY);
    await expect.poll(() => requests.length).toBe(2);
    await expect(page.getByText(INVALID_KEY_MESSAGE)).toBeHidden();
    expect(requests).toHaveLength(2);
    expect(requests[1]?.apiKey).toBe(RIGHT_KEY);

    await page.reload();
    await expect(page.getByLabel("API 키", { exact: true })).toHaveValue(
        RIGHT_KEY,
    );
});

test("입력란을 떠나면 바로 저장되고 같은 키를 두 번 확인하지 않음", async ({
    context,
    extensionId,
}) => {
    const requests = await routeDataApi(context, {}, RIGHT_KEY);
    const page = await openDataApi(context, extensionId);
    await submitKey(page, RIGHT_KEY);

    await expect.poll(() => requests.length).toBe(1);
    // 입력을 멈춘 뒤의 저장 시간(1초)이 지나도 두 번째 확인이 없어야 함
    await page.waitForTimeout(1500);
    expect(requests).toHaveLength(1);

    await page.reload();
    await expect(page.getByLabel("API 키", { exact: true })).toHaveValue(
        RIGHT_KEY,
    );
});

test("한도 초과와 그 밖의 거부는 각자의 문구를 보여 줌", async ({
    context,
    extensionId,
}) => {
    await routeDataApi(context, {}, RIGHT_KEY, { reason: "quotaExceeded" });
    const page = await openDataApi(context, extensionId);
    const dataApiSwitch = page.getByRole("switch", {
        name: "YouTube Data API 사용",
    });
    await submitKey(page, RIGHT_KEY);
    await expect(page.getByText(QUOTA_MESSAGE)).toBeVisible();

    await routeDataApi(context, {}, RIGHT_KEY, { reason: "forbidden" });
    // 껐다 켜면 키를 다시 확인함
    await dataApiSwitch.click();
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "false");
    await dataApiSwitch.click();
    await expect(page.getByText(DENIED_MESSAGE)).toBeVisible();
    await expect(page.getByText(QUOTA_MESSAGE)).toBeHidden();
});

test("사용 여부를 끄면 오류 문구가 사라짐", async ({
    context,
    extensionId,
}) => {
    await routeDataApi(context, {}, RIGHT_KEY, { reason: "quotaExceeded" });
    const page = await openDataApi(context, extensionId);
    const dataApiSwitch = page.getByRole("switch", {
        name: "YouTube Data API 사용",
    });
    await submitKey(page, RIGHT_KEY);
    await expect(page.getByText(QUOTA_MESSAGE)).toBeVisible();

    await dataApiSwitch.click();
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "false");
    await expect(page.getByText(QUOTA_MESSAGE)).toBeHidden();
});

test("잘못된 키의 오류가 보이는 상태에서 올바른 키로 바꾸면 이전 오류가 다시 깜빡이지 않음", async ({
    context,
    extensionId,
}) => {
    const requests = await routeDataApi(context, {}, RIGHT_KEY);
    const page = await openDataApi(context, extensionId);
    await submitKey(page, WRONG_KEY);
    await expect(page.getByText(INVALID_KEY_MESSAGE)).toBeVisible();

    const countAlerts = await startCountingAlerts(page);
    // blur하지 않고 입력을 멈춰 1초 뒤 저장되게 함
    await page.getByLabel("API 키", { exact: true }).fill(RIGHT_KEY);
    await expect.poll(() => requests.length).toBe(2);
    // 늦게 깜빡이는 오류가 있으면 이 시간 안에 나타남
    await page.waitForTimeout(500);
    expect(await countAlerts()).toBe(0);
    await expect(page.getByText(INVALID_KEY_MESSAGE)).toBeHidden();
});

test("한도 초과로 멈춘 뒤 껐다 켰을 때 키가 정상이면 이전 오류가 깜빡이지 않음", async ({
    context,
    extensionId,
}) => {
    await routeDataApi(context, {}, RIGHT_KEY, { reason: "quotaExceeded" });
    const page = await openDataApi(context, extensionId);
    const dataApiSwitch = page.getByRole("switch", {
        name: "YouTube Data API 사용",
    });
    await submitKey(page, RIGHT_KEY);
    await expect(page.getByText(QUOTA_MESSAGE)).toBeVisible();

    await dataApiSwitch.click();
    await expect(dataApiSwitch).toHaveAttribute("aria-checked", "false");

    const requests = await routeDataApi(context, {}, RIGHT_KEY);
    const countAlerts = await startCountingAlerts(page);
    await dataApiSwitch.click();
    await expect.poll(() => requests.length).toBe(1);
    // 늦게 깜빡이는 오류가 있으면 이 시간 안에 나타남
    await page.waitForTimeout(500);
    expect(await countAlerts()).toBe(0);
    await expect(page.getByText(QUOTA_MESSAGE)).toBeHidden();
});

test("API 키 발급 가이드와 한도 안내 링크는 새 탭으로 열림", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);

    const guide = page.getByRole("link", { name: "API 키 발급 가이드 ↗" });
    await expect(guide).toHaveAttribute(
        "href",
        "https://developers.google.com/youtube/data/guides/authentication#prerequisites",
    );
    await expect(guide).toHaveAttribute("target", "_blank");

    const quota = page.getByRole("link", { name: "한도 안내 ↗" });
    await expect(quota).toHaveAttribute(
        "href",
        "https://developers.google.com/youtube/data/determine_quota_cost",
    );
    await expect(quota).toHaveAttribute("target", "_blank");
});

test("콘솔 로그 단계는 키보드와 글자 클릭으로 바꿀 수 있고 다시 불러와도 유지됨", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);
    const slider = page.getByRole("slider", { name: "콘솔 로그" });
    await expect(slider).toHaveAttribute("aria-valuetext", "꺼짐");

    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuetext", "오류");

    const debugLabel = page.getByText("디버그", { exact: true });
    const box = await debugLabel.boundingBox();
    if (box === null) {
        throw new Error("디버그 글자의 위치를 읽지 못했습니다.");
    }
    // 상자 끝 가장자리를 눌러 끝부분에 누르지 못하는 구간이 없는지 확인
    await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
    await expect(slider).toHaveAttribute("aria-valuetext", "디버그");

    await page.reload();
    await expect(
        page.getByRole("slider", { name: "콘솔 로그" }),
    ).toHaveAttribute("aria-valuetext", "디버그");
});

test("콘솔 로그 슬라이더의 눈금을 누르면 손잡이가 그 눈금의 중심으로 이동함", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);
    const slider = page.getByRole("slider", { name: "콘솔 로그" });
    const box = await slider.boundingBox();
    if (box === null) {
        throw new Error("콘솔 로그 슬라이더의 위치를 읽지 못했습니다.");
    }

    // 가장 오른쪽 눈금부터 누르면 매번 값이 바뀜
    // 눈금은 입력 뒤 span 중 3번째부터 차례로 있음
    const ticks: [string, number, string][] = [
        ["디버그", 260, "6"],
        ["정보", 180, "5"],
        ["오류", 100, "4"],
        ["꺼짐", 20, "3"],
    ];
    for (const [label, x, tick] of ticks) {
        await page.mouse.click(box.x + x, box.y + 12);
        await expect(slider).toHaveAttribute("aria-valuetext", label);
        expect(await spanCenter(slider, tick)).toBeCloseTo(x, 1);
        expect(await spanCenter(slider, "last()")).toBeCloseTo(x, 1);
    }
});

test("창이 좁으면 콘솔 로그 슬라이더가 설명 아래로 내려가 설명이 좁아지지 않음", async ({
    context,
    extensionId,
}) => {
    const page = await openExperimental(context, extensionId);
    await page.setViewportSize({ width: 760, height: 600 });

    const descriptionBox = await page
        .getByText("브라우저 콘솔에 동작 로그를 남깁니다.")
        .boundingBox();
    const sliderBox = await page
        .getByRole("slider", { name: "콘솔 로그" })
        .boundingBox();
    if (descriptionBox === null || sliderBox === null) {
        throw new Error(
            "콘솔 로그 설명 또는 슬라이더의 위치를 읽지 못했습니다.",
        );
    }

    expect(descriptionBox.width).toBeGreaterThanOrEqual(240);
    expect(sliderBox.y).toBeGreaterThanOrEqual(
        descriptionBox.y + descriptionBox.height,
    );
});

test("정보 페이지는 빌드된 버전과 저장소 링크를 보여 줌", async ({
    context,
    extensionId,
}) => {
    const page = await openOptions(context, extensionId);
    await page.getByRole("link", { name: "정보", exact: true }).click();

    const manifestText = await readFile(
        resolve(process.cwd(), ".output/chrome-mv3/manifest.json"),
        "utf8",
    );
    const { version } = JSON.parse(manifestText) as { version: string };
    await expect(page.getByText(version, { exact: true })).toBeVisible();

    const repoLink = page.getByRole("link", { name: "저장소 열기 ↗" });
    await expect(repoLink).toHaveAttribute(
        "href",
        "https://github.com/pji2918/stop-yt-spoilers",
    );
    await expect(repoLink).toHaveAttribute("target", "_blank");
});
