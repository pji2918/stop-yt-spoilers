import type { Page } from "@playwright/test";

import {
    SYNC_KEYWORD_PREFIX,
    SYNC_PREFS_KEY,
    parsePersistedSettings,
    type PersistedSettingsPayload,
} from "../utils/sync";
import type { Keyword } from "../utils/types";
import { test, expect } from "./fixtures";

declare const chrome: typeof browser;

async function readSyncStorage(page: Page): Promise<Record<string, unknown>> {
    return page.evaluate(async (): Promise<Record<string, unknown>> => {
        const items: Record<string, unknown> =
            await chrome.storage.sync.get(null);
        return items;
    });
}

async function readLocalSettings(
    page: Page,
): Promise<PersistedSettingsPayload | null> {
    const raw = await page.evaluate(async (): Promise<unknown> => {
        const result = await chrome.storage.local.get("settings");
        return result.settings;
    });
    return parsePersistedSettings(raw);
}

test("동기화 대상 변경은 chrome.storage.sync에 반영되고 로컬 전용 설정은 포함되지 않음", async ({
    context,
    extensionId,
}) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();

    // 키워드 추가
    await page.getByRole("textbox", { name: "차단할 키워드" }).fill("LCK");
    await page.getByRole("button", { name: "추가", exact: true }).click();
    await expect(page.getByText("LCK", { exact: true })).toBeVisible();

    let addedId = "";
    await expect
        .poll(async () => {
            const items = await readSyncStorage(page);
            const prefs = items[SYNC_PREFS_KEY];
            if (
                typeof prefs !== "object" ||
                prefs === null ||
                !("keywordOrder" in prefs) ||
                !Array.isArray(prefs.keywordOrder)
            ) {
                return false;
            }
            const firstId: unknown = prefs.keywordOrder[0];
            if (typeof firstId !== "string") {
                return false;
            }
            addedId = firstId;
            return `${SYNC_KEYWORD_PREFIX}${firstId}` in items;
        })
        .toBe(true);

    const addedKey = `${SYNC_KEYWORD_PREFIX}${addedId}`;
    expect(await readSyncStorage(page)).toEqual({
        [SYNC_PREFS_KEY]: {
            version: 1,
            revealOnHover: false,
            unofficialApiEnabled: true,
            keywordOrder: [addedId],
        },
        [addedKey]: {
            id: addedId,
            text: "LCK",
            target: "all",
            period: null,
            channels: [],
        },
    });

    // 키워드 수정
    await page.getByText("LCK", { exact: true }).click();
    await page.getByText("섬네일만", { exact: true }).click();
    await page.getByRole("textbox", { name: "업로드 기간 숫자" }).fill("7");

    await expect
        .poll(async () => {
            const items = await readSyncStorage(page);
            return items[addedKey];
        })
        .toEqual({
            id: addedId,
            text: "LCK",
            target: "thumbnail",
            period: { value: 7, unit: "day" },
            channels: [],
        });

    // 표시 설정 변경
    await page.getByRole("link", { name: "표시 설정", exact: true }).click();
    await page.getByRole("switch", { name: "마우스를 올려서 보기" }).click();

    await expect
        .poll(async () => {
            const items = await readSyncStorage(page);
            return items[SYNC_PREFS_KEY];
        })
        .toEqual({
            version: 1,
            revealOnHover: true,
            unofficialApiEnabled: true,
            keywordOrder: [addedId],
        });

    // 실험실의 비공식 API 사용과 로컬 전용 설정(dataApiEnabled, logLevel) 변경
    await page.getByRole("link", { name: "실험실", exact: true }).click();
    await page.getByRole("switch", { name: "비공식 API 사용" }).click();

    await expect
        .poll(async () => {
            const items = await readSyncStorage(page);
            return items[SYNC_PREFS_KEY];
        })
        .toEqual({
            version: 1,
            revealOnHover: true,
            unofficialApiEnabled: false,
            keywordOrder: [addedId],
        });

    await page.getByRole("switch", { name: "YouTube Data API 사용" }).click();
    await page.getByRole("slider", { name: "콘솔 로그" }).press("ArrowRight");

    // 팝업에서 전역 켜기/끄기(enabled) 변경
    const popupPage = await context.newPage();
    await popupPage.goto(`chrome-extension://${extensionId}/popup.html`);
    const enabledSwitch = popupPage.getByRole("switch", {
        name: "전체 켜기/끄기",
    });
    await expect(enabledSwitch).toHaveAttribute("aria-checked", "true");
    await enabledSwitch.click();
    await expect(enabledSwitch).toHaveAttribute("aria-checked", "false");
    await popupPage.close();

    await expect
        .poll(async () => {
            const local = await readLocalSettings(page);
            return local === null
                ? null
                : {
                      enabled: local.state.enabled,
                      dataApiEnabled: local.state.dataApiEnabled,
                      logLevel: local.state.logLevel,
                  };
        })
        .toEqual({
            enabled: false,
            dataApiEnabled: true,
            logLevel: "error",
        });

    const syncAfterLocalOnly = await readSyncStorage(page);
    const syncPrefs = syncAfterLocalOnly[SYNC_PREFS_KEY];
    expect(syncPrefs).toEqual({
        version: 1,
        revealOnHover: true,
        unofficialApiEnabled: false,
        keywordOrder: [addedId],
    });
    if (typeof syncPrefs === "object" && syncPrefs !== null) {
        expect("enabled" in syncPrefs).toBe(false);
        expect("dataApiEnabled" in syncPrefs).toBe(false);
        expect("logLevel" in syncPrefs).toBe(false);
    }

    // 키워드 삭제
    await page.getByRole("link", { name: "차단 목록", exact: true }).click();
    await page.getByRole("button", { name: "LCK 삭제" }).click();
    await page.getByRole("button", { name: "삭제", exact: true }).click();

    await expect
        .poll(async () => readSyncStorage(page))
        .toEqual({
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: true,
                unofficialApiEnabled: false,
                keywordOrder: [],
            },
        });
});

