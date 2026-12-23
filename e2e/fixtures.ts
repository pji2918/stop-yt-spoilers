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

/** Data API 응답 항목의 게시 시점입니다. 테스트마다 달라질 필요가 없습니다. */
const DATA_API_PUBLISH_DATE = "2026-12-20T10:00:00+09:00";

/** 잘못된 키에 돌려주는 Data API 오류 응답 본문입니다. 실제 응답과 같은 형식입니다. */
const API_KEY_INVALID_BODY = {
    error: {
        code: 400,
        message: "API key not valid. Please pass a valid API key.",
        errors: [{ reason: "badRequest" }],
        status: "INVALID_ARGUMENT",
        details: [
            {
                "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                reason: "API_KEY_INVALID",
            },
        ],
    },
};

/**
 * 키는 맞지만 거부된 경우의 Data API 오류 응답 본문입니다. reason은 errors에 넣습니다.
 * @returns 오류 응답 본문입니다.
 */
function refusalBody(reason: string) {
    return {
        error: {
            code: 403,
            message: "거부됨",
            errors: [{ reason }],
            status: "PERMISSION_DENIED",
        },
    };
}

/** 확장 프로그램 배경에서 보내는 요청이 CORS로 막히지 않도록 붙이는 헤더입니다. */
const CORS_HEADERS = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "X-Goog-Api-Key",
    "access-control-allow-methods": "GET, OPTIONS",
};

/** routeDataApi가 받은 GET 요청 하나입니다. */
export interface DataApiRequest {
    /** 요청의 id 파라미터에 든 영상 ID 목록입니다. */
    ids: string[];
    /** X-Goog-Api-Key 헤더의 값입니다. 헤더가 없으면 null입니다. */
    apiKey: string | null;
}

/** Data API 설정을 저장할 때 쓰는 값입니다. 생략한 항목은 바꾸지 않습니다. */
export interface DataApiSettings {
    /** 저장할 API 키입니다. 저장하면 이전 중지 상태도 지웁니다. */
    apiKey?: string;
    /** Data API 사용 여부입니다. */
    enabled?: boolean;
}

// 옵션 페이지의 chrome.storage를 쓰므로 WXT의 browser 타입을 같은 모양으로 씁니다.
declare const chrome: typeof browser;

/**
 * 키는 맞지만 거부하는 응답을 정하는 설정입니다. 지정하면 HTTP 403과 이 reason을 응답합니다.
 */
export interface DataApiRefusal {
    /** 오류 응답의 errors에 넣을 reason입니다. 예: "quotaExceeded", "forbidden" */
    reason: string;
}

/**
 * googleapis 주소로 가는 Data API 요청을 가로채 응답합니다. 실제 Google에는 접속하지 않습니다.
 * 키가 apiKey와 같으면 refusal이 있을 때 그 reason의 403 오류를, 없으면 descriptions에 있는 영상 ID마다 설명을 응답합니다.
 * 키가 다르면 실제와 같은 잘못된 키 오류(400)를 응답합니다.
 * 확장 프로그램의 배경 서비스 워커가 보내는 요청도 이 경로로 가로챕니다.
 * @returns 받은 GET 요청이 쌓이는 배열입니다. 테스트 중에도 요청이 생길 때마다 채워집니다.
 */
export async function routeDataApi(
    context: BrowserContext,
    descriptions: Record<string, string>,
    apiKey: string,
    refusal?: DataApiRefusal,
): Promise<DataApiRequest[]> {
    const requests: DataApiRequest[] = [];
    await context.route("https://www.googleapis.com/**", async (route) => {
        if (route.request().method() === "OPTIONS") {
            await route.fulfill({ status: 204, headers: CORS_HEADERS });
            return;
        }

        const ids =
            new URL(route.request().url()).searchParams.get("id")?.split(",") ??
            [];
        const requestKey = route.request().headers()["x-goog-api-key"] ?? null;
        requests.push({ ids, apiKey: requestKey });

        if (requestKey !== apiKey) {
            await route.fulfill({
                status: 400,
                contentType: "application/json",
                headers: CORS_HEADERS,
                body: JSON.stringify(API_KEY_INVALID_BODY),
            });
            return;
        }

        if (refusal !== undefined) {
            await route.fulfill({
                status: 403,
                contentType: "application/json",
                headers: CORS_HEADERS,
                body: JSON.stringify(refusalBody(refusal.reason)),
            });
            return;
        }

        const items = ids.flatMap((id) => {
            const description = descriptions[id];
            return description === undefined
                ? []
                : [
                      {
                          id,
                          snippet: {
                              description,
                              publishedAt: DATA_API_PUBLISH_DATE,
                              liveBroadcastContent: "none",
                          },
                      },
                  ];
        });
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: CORS_HEADERS,
            body: JSON.stringify({ items }),
        });
    });
    return requests;
}

/**
 * Data API 키나 사용 여부를 확장 저장소에 바로 씁니다. 콘텐츠 스크립트 테스트는 설정 화면을 거칠 필요가 없으므로 옵션 페이지에서 chrome.storage를 호출하고, 끝나면 옵션 페이지를 닫습니다.
 * 키를 저장하면 확장이 하는 것처럼 중지 상태도 지웁니다. 사용 여부는 settings의 state.dataApiEnabled만 바꾸고 나머지 값은 그대로 둡니다.
 */
export async function saveDataApi(
    context: BrowserContext,
    extensionId: string,
    { apiKey, enabled }: DataApiSettings,
): Promise<void> {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page.evaluate(
        async (value) => {
            if (value.apiKey !== undefined) {
                await chrome.storage.local.set({ dataApiKey: value.apiKey });
                await chrome.storage.local.remove("dataApiStatus");
            }

            if (value.enabled !== undefined) {
                const result = await chrome.storage.local.get("settings");
                const raw: unknown = result.settings;
                // 저장된 settings는 zustand persist 형식의 JSON 문자열임
                const parsed: unknown =
                    typeof raw === "string" ? JSON.parse(raw) : undefined;
                const stored: object =
                    typeof parsed === "object" && parsed !== null ? parsed : {};
                const state = "state" in stored ? stored.state : undefined;
                const version =
                    "version" in stored ? stored.version : undefined;
                await chrome.storage.local.set({
                    settings: JSON.stringify({
                        state: {
                            ...(typeof state === "object" && state !== null
                                ? state
                                : {}),
                            dataApiEnabled: value.enabled,
                        },
                        version: typeof version === "number" ? version : 1,
                    }),
                });
            }
        },
        { apiKey, enabled },
    );
    await page.close();
}

export { expect };
