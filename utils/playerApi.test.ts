import { afterEach, describe, expect, it, vi } from "vitest";

const { logError, logDebug, logInfoOnce, isLogEnabled } = vi.hoisted(() => ({
    logError: vi.fn<(message: string, ...details: unknown[]) => void>(),
    logDebug: vi.fn<(message: string, ...details: unknown[]) => void>(),
    logInfoOnce: vi.fn<(key: string, message: string) => void>(),
    isLogEnabled: vi.fn<(level: "error" | "info" | "debug") => boolean>(
        () => false,
    ),
}));

vi.mock("./logger", () => ({
    logError,
    logDebug,
    logInfoOnce,
    isLogEnabled,
}));

const settings = vi.hoisted(() => ({
    enabled: true,
    unofficialApiEnabled: true,
}));

vi.mock("./settings", () => ({
    useSettingsStore: { getState: () => settings },
}));

const ID = "video1";
const MINUTE = 60_000;
const START = Date.parse("2026-12-23T00:00:00Z");
const PUBLISH_DATE = "2026-12-20T10:00:00+09:00";
const PROFILE_URL = "http://www.youtube.com/@%EC%81%98";
const BAD_IDS = ["bad1", "bad2", "bad3", "bad4", "bad5"];

type Answer = (videoId: string) => Response | Promise<Response>;

/** fetch 스텁이 받은 요청 기록입니다. */
interface PlayerCalls {
    /** 요청마다 보낸 영상 ID입니다. */
    ids: string[];
    /** 받은 Request 객체입니다. */
    requests: Request[];
}

/**
 * 플레이어 응답 본문을 만듭니다. 설명은 "스포 요약 #LCK"입니다.
 * @returns 응답 본문 객체입니다.
 */
function playerBody(
    videoId: string,
    renderer: Record<string, unknown>,
): unknown {
    return {
        playabilityStatus: { status: "OK" },
        videoDetails: { videoId, shortDescription: "스포 요약 #LCK" },
        microformat: { playerMicroformatRenderer: renderer },
    };
}

/** 기본 microformat을 담은 정상 응답 본문입니다. */
function okBody(videoId: string): unknown {
    return playerBody(videoId, {
        publishDate: PUBLISH_DATE,
        ownerProfileUrl: PROFILE_URL,
    });
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function serverError(): Response {
    return new Response("{}", { status: 500 });
}

/**
 * 요청 본문에서 영상 ID를 꺼냅니다.
 * @returns 영상 ID입니다. 본문에 없으면 오류를 던집니다.
 */
function videoIdOf(body: unknown): string {
    if (
        typeof body === "object" &&
        body !== null &&
        "videoId" in body &&
        typeof body.videoId === "string"
    ) {
        return body.videoId;
    }

    throw new Error("요청 본문에 videoId가 없습니다");
}

/**
 * fetch를 스텁으로 바꾸고 요청을 기록합니다. 본문은 스텁 안에서 읽습니다(ky가 나중에 취소함).
 * @returns 요청 기록입니다.
 */
function stubPlayer(answer: Answer): PlayerCalls {
    const calls: PlayerCalls = { ids: [], requests: [] };
    vi.stubGlobal("fetch", async (request: Request) => {
        calls.requests.push(request);
        const body: unknown = await request.json();
        const videoId = videoIdOf(body);
        calls.ids.push(videoId);
        return answer(videoId);
    });
    return calls;
}

/** 모듈 상태를 비우고 새 사본을 불러옵니다. */
async function loadApi() {
    vi.resetModules();
    return import("./playerApi");
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.clearAllMocks();
    Object.assign(settings, { enabled: true, unofficialApiEnabled: true });
});

