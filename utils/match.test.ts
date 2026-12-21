import { describe, expect, it } from "vitest";
import {
    getHideTarget,
    matchesKeyword,
    normalizeText,
    parseAge,
    periodToMs,
    type VideoInfo,
} from "./match";
import type { Keyword } from "./types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function makeVideo(overrides: Partial<VideoInfo> = {}): VideoInfo {
    return {
        title: "일반 영상",
        hashtags: [],
        description: null,
        channel: "@channel",
        uploadText: "1시간 전",
        ...overrides,
    };
}

function makeKeyword(overrides: Partial<Keyword> = {}): Keyword {
    return {
        id: "k1",
        text: "스포",
        target: "all",
        period: null,
        channels: [],
        ...overrides,
    };
}

describe("normalizeText", () => {
    it("대소문자와 공백을 무시하도록 정규화한다", () => {
        expect(normalizeText("  Spoiler  ALERT ")).toBe("spoileralert");
        expect(normalizeText("스 포 일러")).toBe("스포일러");
    });

    it("NFC 정규화를 적용한다", () => {
        expect(normalizeText("e\u0301")).toBe("\u00e9");
    });
});

describe("parseAge", () => {
    it("한국어 상대 시간을 밀리초로 변환한다", () => {
        expect(parseAge("17시간 전")).toBe(17 * HOUR);
        expect(parseAge("스트리밍 시간: 8개월 전")).toBe(8 * 30 * DAY);
        expect(parseAge("조회수 38만회 · 19시간 전")).toBe(19 * HOUR);
    });

    it("영어 상대 시간을 밀리초로 변환한다", () => {
        expect(parseAge("10h ago")).toBe(10 * HOUR);
        expect(parseAge("56 min ago")).toBe(56 * MINUTE);
        expect(parseAge("2mo ago")).toBe(2 * 30 * DAY);
        expect(parseAge("Streamed 1d ago")).toBe(DAY);
        expect(parseAge("17 hours ago")).toBe(17 * HOUR);
    });

    it("상대 시간이 없으면 null을 반환한다", () => {
        expect(parseAge("예정일: 26. 12. 21. 20:00")).toBeNull();
        expect(parseAge("21명 대기 중")).toBeNull();
        expect(parseAge("")).toBeNull();
    });
});

describe("periodToMs", () => {
    it("기간 단위와 값을 밀리초로 변환한다", () => {
        expect(periodToMs({ value: 3, unit: "day" })).toBe(3 * DAY);
        expect(periodToMs({ value: 2, unit: "week" })).toBe(14 * DAY);
        expect(periodToMs({ value: 1, unit: "month" })).toBe(30 * DAY);
    });
});

/*
 * matchesKeyword 명세 (TDD)
 * 각 규칙별로 가림(true)과 가리지 않음(false)을 함께 정의한다.
 * 구현 전에는 실패하는 것이 정상이다.
 */