test("chrome.storage.sync에 직접 쓴 설정이 storage.local과 옵션 페이지 UI에 반영되고 로컬 전용 설정은 유지됨", async ({
    context,
    extensionId,
}) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole("link", { name: "차단 목록" })).toBeVisible();

    // 로컬 전용 설정을 기본값과 다르게 설정
    await page.getByRole("link", { name: "실험실", exact: true }).click();
    await page.getByRole("switch", { name: "YouTube Data API 사용" }).click();
    const logSlider = page.getByRole("slider", { name: "콘솔 로그" });
    await logSlider.press("End");
    await expect(logSlider).toHaveAttribute("aria-valuetext", "디버그");

    await page.evaluate(async () => {
        const result = await chrome.storage.local.get("settings");
        const raw: unknown = result.settings;
        const parsed: unknown =
            typeof raw === "string" ? JSON.parse(raw) : null;
        if (
            typeof parsed === "object" &&
            parsed !== null &&
            "state" in parsed &&
            typeof parsed.state === "object" &&
            parsed.state !== null
        ) {
            await chrome.storage.local.set({
                settings: JSON.stringify({
                    ...parsed,
                    state: {
                        ...parsed.state,
                        enabled: false,
                    },
                }),
            });
        }
    });

    const kw1: Keyword = {
        id: "sync-kw-1",
        text: "결승전",
        target: "all",
        period: null,
        channels: [],
    };
    const kw2: Keyword = {
        id: "sync-kw-2",
        text: "하이라이트",
        target: "thumbnail",
        period: { value: 3, unit: "day" },
        channels: ["@Official"],
    };

    await page.evaluate(
        async ({ prefsKey, kwPrefix, first, second }) => {
            await chrome.storage.sync.set({
                [prefsKey]: {
                    version: 1,
                    revealOnHover: true,
                    unofficialApiEnabled: false,
                    keywordOrder: [first.id, second.id],
                },
                [`${kwPrefix}${first.id}`]: first,
                [`${kwPrefix}${second.id}`]: second,
            });
        },
        {
            prefsKey: SYNC_PREFS_KEY,
            kwPrefix: SYNC_KEYWORD_PREFIX,
            first: kw1,
            second: kw2,
        },
    );

    await expect
        .poll(async () => readLocalSettings(page))
        .toEqual({
            state: {
                enabled: false,
                revealOnHover: true,
                keywords: [kw1, kw2],
                unofficialApiEnabled: false,
                dataApiEnabled: true,
                logLevel: "debug",
            },
            version: 1,
        });

    // 옵션 페이지 UI에 반영 및 로컬 전용 설정 유지 확인
    await expect(
        page.getByRole("switch", { name: "비공식 API 사용" }),
    ).toHaveAttribute("aria-checked", "false");
    await expect(
        page.getByRole("switch", { name: "YouTube Data API 사용" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
        page.getByRole("slider", { name: "콘솔 로그" }),
    ).toHaveAttribute("aria-valuetext", "디버그");

    await page.getByRole("link", { name: "표시 설정", exact: true }).click();
    await expect(
        page.getByRole("switch", { name: "마우스를 올려서 보기" }),
    ).toHaveAttribute("aria-checked", "true");

    await page.getByRole("link", { name: "차단 목록", exact: true }).click();
    const listItems = page.locator("main ul > li");
    await expect(listItems).toHaveCount(2);
    await expect(listItems.nth(0)).toContainText("결승전");
    await expect(listItems.nth(1)).toContainText("하이라이트");
});
