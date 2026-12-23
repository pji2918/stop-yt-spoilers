import { afterEach, describe, expect, it, vi } from "vitest";
import type { VideoDetails } from "./match";
import { isLookupVideosMessage } from "./messages";
import type { DataApiReply } from "./messages";

const { logError, logDebug } = vi.hoisted(() => ({
    logError: vi.fn<(message: string, ...details: unknown[]) => void>(),
    logDebug: vi.fn<(message: string, ...details: unknown[]) => void>(),
}));

vi.mock("./logger", () => ({
    logError,
    logDebug,
}));

const settings = vi.hoisted(() => ({
    enabled: true,
    dataApiEnabled: true,
}));

vi.mock("./settings", () => ({
    useSettingsStore: { getState: () => settings },
}));

const sendMessage = vi.fn<(message: unknown) => Promise<unknown>>();
vi.stubGlobal("browser", { runtime: { sendMessage } });

const ID = "video1";
const MINUTE = 60_000;
const START = Date.parse("2026-12-23T00:00:00Z");
const BATCH_DELAY_MS = 100;
const DETAILS: VideoDetails = {
    description: "스포 요약 #LCK",
    hashtags: ["#LCK"],
    channel: null,
    publishedAt: START,
};

/**
 * 모듈 상태를 비우고 새 사본을 불러옵니다.
 * @returns dataApiClient 모듈입니다.
 */
function loadClient() {
    vi.resetModules();
    return import("./dataApiClient");
}

/**
 * 요청 메시지에 든 영상 ID마다 정보를 넣은 응답을 만듭니다. 요청이 아니면 실패 응답을 만듭니다.
 * @returns background 응답입니다.
 */
function answerVideos(message: unknown): DataApiReply {
    if (!isLookupVideosMessage(message)) {
        return { type: "failed", message: "요청 형식이 아닙니다." };
    }

    return {
        type: "videos",
        videos: Object.fromEntries(
            message.videoIds.map((videoId) => [videoId, DETAILS]),
        ),
    };
}

/** 지금까지 보낸 메시지마다 영상 ID 목록을 꺼냅니다. */
function sentIds(): string[][] {
    return sendMessage.mock.calls.map(([message]) =>
        isLookupVideosMessage(message) ? message.videoIds : [],
    );
}

/** 대기열을 보내는 시간(100ms)이 지나도록 시간을 흘립니다. */
async function passBatchDelay(): Promise<void> {
    await vi.advanceTimersByTimeAsync(BATCH_DELAY_MS);
}

afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    sendMessage.mockReset();
    Object.assign(settings, { enabled: true, dataApiEnabled: true });
});

describe("fetchDataApiDetails 묶음 요청", () => {
    it("100ms 안에 요청한 영상 ID는 한 메시지로 보낸다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );

        const pending = [api.fetchDataApiDetails("a")];
        await vi.advanceTimersByTimeAsync(50);
        pending.push(api.fetchDataApiDetails("b"));
        await vi.advanceTimersByTimeAsync(49);
        pending.push(api.fetchDataApiDetails("c"));
        await passBatchDelay();
        await Promise.all(pending);

        expect(sentIds()).toEqual([["a", "b", "c"]]);
    });

    it("영상 51개를 요청하면 50개와 1개인 메시지 두 개로 나눠 보낸다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );

        const ids = Array.from({ length: 51 }, (_, index) => `v${index}`);
        const pending = ids.map((id) => api.fetchDataApiDetails(id));
        await passBatchDelay();
        await Promise.all(pending);

        expect(sentIds().map((group) => group.length)).toEqual([50, 1]);
    });

    it("같은 영상 ID를 두 번 요청해도 한 번만 보낸다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );

        const pending = [
            api.fetchDataApiDetails(ID),
            api.fetchDataApiDetails(ID),
        ];
        await passBatchDelay();
        await Promise.all(pending);

        expect(sentIds()).toEqual([[ID]]);
    });
});

