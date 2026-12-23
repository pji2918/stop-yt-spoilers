import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DataApiStatus } from "./dataApiStorage";

const storage: {
    apiKey: string;
    status: DataApiStatus | null;
    consent: boolean;
} = vi.hoisted(() => ({ apiKey: "", status: null, consent: true }));

vi.mock("./dataConsent", () => ({
    hasDataConsent: () => Promise.resolve(storage.consent),
}));

vi.mock("./dataApiStorage", () => ({
    readApiKey: () => Promise.resolve(storage.apiKey),
    readDataApiStatus: () => Promise.resolve(storage.status),
    saveDataApiStatus: (status: DataApiStatus) => {
        storage.status = status;
        return Promise.resolve();
    },
    clearDataApiStatus: () => {
        storage.status = null;
        return Promise.resolve();
    },
}));

const KEY = "test-key";
const ID = "video1";
const PUBLISH_DATE = "2026-12-20T10:00:00+09:00";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = Date.parse("2026-12-23T00:00:00Z");
const PROBE_VIDEO_ID = "jNQXAC9IVRw";

/** 응답 항목 하나의 내용입니다. 생략한 값은 기본값을 씁니다. */
interface VideoItem {
    id: string;
    description: string;
    publishedAt?: string;
    liveBroadcastContent?: string;
}

/** 오류 응답에 넣을 reason입니다. errors와 details 중 하나에 넣습니다. */
interface ErrorReasons {
    errors?: string[];
    details?: string[];
}

/** fetch 스텁이 응답을 만드는 함수입니다. 응답 본문은 한 번만 읽을 수 있으므로 함수로 만듭니다. */
type Answer = () => Response | Promise<Response>;

/**
 * 모듈 상태를 비우고 새 사본을 불러옵니다.
 * @returns dataApi 모듈입니다.
 */
function loadApi() {
    vi.resetModules();
    return import("./dataApi");
}

/**
 * fetch를 스텁으로 바꾸고 요청을 기록합니다. ky는 Request 객체를 넘깁니다.
 * @returns 받은 요청 목록입니다.
 */
