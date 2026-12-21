import {
    test as base,
    chromium,
    expect,
    type BrowserContext,
} from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const extensionPath = resolve(process.cwd(), ".output/chrome-mv3");

/**
 * 빌드된 확장 프로그램이 로드된 브라우저 컨텍스트와 확장 ID를 제공합니다.
 */
export const test = base.extend<{
    context: BrowserContext;
    extensionId: string;
}>({
    // Playwright가 fixture 첫 인자에 구조분해 패턴을 요구
    // eslint-disable-next-line no-empty-pattern
    context: async ({}, provide) => {
        const userDataDir = await mkdtemp(join(tmpdir(), "syspoiler-"));
        const context = await chromium.launchPersistentContext(userDataDir, {
            channel: "chromium",
            headless: false,
            args: [
                "--headless=new",
                `--disable-extensions-except=${extensionPath}`,
                `--load-extension=${extensionPath}`,
            ],
        });

        await provide(context);
        await context.close();
    },
    extensionId: async ({ context }, provide) => {
        const worker =
            context.serviceWorkers()[0] ??
            (await context.waitForEvent("serviceworker"));
        await provide(new URL(worker.url()).host);
    },
});

export { expect };