describe("matchesKeyword", () => {
    describe("제목 매칭", () => {
        it("제목에 키워드가 포함되면 가린다", () => {
            const video = makeVideo({ title: "스포 영상" });
            expect(matchesKeyword(video, makeKeyword({ text: "스포" }))).toBe(
                true,
            );
        });

        it("대소문자와 공백을 무시하고 제목에 키워드가 포함되면 가린다", () => {
            const video = makeVideo({ title: "SPOILER  Alert" });
            expect(
                matchesKeyword(video, makeKeyword({ text: "spoiler alert" })),
            ).toBe(true);
        });

        it("제목에 키워드가 포함되지 않으면 가리지 않는다", () => {
            const video = makeVideo({ title: "맛집 추천" });
            expect(matchesKeyword(video, makeKeyword({ text: "스포" }))).toBe(
                false,
            );
        });
    });

    describe("해시태그 매칭", () => {
        it("해시태그에 키워드가 포함되면 가린다", () => {
            const video = makeVideo({
                title: "일반 영상",
                hashtags: ["#spoiler"],
            });
            expect(
                matchesKeyword(video, makeKeyword({ text: "spoiler" })),
            ).toBe(true);
        });

        it("해시태그에 키워드가 포함되지 않으면 가리지 않는다", () => {
            const video = makeVideo({
                title: "일반 영상",
                hashtags: ["#food"],
            });
            expect(matchesKeyword(video, makeKeyword({ text: "스포" }))).toBe(
                false,
            );
        });

        it("대소문자와 공백을 무시하고 해시태그에 키워드가 포함되면 가린다", () => {
            const video = makeVideo({
                title: "맛집 추천",
                hashtags: ["#spoileralert"],
            });
            expect(
                matchesKeyword(video, makeKeyword({ text: "Spoiler Alert" })),
            ).toBe(true);
        });
    });

    describe("설명 매칭", () => {
        it("설명에만 키워드가 포함되어도 가린다", () => {
            const video = makeVideo({
                title: "일반 영상",
                description: "이 영상에는 스포 내용이 있습니다",
            });
            expect(matchesKeyword(video, makeKeyword({ text: "스포" }))).toBe(
                true,
            );
        });

        it("대소문자와 공백을 무시하고 설명에 키워드가 포함되면 가린다", () => {
            const video = makeVideo({
                title: "맛집 추천",
                description: "SPOILER  Alert 포함",
            });
            expect(
                matchesKeyword(video, makeKeyword({ text: "spoiler alert" })),
            ).toBe(true);
        });

        it("설명이 없으면 제목과 해시태그 기준으로 동작한다", () => {
            const titleMatch = makeVideo({
                title: "스포 영상",
                description: null,
            });
            const noMatch = makeVideo({
                title: "맛집 추천",
                hashtags: ["#food"],
                description: null,
            });
            expect(
                matchesKeyword(titleMatch, makeKeyword({ text: "스포" })),
            ).toBe(true);
            expect(matchesKeyword(noMatch, makeKeyword({ text: "스포" }))).toBe(
                false,
            );
        });

        it("설명에 키워드가 있어도 화이트리스트 채널이면 가리지 않는다", () => {
            const video = makeVideo({
                title: "맛집 추천",
                channel: "@foo",
                description: "스포 내용이 있습니다",
            });
            const keyword = makeKeyword({ text: "스포", channels: ["@foo"] });
            expect(matchesKeyword(video, keyword)).toBe(false);
        });

        it("설명에 키워드가 있어도 업로드 시점이 기간 밖이면 가리지 않는다", () => {
            const video = makeVideo({
                title: "맛집 추천",
                description: "스포 내용이 있습니다",
                uploadText: "10 days ago",
            });
            const keyword = makeKeyword({
                text: "스포",
                period: { value: 1, unit: "week" },
            });
            expect(matchesKeyword(video, keyword)).toBe(false);
        });
    });

    describe("화이트리스트 채널", () => {
        it("화이트리스트 채널에 속하면 가리지 않는다 (대소문자 무시)", () => {
            const video = makeVideo({ title: "스포 영상", channel: "@Foo" });
            const keyword = makeKeyword({ text: "스포", channels: ["@foo"] });
            expect(matchesKeyword(video, keyword)).toBe(false);
        });

        it("화이트리스트에 없는 채널이면 가린다", () => {
            const video = makeVideo({ title: "스포 영상", channel: "@other" });
            const keyword = makeKeyword({ text: "스포", channels: ["@foo"] });
            expect(matchesKeyword(video, keyword)).toBe(true);
        });

        it("화이트리스트가 비어 있으면 가린다", () => {
            const video = makeVideo({ title: "스포 영상", channel: "@foo" });
            const keyword = makeKeyword({ text: "스포", channels: [] });
            expect(matchesKeyword(video, keyword)).toBe(true);
        });

        it("채널을 알 수 없고 화이트리스트가 비어 있지 않으면 가린다", () => {
            const video = makeVideo({ title: "스포 영상", channel: null });
            const keyword = makeKeyword({ text: "스포", channels: ["@foo"] });
            expect(matchesKeyword(video, keyword)).toBe(true);
        });

        it("화이트리스트에 없는 채널이어도 제목에 키워드가 없으면 가리지 않는다", () => {
            const video = makeVideo({ title: "맛집 추천", channel: "@other" });
            const keyword = makeKeyword({ text: "스포", channels: ["@foo"] });
            expect(matchesKeyword(video, keyword)).toBe(false);
        });
    });

    describe("기간 설정", () => {
        const weekPeriod = { value: 1, unit: "week" } as const;

        it("기간 설정이 없으면 업로드 시점과 무관하게 가린다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "10 days ago",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: null }),
                ),
            ).toBe(true);
        });

        it("업로드 시점이 기간 안이면 가린다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "3일 전",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(true);
        });

        it("업로드 시점이 기간 밖이면 가리지 않는다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "10 days ago",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(false);
        });

        it("제목에 키워드가 없으면 업로드 시점이 기간 안이어도 가리지 않는다", () => {
            const video = makeVideo({
                title: "맛집 추천",
                uploadText: "3일 전",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(false);
        });

        it("업로드 시점이 기간 밖이면 화이트리스트에 없는 채널이어도 가리지 않는다", () => {
            const video = makeVideo({
                title: "스포 영상",
                channel: "@other",
                uploadText: "10일 전",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({
                        text: "스포",
                        channels: ["@foo"],
                        period: weekPeriod,
                    }),
                ),
            ).toBe(false);
        });

        it("업로드 시점을 해석할 수 없으면 가린다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "예정일: 26. 12. 21. 20:00",
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(true);
        });

        it("업로드 텍스트가 없으면 가린다", () => {
            const video = makeVideo({ title: "스포 영상", uploadText: null });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(true);
        });
    });
});

describe("getHideTarget", () => {
    it("all 대상이 thumbnail 대상보다 우선한다", () => {
        const video = makeVideo({ title: "스포 영상" });
        const keywords = [
            makeKeyword({ id: "a", text: "스포", target: "thumbnail" }),
            makeKeyword({ id: "b", text: "스포", target: "all" }),
        ];
        expect(getHideTarget(video, keywords)).toBe("all");
    });

    it("일치하는 키워드가 thumbnail 대상뿐이면 thumbnail을 반환한다", () => {
        const video = makeVideo({ title: "스포 영상" });
        const keywords = [makeKeyword({ text: "스포", target: "thumbnail" })];
        expect(getHideTarget(video, keywords)).toBe("thumbnail");
    });

    it("일치하는 키워드가 없으면 null을 반환한다", () => {
        const video = makeVideo({ title: "맛집 추천" });
        const keywords = [makeKeyword({ text: "스포", target: "all" })];
        expect(getHideTarget(video, keywords)).toBeNull();
    });
});