describe("fetchDataApiDetails 결과 캐시", () => {
    it("videos 응답이면 결과를 반환하고 캐시해서 다시 보내지 않는다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );

        expect(api.readDataApiDetails(ID)).toBeUndefined();

        const pending = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await pending).toEqual(DETAILS);
        expect(api.readDataApiDetails(ID)).toEqual(DETAILS);

        expect(await api.fetchDataApiDetails(ID)).toEqual(DETAILS);
        expect(sendMessage).toHaveBeenCalledTimes(1);
    });

    it.each<{ name: string; answer: () => Promise<unknown> }>([
        {
            name: "실패 응답이면",
            answer: () => Promise.resolve({ type: "failed", message: "boom" }),
        },
        {
            name: "응답 형식이 맞지 않으면",
            answer: () => Promise.resolve({ type: "videos" }),
        },
        {
            name: "메시지를 보내지 못하면",
            answer: () => Promise.reject(new Error("context invalidated")),
        },
    ])(
        "$name null로 끝내고 캐시해서 다시 묻지 않으며 오류를 기록한다",
        async ({ answer }) => {
            vi.useFakeTimers();
            const api = await loadClient();
            sendMessage.mockImplementation(answer);

            const pending = api.fetchDataApiDetails(ID);
            await passBatchDelay();
            expect(await pending).toBeNull();
            expect(api.readDataApiDetails(ID)).toBeNull();

            expect(await api.fetchDataApiDetails(ID)).toBeNull();
            expect(sendMessage).toHaveBeenCalledTimes(1);
            expect(logError).toHaveBeenCalled();
        },
    );

    it("stopped 응답에 retryAt이 null이면 결과를 캐시하지 않고, 다른 영상도 멈춘 동안 null이다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockResolvedValue({
            type: "stopped",
            error: "invalid-key",
            retryAt: null,
        });

        const pending = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await pending).toBeNull();
        expect(api.readDataApiDetails(ID)).toBeNull();
        expect(api.readDataApiDetails("other")).toBeNull();
        expect(logError).toHaveBeenCalled();
    });

    it("멈춘 뒤 resumeDataApi를 호출하면 다시 미정이 되고 새로 조회하면 메시지를 보낸다", async () => {
        vi.useFakeTimers();
        const api = await loadClient();
        sendMessage.mockResolvedValueOnce({
            type: "stopped",
            error: "invalid-key",
            retryAt: null,
        });

        const first = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await first).toBeNull();

        api.resumeDataApi();
        expect(api.readDataApiDetails(ID)).toBeUndefined();

        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );
        const second = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await second).toEqual(DETAILS);
        expect(sendMessage).toHaveBeenCalledTimes(2);
    });

    it("retryAt 시각이 지나면 다시 조회할 수 있다", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(START);
        const api = await loadClient();
        const retryAt = START + 5 * MINUTE;
        sendMessage.mockResolvedValueOnce({
            type: "stopped",
            error: "network",
            retryAt,
        });

        const first = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await first).toBeNull();

        await vi.advanceTimersByTimeAsync(5 * MINUTE - BATCH_DELAY_MS - 1);
        expect(api.readDataApiDetails("other")).toBeNull();

        await vi.advanceTimersByTimeAsync(1);
        expect(api.readDataApiDetails("other")).toBeUndefined();

        sendMessage.mockImplementation((message) =>
            Promise.resolve(answerVideos(message)),
        );
        const second = api.fetchDataApiDetails(ID);
        await passBatchDelay();
        expect(await second).toEqual(DETAILS);
    });

    it.each([
        { name: "전역 설정을 끄면", change: { enabled: false } },
        { name: "Data API 설정을 끄면", change: { dataApiEnabled: false } },
    ])(
        "$name 100ms 사이에 꺼지면 보내지 않고 null이며 캐시하지 않는다",
        async ({ change }) => {
            vi.useFakeTimers();
            const api = await loadClient();
            sendMessage.mockImplementation((message) =>
                Promise.resolve(answerVideos(message)),
            );

            const pending = api.fetchDataApiDetails(ID);
            Object.assign(settings, change);
            await passBatchDelay();

            expect(await pending).toBeNull();
            expect(sendMessage).not.toHaveBeenCalled();
            expect(api.readDataApiDetails(ID)).toBeUndefined();
        },
    );
});
