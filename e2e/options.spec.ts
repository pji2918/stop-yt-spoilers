import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import type { BrowserContext, Locator, Page } from "@playwright/test";

import { test, expect, addKeyword } from "./fixtures";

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
