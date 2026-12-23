import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    readApiKey,
    readDataApiStatus,
    saveApiKey,
    watchDataApi,
} from "./dataApiStorage";

type ChangeListener = (
    changes: Record<string, unknown>,
    areaName: string,
) => void;

/** browser.storage.local의 내용입니다. */
const local = new Map<string, unknown>();

/** browser.storage.onChanged에 등록된 리스너입니다. */
const listeners = new Set<ChangeListener>();

/** 저장소 변경을 알리는 것처럼 리스너를 호출합니다. */
function emit(changes: Record<string, unknown>, areaName: string): void {
    for (const listener of [...listeners]) {
        listener(changes, areaName);
    }
}

beforeEach(() => {
    vi.stubGlobal("browser", {
        storage: {
            local: {
                get: (key: string) =>
                    Promise.resolve({ [key]: local.get(key) }),
                set: (items: Record<string, unknown>) => {
                    for (const [key, value] of Object.entries(items)) {
                        local.set(key, value);
                    }
                    return Promise.resolve();
                },
                remove: (key: string) => {
                    local.delete(key);
                    return Promise.resolve();
                },
            },
            onChanged: {
                addListener: (listener: ChangeListener) => {
                    listeners.add(listener);
                },
                removeListener: (listener: ChangeListener) => {
                    listeners.delete(listener);
                },
            },
        },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    local.clear();
    listeners.clear();
});

describe("saveApiKey", () => {
    it("앞뒤 공백을 지우고 저장하며, 이전 중지 상태를 지운다", async () => {
        local.set("dataApiStatus", { error: "quota", retryAt: 1 });

        await saveApiKey("  abc  ");

        expect(local.get("dataApiKey")).toBe("abc");
        expect(local.has("dataApiStatus")).toBe(false);
    });
});

describe("readApiKey", () => {
    it("저장된 키가 없으면 빈 문자열을 반환한다", async () => {
        expect(await readApiKey()).toBe("");
    });

    it("저장된 값이 문자열이 아니면 빈 문자열을 반환한다", async () => {
        local.set("dataApiKey", 123);

        expect(await readApiKey()).toBe("");
    });
});

describe("readDataApiStatus", () => {
    it("저장된 중지 상태를 그대로 반환한다", async () => {
        local.set("dataApiStatus", { error: "quota", retryAt: 1000 });

        expect(await readDataApiStatus()).toEqual({
            error: "quota",
            retryAt: 1000,
        });
    });

    it.each<{ name: string; value: unknown }>([
        { name: "값이 null이면", value: null },
        { name: "값이 문자열이면", value: "quota" },
        {
            name: "오류 종류가 알 수 없으면",
            value: { error: "unknown", retryAt: null },
        },
        { name: "retryAt이 없으면", value: { error: "quota" } },
        {
            name: "retryAt이 숫자도 null도 아니면",
            value: { error: "quota", retryAt: "soon" },
        },
    ])("$name null을 반환한다", async ({ value }) => {
        local.set("dataApiStatus", value);

        expect(await readDataApiStatus()).toBeNull();
    });
});

describe("watchDataApi", () => {
    it("키나 중지 상태 항목이 바뀌면 각각 onChange를 호출한다", () => {
        const onChange = vi.fn();
        watchDataApi(onChange);

        emit({ dataApiKey: { newValue: "new" } }, "local");
        emit({ dataApiStatus: { newValue: undefined } }, "local");

        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it("다른 항목이거나 local이 아닌 영역이 바뀌면 무시한다", () => {
        const onChange = vi.fn();
        watchDataApi(onChange);

        emit({ settings: { newValue: "{}" } }, "local");
        emit({ dataApiKey: { newValue: "new" } }, "sync");

        expect(onChange).not.toHaveBeenCalled();
    });

    it("반환한 함수를 호출하면 두 항목의 리스너를 모두 해제한다", () => {
        const onChange = vi.fn();
        const stop = watchDataApi(onChange);
        expect(listeners.size).toBe(2);

        stop();

        expect(listeners.size).toBe(0);
        emit({ dataApiKey: { newValue: "new" } }, "local");
        emit({ dataApiStatus: { newValue: undefined } }, "local");
        expect(onChange).not.toHaveBeenCalled();
    });
});