function stubFetch(answer: Answer): Request[] {
    const requests: Request[] = [];
    vi.stubGlobal("fetch", (request: Request) => {
        requests.push(request);
        return Promise.resolve(answer());
    });
    return requests;
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

/** 항목을 담은 정상 응답입니다. */
function itemsResponse(items: VideoItem[]): Response {
    return jsonResponse({
        items: items.map(
            ({
                id,
                description,
                publishedAt = PUBLISH_DATE,
                liveBroadcastContent = "none",
            }) => ({
                id,
                snippet: { description, publishedAt, liveBroadcastContent },
            }),
        ),
    });
}

/** Data API 오류 응답입니다. reason을 errors나 details에 넣습니다. */
function errorResponse(status: number, reasons: ErrorReasons): Response {
    return jsonResponse(
        {
            error: {
                code: status,
                message: "오류",
                errors: (reasons.errors ?? []).map((reason) => ({ reason })),
                details: (reasons.details ?? []).map((reason) => ({
                    "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                    reason,
                })),
            },
        },
        status,
    );
}

/** 요청 목록에서 id 파라미터를 꺼냅니다. */
function idsOf(request: Request | undefined): string | null {
    return new URL(request?.url ?? "").searchParams.get("id");
}

beforeEach(() => {
    storage.apiKey = KEY;
    storage.status = null;
    storage.consent = true;
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("lookupVideos 요청", () => {
    it("videos 주소로 GET 요청을 보내고, 키는 헤더로만 보내며 인증 정보는 싣지 않는다", async () => {
        const api = await loadApi();
        const requests = stubFetch(() => itemsResponse([]));

        await api.lookupVideos(["a", "b"]);

        expect(requests).toHaveLength(1);
        const [request] = requests;
        expect(request?.method).toBe("GET");
        const url = new URL(request?.url ?? "");
        expect(url.origin + url.pathname).toBe(
            "https://www.googleapis.com/youtube/v3/videos",
        );
        expect(url.searchParams.get("part")).toBe("snippet");
        expect(url.searchParams.get("id")).toBe("a,b");
        expect(url.searchParams.has("fields")).toBe(true);
        expect(request?.headers.get("X-Goog-Api-Key")).toBe(KEY);
        expect(url.toString()).not.toContain(KEY);
        expect(request?.credentials).toBe("omit");
    });
});

describe("lookupVideos 응답 해석", () => {
    it("설명과 해시태그, 게시 시각을 읽고 채널은 null로 둔다", async () => {
        const api = await loadApi();
        stubFetch(() =>
            itemsResponse([{ id: ID, description: "스포 요약 #LCK" }]),
        );

        expect(await api.lookupVideos([ID])).toEqual({
            type: "videos",
            videos: {
                [ID]: {
                    description: "스포 요약 #LCK",
                    hashtags: ["#LCK"],
                    channel: null,
                    publishedAt: Date.parse(PUBLISH_DATE),
                },
            },
        });
    });

    it("요청한 영상이 응답에 없으면 그 영상은 null로 둔다", async () => {
        const api = await loadApi();
        stubFetch(() => itemsResponse([{ id: "a", description: "요약" }]));

        expect(await api.lookupVideos(["a", "b"])).toMatchObject({
            type: "videos",
            videos: { a: { description: "요약" }, b: null },
        });
    });

    it.each(["live", "upcoming"])(
        "liveBroadcastContent가 %s이면 게시 시각은 null이다",
        async (liveBroadcastContent) => {
            const api = await loadApi();
            stubFetch(() =>
                itemsResponse([
                    { id: ID, description: "", liveBroadcastContent },
                ]),
            );

            expect(await api.lookupVideos([ID])).toMatchObject({
                type: "videos",
                videos: { [ID]: { publishedAt: null } },
            });
        },
    );

    it("liveBroadcastContent가 none이면 게시 시각을 읽는다", async () => {
        const api = await loadApi();
        stubFetch(() =>
            itemsResponse([
                { id: ID, description: "", liveBroadcastContent: "none" },
            ]),
        );

        expect(await api.lookupVideos([ID])).toMatchObject({
            type: "videos",
            videos: { [ID]: { publishedAt: Date.parse(PUBLISH_DATE) } },
        });
    });

    it("items가 없는 응답이면 요청한 영상이 모두 null이다", async () => {
        const api = await loadApi();
        stubFetch(() => jsonResponse({}));

        expect(await api.lookupVideos(["a", "b"])).toEqual({
            type: "videos",
            videos: { a: null, b: null },
        });
    });
});

describe("lookupVideos 키와 중지 상태", () => {
    it("키가 없으면 요청 없이 오류 없는 중지 응답을 반환한다", async () => {
        const api = await loadApi();
        storage.apiKey = "";
        const requests = stubFetch(() => itemsResponse([]));

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: null,
            retryAt: null,
        });
        expect(requests).toHaveLength(0);
    });

    it("HTTP 400과 API_KEY_INVALID이면 잘못된 키로 멈추고, 다음 조회는 요청하지 않는다", async () => {
        const api = await loadApi();
        const requests = stubFetch(() =>
            errorResponse(400, { details: ["API_KEY_INVALID"] }),
        );

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "invalid-key",
            retryAt: null,
        });
        expect(storage.status).toEqual({ error: "invalid-key", retryAt: null });

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "invalid-key",
            retryAt: null,
        });
        expect(requests).toHaveLength(1);
    });

    it("할당량 초과 403이면 한도 초과로 멈추고 1시간 뒤에 다시 보낸다", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(START);
        const api = await loadApi();
        let reply: Answer = () =>
            errorResponse(403, { errors: ["quotaExceeded"] });
        const requests = stubFetch(() => reply());

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "quota",
            retryAt: START + HOUR,
        });

        vi.setSystemTime(START + HOUR - 1);
        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "quota",
            retryAt: START + HOUR,
        });
        expect(requests).toHaveLength(1);

        vi.setSystemTime(START + HOUR);
        reply = () => itemsResponse([{ id: ID, description: "" }]);
        expect(await api.lookupVideos([ID])).toMatchObject({ type: "videos" });
        expect(requests).toHaveLength(2);
        expect(storage.status).toBeNull();
    });

    it("다른 이유의 403이면 거부로 멈추고 1시간 뒤에 다시 보낸다", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(START);
        const api = await loadApi();
        stubFetch(() => errorResponse(403, { errors: ["forbidden"] }));

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "denied",
            retryAt: START + HOUR,
        });
    });

    it("키에 한글이 있으면 요청 없이 잘못된 키로 멈춘다", async () => {
        const api = await loadApi();
        storage.apiKey = "한글키";
        const requests = stubFetch(() => itemsResponse([]));

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "invalid-key",
            retryAt: null,
        });
        expect(requests).toHaveLength(0);
    });

    it("요청하는 사이 키가 바뀌었고 이전 키가 거부되면 새 키로 다시 묻고, 중지 상태를 저장하지 않는다", async () => {
        const api = await loadApi();
        storage.apiKey = "old-key";
        const requests: Request[] = [];
        vi.stubGlobal("fetch", (request: Request) => {
            requests.push(request);
            if (request.headers.get("X-Goog-Api-Key") === "old-key") {
                // 응답을 기다리는 동안 키가 바뀐 상황
                storage.apiKey = "new-key";
                return Promise.resolve(
                    errorResponse(400, { details: ["API_KEY_INVALID"] }),
                );
            }

            return Promise.resolve(
                itemsResponse([{ id: ID, description: "새 키" }]),
            );
        });

        expect(await api.lookupVideos([ID])).toMatchObject({
            type: "videos",
            videos: { [ID]: { description: "새 키" } },
        });
        expect(
            requests.map((request) => request.headers.get("X-Goog-Api-Key")),
        ).toEqual(["old-key", "new-key"]);
        expect(storage.status).toBeNull();
    });
});

