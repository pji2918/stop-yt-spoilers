import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LogLevel } from "./types";

const state = vi.hoisted((): { level: LogLevel } => ({ level: "off" }));

vi.mock("./settings", () => ({
    useSettingsStore: { getState: () => ({ logLevel: state.level }) },
}));

/** 모듈 상태(정보 로그 키 목록)를 비우고 새 사본을 불러옵니다. */
async function loadLogger() {
    vi.resetModules();
    return import("./logger");
}

/** 로그 단계별로 출력되어야 하는 종류입니다. */
interface LevelCase {
    level: LogLevel;
    error: boolean;
    info: boolean;
    debug: boolean;
}

beforeEach(() => {
    state.level = "off";
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("로그 단계", () => {
    const cases: LevelCase[] = [
        { level: "off", error: false, info: false, debug: false },
        { level: "error", error: true, info: false, debug: false },
        { level: "info", error: true, info: true, debug: false },
        { level: "debug", error: true, info: true, debug: true },
    ];

    it.each(cases)(
        "단계가 $level이면 오류 출력 $error, 정보 출력 $info, 디버그 출력 $debug",
        async ({ level, error, info, debug }) => {
            state.level = level;
            const logger = await loadLogger();

            logger.logError("오류");
            logger.logInfoOnce("level-key", "정보");
            logger.logDebug("디버그");

            expect(console.error).toHaveBeenCalledTimes(error ? 1 : 0);
            expect(console.info).toHaveBeenCalledTimes(info ? 1 : 0);
            expect(console.log).toHaveBeenCalledTimes(debug ? 1 : 0);
        },
    );
});

describe("logInfoOnce", () => {
    it("같은 키의 정보 로그는 한 번만 출력한다", async () => {
        state.level = "info";
        const logger = await loadLogger();

        logger.logInfoOnce("same-key", "첫 번째");
        logger.logInfoOnce("same-key", "두 번째");

        expect(console.info).toHaveBeenCalledTimes(1);
    });

    it("단계가 off일 때 건너뛴 키는 단계를 올린 뒤 다시 출력한다", async () => {
        state.level = "off";
        const logger = await loadLogger();

        logger.logInfoOnce("late-key", "메시지");
        expect(console.info).not.toHaveBeenCalled();

        state.level = "info";
        logger.logInfoOnce("late-key", "메시지");
        expect(console.info).toHaveBeenCalledTimes(1);
    });
});
