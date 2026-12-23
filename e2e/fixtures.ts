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

/**
 * 일반 영상 카드 HTML을 만듭니다. 채널은 TestChannel이고 조회수와 업로드 시점은 고정값입니다.
 * description이 있으면 카드에 보이는 설명 요소를 함께 넣습니다.
 * @returns 카드 HTML 문자열입니다.
 */
export function videoCard({
    id,
    title,
    description,
}: {
    id: string;
    title: string;
    description?: string;
}): string {
    const snippet =
        description === undefined
            ? ""
            : `<div class="metadata-snippet-text">${description}</div>`;
    return `<ytd-video-renderer>
        <ytd-thumbnail><a id="thumbnail" href="/watch?v=${id}"><yt-image><img alt=""></yt-image></a></ytd-thumbnail>
        <a id="video-title" href="/watch?v=${id}">${title}</a>
        <a href="/@TestChannel">TestChannel</a>
        <div id="metadata-line">조회수 1만회 1일 전</div>
        ${snippet}
    </ytd-video-renderer>`;
}

/**
 * 플레이어 API(/youtubei/v1/player) 응답 하나를 정하는 설정입니다. 영상 ID별로 주어, 카드에 없는 설명과 게시 시점을 흉내 냅니다.
 */
export interface PlayerAnswer {
    /** 영상 설명입니다. 생략하면 빈 설명으로 응답합니다. */
    description?: string;
    /** 게시 시점 문자열입니다(예: "2026-12-20T10:00:00+09:00"). 생략하면 게시 시점 없이 응답합니다. */
    publishDate?: string;
    /** 지정하면 이 HTTP 상태 코드로 본문 "{}"을 응답합니다. */
    httpStatus?: number;
}

/**
 * 요청 본문에서 영상 ID를 꺼냅니다. 없으면 빈 문자열을 반환합니다.
 * @returns 영상 ID입니다.
 */
function videoIdOf(payload: unknown): string {
    if (
        typeof payload === "object" &&
        payload !== null &&
        "videoId" in payload &&
        typeof payload.videoId === "string"
    ) {
        return payload.videoId;
    }

    return "";
}

/**
 * 플레이어 API 요청에 보낼 응답 상태와 본문을 만듭니다. 설정이 없는 영상은 재생할 수 없는 영상으로 응답합니다.
 * @returns 응답 상태 코드와 본문입니다.
 */
function playerReply(
    videoId: string,
    answer: PlayerAnswer | undefined,
): { status: number; body: string } {
    if (answer === undefined) {
        return {
            status: 200,
            body: JSON.stringify({ playabilityStatus: { status: "ERROR" } }),
        };
    }

    if (answer.httpStatus !== undefined) {
        return { status: answer.httpStatus, body: "{}" };
    }

    return {
        status: 200,
        body: JSON.stringify({
            playabilityStatus: { status: "UNPLAYABLE" },
            videoDetails: {
                videoId,
                shortDescription: answer.description ?? "",
            },
            microformat: {
                playerMicroformatRenderer: {
                    publishDate: answer.publishDate,
                    ownerProfileUrl: "http://www.youtube.com/@TestChannel",
                },
            },
        }),
    };
}

/**
 * 유튜브 주소로 가는 요청에 주어진 카드를 담은 고정 HTML을 응답하도록 등록합니다. 실제 유튜브에는 접속하지 않습니다.
 * 플레이어 API 요청은 players에 적은 영상 ID별로 응답하며, 적지 않은 영상 ID는 재생할 수 없는 영상으로 응답합니다.
 */
export async function routeYoutube(
    context: BrowserContext,
    cards: string[],
    players: Record<string, PlayerAnswer> = {},
): Promise<void> {
    const body = `<!doctype html><html><body>${cards.join("")}</body></html>`;
    await context.route("https://www.youtube.com/**", async (route) => {
        const { pathname } = new URL(route.request().url());
        if (pathname !== "/youtubei/v1/player") {
            await route.fulfill({
                contentType: "text/html; charset=utf-8",
                body,
            });
            return;
        }

        const payload: unknown = route.request().postDataJSON();
        const videoId = videoIdOf(payload);
        const answer: PlayerAnswer | undefined = players[videoId];
        const reply = playerReply(videoId, answer);
        await route.fulfill({
            status: reply.status,
            contentType: "application/json",
            body: reply.body,
        });
    });
}

/**
 * 옵션 페이지 UI로 차단 키워드를 추가합니다. 목록에 행이 나타나면 옵션 페이지를 닫습니다.
 */
export async function addKeyword(
    context: BrowserContext,
    extensionId: string,
    text: string,
): Promise<void> {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page.getByRole("textbox", { name: "차단할 키워드" }).fill(text);
    await page.getByRole("button", { name: "추가", exact: true }).click();
    await expect(
        page.getByRole("button", { name: `${text} 삭제` }),
    ).toBeVisible();
    await page.close();
}

export { expect };