describe("fetchVideoDetails", () => {
    it("정상 응답에서 설명, 해시태그, URL 디코딩한 채널, 게시 시각을 읽는다", async () => {
        const api = await loadApi();
        stubPlayer(() => jsonResponse(okBody(ID)));

        expect(await api.fetchVideoDetails(ID)).toEqual({
            description: "스포 요약 #LCK",
            hashtags: ["#LCK"],
            channel: "@쁘",
            publishedAt: Date.parse(PUBLISH_DATE),
        });
    });

    it("POST 요청을 플레이어 주소로 보내고 인증 정보와 필드 마스크 헤더를 지정한다", async () => {
        const api = await loadApi();
        const calls = stubPlayer(() => jsonResponse(okBody(ID)));

        await api.fetchVideoDetails(ID);

        const [request] = calls.requests;
        expect(request?.method).toBe("POST");
        expect(request?.url).toBe(
            "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
        );
        expect(request?.headers.has("X-Goog-FieldMask")).toBe(true);
        expect(request?.credentials).toBe("omit");
    });

    it("설명 필드와 마이크로포맷이 없으면 빈 설명과 null 채널, null 게시 시각을 반환한다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse({
                playabilityStatus: { status: "OK" },
                videoDetails: { videoId: ID },
            }),
        );

        expect(await api.fetchVideoDetails(ID)).toEqual({
            description: "",
            hashtags: [],
            channel: null,
            publishedAt: null,
        });
    });

    it("채널 주소가 /channel/UC 형식이면 채널을 null로 둔다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse(
                playerBody(ID, {
                    publishDate: PUBLISH_DATE,
                    ownerProfileUrl: "http://www.youtube.com/channel/UCabc123",
                }),
            ),
        );

        const details = await api.fetchVideoDetails(ID);
        expect(details?.channel).toBeNull();
    });

    it("퍼센트 인코딩이 잘못된 채널 주소면 채널은 null이고 설명은 유지한다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse(
                playerBody(ID, {
                    publishDate: PUBLISH_DATE,
                    ownerProfileUrl: "http://www.youtube.com/@%E0%A4%A",
                }),
            ),
        );

        expect(await api.fetchVideoDetails(ID)).toMatchObject({
            description: "스포 요약 #LCK",
            channel: null,
        });
    });

    it("게시 시점 문자열을 해석할 수 없으면 게시 시각은 null이다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse(
                playerBody(ID, {
                    publishDate: "어제쯤",
                    ownerProfileUrl: PROFILE_URL,
                }),
            ),
        );

        const details = await api.fetchVideoDetails(ID);
        expect(details?.publishedAt).toBeNull();
    });

    it("라이브 방송 종료 시각이 없으면 게시 시각은 null이다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse(
                playerBody(ID, {
                    publishDate: PUBLISH_DATE,
                    ownerProfileUrl: PROFILE_URL,
                    liveBroadcastDetails: {
                        startTimestamp: "2026-12-20T09:00:00+09:00",
                    },
                }),
            ),
        );

        const details = await api.fetchVideoDetails(ID);
        expect(details?.publishedAt).toBeNull();
    });

    it("라이브 방송 종료 시각이 있으면 게시 시각을 읽는다", async () => {
        const api = await loadApi();
        stubPlayer(() =>
            jsonResponse(
                playerBody(ID, {
                    publishDate: PUBLISH_DATE,
                    ownerProfileUrl: PROFILE_URL,
                    liveBroadcastDetails: {
                        startTimestamp: "2026-12-20T09:00:00+09:00",
                        endTimestamp: "2026-12-20T12:00:00+09:00",
                    },
                }),
            ),
        );

        const details = await api.fetchVideoDetails(ID);
        expect(details?.publishedAt).toBe(Date.parse(PUBLISH_DATE));
    });

    it("재생할 수 없는 영상은 null을 반환하고 캐시하며 오류를 기록하지 않는다", async () => {
        const api = await loadApi();
        const calls = stubPlayer(() =>
            jsonResponse({ playabilityStatus: { status: "ERROR" } }),
        );

        expect(await api.fetchVideoDetails(ID)).toBeNull();
        expect(await api.fetchVideoDetails(ID)).toBeNull();
        expect(calls.ids).toEqual([ID]);
        expect(logError).not.toHaveBeenCalled();
    });

    it.each([
        {
            name: "HTTP 500 응답이면",
            answer: (): Response => serverError(),
        },
        {
            name: "JSON 형식이 잘못되었으면",
            answer: (): Response => new Response("{", { status: 200 }),
        },
        {
            name: "다른 영상 ID가 오면",
            answer: (): Response =>
                jsonResponse(
                    playerBody("other", {
                        publishDate: PUBLISH_DATE,
                        ownerProfileUrl: PROFILE_URL,
                    }),
                ),
        },
        {
            name: "videoDetails 없이 status가 LOGIN_REQUIRED이면",
            answer: (): Response =>
                jsonResponse({
                    playabilityStatus: { status: "LOGIN_REQUIRED" },
                }),
        },
        {
            name: "요청이 네트워크 오류로 거부되면",
            answer: (): Promise<Response> =>
                Promise.reject(new TypeError("Error in input stream")),
        },
    ])("$name null을 반환하고 오류를 기록한다", async ({ answer }) => {
        const api = await loadApi();
        stubPlayer(answer);

        expect(await api.fetchVideoDetails(ID)).toBeNull();
        expect(logError).toHaveBeenCalled();
    });

    it("같은 영상 ID를 동시에 요청해도 한 번만 보내고, 끝난 뒤에도 다시 보내지 않는다", async () => {
        const api = await loadApi();
        const calls = stubPlayer(() => jsonResponse(okBody(ID)));

        await Promise.all([
            api.fetchVideoDetails(ID),
            api.fetchVideoDetails(ID),
        ]);
        expect(calls.ids).toEqual([ID]);

        await api.fetchVideoDetails(ID);
        expect(calls.ids).toEqual([ID]);
    });

    it("요청은 한 번에 12개까지만 보내고, 하나가 끝나야 다음 요청을 보낸다", async () => {
        const api = await loadApi();
        const held = new Map<string, (response: Response) => void>();
        const ids = Array.from({ length: 20 }, (_, index) => `id${index}`);
        let holding = true;
        const calls = stubPlayer((videoId) => {
            if (!holding) {
                return jsonResponse(okBody(videoId));
            }

            return new Promise<Response>((resolve) => {
                held.set(videoId, resolve);
            });
        });

        const pending = ids.map((id) => api.fetchVideoDetails(id));
        await vi.waitFor(() => {
            expect(calls.ids).toHaveLength(12);
        });
        await sleep(50);
        expect(calls.ids).toHaveLength(12);

        held.get("id0")?.(jsonResponse(okBody("id0")));
        await vi.waitFor(() => {
            expect(calls.ids).toHaveLength(13);
        });

        // 이제부터 시작되는 요청은 바로 응답
        holding = false;
        for (const [id, release] of held) {
            release(jsonResponse(okBody(id)));
        }
        await Promise.all(pending);
        expect(calls.ids).toHaveLength(20);
    });

    it.each([
        { name: "확장을 끄면", change: { enabled: false } },
        {
            name: "비공식 API 설정을 끄면",
            change: { unofficialApiEnabled: false },
        },
    ])(
        "$name 자리를 기다리던 요청은 보내지 않고, 다시 켜면 조회한다",
        async ({ change }) => {
            const api = await loadApi();
            const held = new Map<string, (response: Response) => void>();
            const ids = Array.from({ length: 13 }, (_, index) => `id${index}`);
            let holding = true;
            const calls = stubPlayer((videoId) => {
                if (!holding) {
                    return jsonResponse(okBody(videoId));
                }

                return new Promise<Response>((resolve) => {
                    held.set(videoId, resolve);
                });
            });

            const pending = ids.map((id) => api.fetchVideoDetails(id));
            await vi.waitFor(() => {
                expect(held.size).toBe(12);
            });

            Object.assign(settings, change);
            for (const [id, release] of held) {
                release(jsonResponse(okBody(id)));
            }
            const results = await Promise.all(pending);
            expect(results.at(-1)).toBeNull();
            expect(calls.ids).not.toContain("id12");
            // 실패로 캐시하지 않아야 다시 켰을 때 조회함
            expect(api.readVideoDetails("id12")).toBeUndefined();

            holding = false;
            Object.assign(settings, {
                enabled: true,
                unofficialApiEnabled: true,
            });
            expect(await api.fetchVideoDetails("id12")).not.toBeNull();
        },
    );

    it("연속 5번 실패하면 이후 요청을 5분 동안 멈추고 건너뛴 영상은 캐시하지 않는다", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(START);
        const api = await loadApi();
        const calls = stubPlayer((videoId) =>
            videoId.startsWith("bad")
                ? serverError()
                : jsonResponse(okBody(videoId)),
        );

        for (const id of BAD_IDS) {
            expect(await api.fetchVideoDetails(id)).toBeNull();
        }

        expect(await api.fetchVideoDetails("after")).toBeNull();
        expect(calls.ids).toEqual(BAD_IDS);
        expect(api.readVideoDetails("after")).toBeNull();

        vi.setSystemTime(START + 5 * MINUTE);
        expect(await api.fetchVideoDetails("after")).not.toBeNull();
        expect(calls.ids).toEqual([...BAD_IDS, "after"]);
    });

    it("다섯 번째 실패에서 멈춘다는 오류를 한 번 더 기록한다", async () => {
        const api = await loadApi();
        stubPlayer(() => serverError());

        for (const id of BAD_IDS) {
            await api.fetchVideoDetails(id);
        }

        expect(logError).toHaveBeenCalledTimes(6);
        expect(logError.mock.lastCall?.[0]).toContain("멈춥니다");
    });

    it.each<{ name: string; between: Answer }>([
        {
            name: "정상 응답이 사이에 있으면",
            between: (videoId) => jsonResponse(okBody(videoId)),
        },
        {
            name: "재생할 수 없는 영상이 사이에 있으면",
            between: (): Response =>
                jsonResponse({ playabilityStatus: { status: "ERROR" } }),
        },
    ])(
        "$name 실패 횟수가 초기화되어 요청을 멈추지 않는다",
        async ({ between }) => {
            const api = await loadApi();
            const calls = stubPlayer((videoId) =>
                videoId.startsWith("bad") ? serverError() : between(videoId),
            );

            for (const id of ["bad1", "bad2", "bad3", "bad4"]) {
                await api.fetchVideoDetails(id);
            }
            await api.fetchVideoDetails("good");
            for (const id of ["bad5", "bad6", "bad7", "bad8"]) {
                await api.fetchVideoDetails(id);
            }

            await api.fetchVideoDetails("next");
            expect(calls.ids).toContain("next");
        },
    );

    it("멈춘 상태에서도 진행 중이던 영상은 확인 중으로 보고 자신의 응답으로 끝난다", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(START);
        const api = await loadApi();
        let releaseSlow: (response: Response) => void = () => undefined;
        const slow = new Promise<Response>((resolve) => {
            releaseSlow = resolve;
        });
        const calls = stubPlayer((videoId) =>
            videoId === "slow" ? slow : serverError(),
        );

        const slowPending = api.fetchVideoDetails("slow");
        await vi.waitFor(() => {
            expect(calls.ids).toContain("slow");
        });

        for (const id of BAD_IDS) {
            await api.fetchVideoDetails(id);
        }
        expect(api.readVideoDetails("slow")).toBeUndefined();

        releaseSlow(jsonResponse(okBody("slow")));
        const details = await slowPending;
        expect(details).toMatchObject({ description: "스포 요약 #LCK" });
        expect(api.readVideoDetails("slow")).toEqual(details);
    });
});

describe("readVideoDetails", () => {
    it("요청한 적이 없는 영상은 undefined를 반환한다", async () => {
        const api = await loadApi();
        expect(api.readVideoDetails(ID)).toBeUndefined();
    });

    it("진행 중인 영상은 끝나기 전까지 undefined를 반환하고, 끝나면 결과를 반환한다", async () => {
        const api = await loadApi();
        let release: (response: Response) => void = () => undefined;
        const held = new Promise<Response>((resolve) => {
            release = resolve;
        });
        const calls = stubPlayer(() => held);

        expect(api.readVideoDetails(ID)).toBeUndefined();

        const pending = api.fetchVideoDetails(ID);
        await vi.waitFor(() => {
            expect(calls.ids).toEqual([ID]);
        });
        expect(api.readVideoDetails(ID)).toBeUndefined();

        release(jsonResponse(okBody(ID)));
        const details = await pending;
        expect(details).not.toBeNull();
        expect(api.readVideoDetails(ID)).toEqual(details);
    });
});