describe("lookupVideos 데이터 전송 동의", () => {
    it("동의가 없으면 요청 없이 동의 없음으로 멈추고 상태를 저장한다", async () => {
        const api = await loadApi();
        storage.consent = false;
        const requests = stubFetch(() => itemsResponse([]));

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "no-consent",
            retryAt: null,
        });
        expect(storage.status).toEqual({ error: "no-consent", retryAt: null });
        expect(requests).toHaveLength(0);
    });

    it("동의가 없는 상태에서 다시 조회해도 상태를 다시 저장하지 않는다", async () => {
        const api = await loadApi();
        storage.consent = false;
        stubFetch(() => itemsResponse([]));

        await api.lookupVideos([ID]);
        const saved = storage.status;
        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "no-consent",
            retryAt: null,
        });
        expect(storage.status).toBe(saved);
    });

    it("동의를 다시 받았으면 저장된 동의 없음 상태를 무시하고 요청한 뒤 상태를 지운다", async () => {
        const api = await loadApi();
        storage.status = { error: "no-consent", retryAt: null };
        const requests = stubFetch(() =>
            itemsResponse([{ id: ID, description: "" }]),
        );

        expect(await api.lookupVideos([ID])).toMatchObject({ type: "videos" });
        expect(requests).toHaveLength(1);
        expect(storage.status).toBeNull();
    });
});

describe("lookupVideos 실패 처리", () => {
    it.each<{ name: string; answer: Answer }>([
        {
            name: "HTTP 500 응답이면",
            answer: () => new Response("{}", { status: 500 }),
        },
        {
            name: "HTTP 400이고 알 수 없는 reason이면",
            answer: () => errorResponse(400, { errors: ["badRequest"] }),
        },
        {
            name: "JSON 형식이 잘못되었으면",
            answer: () => new Response("{", { status: 200 }),
        },
        {
            name: "요청이 네트워크 오류로 거부되면",
            answer: () => Promise.reject(new TypeError("Failed to fetch")),
        },
    ])("$name failed 응답을 반환한다", async ({ answer }) => {
        const api = await loadApi();
        stubFetch(answer);

        expect(await api.lookupVideos([ID])).toMatchObject({ type: "failed" });
    });

    it("연속 5번 실패하면 다섯 번째 응답이 5분 동안 멈춘 네트워크 오류가 되고, 그 뒤에는 요청하지 않는다", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(START);
        const api = await loadApi();
        const requests = stubFetch(() => new Response("{}", { status: 500 }));

        for (let index = 0; index < 4; index++) {
            expect(await api.lookupVideos([ID])).toMatchObject({
                type: "failed",
            });
        }

        expect(await api.lookupVideos([ID])).toEqual({
            type: "stopped",
            error: "network",
            retryAt: START + 5 * MINUTE,
        });
        expect(storage.status).toEqual({
            error: "network",
            retryAt: START + 5 * MINUTE,
        });

        expect(await api.lookupVideos([ID])).toMatchObject({
            type: "stopped",
            error: "network",
        });
        expect(requests).toHaveLength(5);
    });

    it("실패 사이에 성공하면 연속 실패 횟수가 초기화되어 멈추지 않는다", async () => {
        const api = await loadApi();
        let reply: Answer = () => new Response("{}", { status: 500 });
        stubFetch(() => reply());

        for (let index = 0; index < 4; index++) {
            await api.lookupVideos([ID]);
        }
        reply = () => itemsResponse([{ id: ID, description: "" }]);
        await api.lookupVideos([ID]);
        reply = () => new Response("{}", { status: 500 });
        for (let index = 0; index < 4; index++) {
            expect(await api.lookupVideos([ID])).toMatchObject({
                type: "failed",
            });
        }
    });
});

describe("checkApiKey", () => {
    it("이전 중지 상태를 지우고 요청 한 번을 보내며, 거부되면 잘못된 키를 저장한다", async () => {
        const api = await loadApi();
        storage.status = { error: "quota", retryAt: Date.now() + HOUR };
        const requests = stubFetch(() =>
            errorResponse(400, { details: ["API_KEY_INVALID"] }),
        );

        await api.checkApiKey();

        expect(requests).toHaveLength(1);
        expect(idsOf(requests[0])).toBe(PROBE_VIDEO_ID);
        expect(storage.status).toEqual({ error: "invalid-key", retryAt: null });
    });
});
