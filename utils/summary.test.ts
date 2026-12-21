import { describe, expect, it } from "vitest";
import type { Keyword } from "./types";
import { summarizeKeyword } from "./summary";

function makeKeyword(overrides: Partial<Keyword> = {}): Keyword {
    return {
        id: "1",
        text: "spoiler",
        target: "all",
        period: null,
        channels: [],
        ...overrides,
    };
}

describe("summarizeKeyword", () => {
    it("전체 기간이고 예외 채널이 없으면 전체 기간만 표시한다", () => {
        expect(summarizeKeyword(makeKeyword())).toBe("전체 기간");
    });

    it("기간 단위별로 최근 기간을 표시한다", () => {
        expect(
            summarizeKeyword(
                makeKeyword({ period: { value: 7, unit: "day" } }),
            ),
        ).toBe("최근 7일");
        expect(
            summarizeKeyword(
                makeKeyword({ period: { value: 2, unit: "week" } }),
            ),
        ).toBe("최근 2주");
        expect(
            summarizeKeyword(
                makeKeyword({ period: { value: 3, unit: "month" } }),
            ),
        ).toBe("최근 3개월");
    });

    it("예외 채널이 있으면 개수를 덧붙인다", () => {
        expect(
            summarizeKeyword(
                makeKeyword({
                    period: { value: 7, unit: "day" },
                    channels: ["@a", "@b"],
                }),
            ),
        ).toBe("최근 7일 · 예외 채널 2개");
    });

    it("섬네일만 가리는 경우 맨 앞에 표시한다", () => {
        expect(summarizeKeyword(makeKeyword({ target: "thumbnail" }))).toBe(
            "섬네일만 · 전체 기간",
        );
    });

    it("섬네일만, 기간, 예외 채널이 모두 있으면 순서대로 이어 붙인다", () => {
        expect(
            summarizeKeyword(
                makeKeyword({
                    target: "thumbnail",
                    channels: ["@a"],
                }),
            ),
        ).toBe("섬네일만 · 전체 기간 · 예외 채널 1개");
    });
});
