import { describe, expect, it } from "vitest";
import {
    applyDetails,
    findHashtags,
    getHideTarget,
    matchesKeyword,
    needsDetails,
    normalizeText,
    parseAge,
    periodToMs,
    type VideoDetails,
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
        publishedAgeMs: null,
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

        it.each([
            { keyword: "T1", description: "BOOST 13:04" },
            { keyword: "T1", description: "part 1" },
            { keyword: "T1", description: "T10 공개" },
            { keyword: "EPL", description: "replay 보기" },
            { keyword: "F1", description: "F108 키보드" },
        ])(
            "키워드 $keyword가 단어의 일부인 설명 '$description'에는 가리지 않는다",
            ({ keyword, description }) => {
                const video = makeVideo({ title: "일반 영상", description });
                expect(
                    matchesKeyword(video, makeKeyword({ text: keyword })),
                ).toBe(false);
            },
        );

        it.each([
            { keyword: "T1", description: "T1이 우승" },
            { keyword: "T1", description: "GEN vs T1" },
            { keyword: "LCK", description: "LCK2026 결승" },
            {
                keyword: "리그오브레전드",
                description: "리그 오브 레전드 하이라이트",
            },
            { keyword: "나는 솔로", description: "나는솔로 25기" },
        ])(
            "키워드 $keyword가 독립된 단어로 설명 '$description'에 있으면 가린다",
            ({ keyword, description }) => {
                const video = makeVideo({ title: "일반 영상", description });
                expect(
                    matchesKeyword(video, makeKeyword({ text: keyword })),
                ).toBe(true);
            },
        );

        it("링크 안에만 키워드가 있으면 가리지 않는다", () => {
            const video = makeVideo({
                title: "일반 영상",
                description: "https://example.com/t1/video",
            });
            expect(matchesKeyword(video, makeKeyword({ text: "T1" }))).toBe(
                false,
            );
        });

        it("정규식 특수문자가 있는 키워드를 글자 그대로 비교한다", () => {
            const video = makeVideo({
                title: "일반 영상",
                description: "C++ 강의",
            });
            const keyword = makeKeyword({ text: "C++" });
            expect(() => matchesKeyword(video, keyword)).not.toThrow();
            expect(matchesKeyword(video, keyword)).toBe(true);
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

        it("카드에 업로드 시점이 없으면 게시 시점으로 기간을 판정해 기간 밖이면 가리지 않는다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "조회수 1만회",
                publishedAgeMs: 10 * DAY,
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(false);
        });

        it("카드에 업로드 시점이 없으면 게시 시점으로 기간을 판정해 기간 안이면 가린다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "조회수 1만회",
                publishedAgeMs: 3 * DAY,
            });
            expect(
                matchesKeyword(
                    video,
                    makeKeyword({ text: "스포", period: weekPeriod }),
                ),
            ).toBe(true);
        });

        it("카드의 업로드 시점이 게시 시점보다 우선한다", () => {
            const video = makeVideo({
                title: "스포 영상",
                uploadText: "3일 전",
                publishedAgeMs: 10 * DAY,
            });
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

describe("findHashtags", () => {
    it("텍스트에서 해시태그를 모두 찾는다", () => {
        expect(findHashtags("오늘 경기 #LCK #T1 하이라이트")).toEqual([
            "#LCK",
            "#T1",
        ]);
    });

    it("http(s) 링크 안의 해시는 해시태그로 보지 않는다", () => {
        expect(findHashtags("https://example.com/page#part1 #LCK")).toEqual([
            "#LCK",
        ]);
    });

    it("해시태그가 없으면 빈 배열을 반환한다", () => {
        expect(findHashtags("해시태그가 없는 설명")).toEqual([]);
    });
});

describe("applyDetails", () => {
    const NOW = Date.parse("2026-12-23T00:00:00Z");

    it("카드에 없는 설명, 채널, 업로드 경과 시간을 상세 정보로 채운다", () => {
        const info = makeVideo({
            description: null,
            channel: null,
            uploadText: null,
        });
        const details: VideoDetails = {
            description: "스포 요약",
            hashtags: ["#LCK"],
            channel: "@foo",
            publishedAt: NOW - 3 * DAY,
        };
        expect(applyDetails(info, details, NOW)).toEqual({
            title: "일반 영상",
            hashtags: ["#LCK"],
            description: "스포 요약",
            channel: "@foo",
            uploadText: null,
            publishedAgeMs: 3 * DAY,
        });
    });

    it("카드에 채널이 있으면 카드의 채널을 유지한다", () => {
        const info = makeVideo({
            channel: "@card",
            description: null,
            uploadText: null,
        });
        const details: VideoDetails = {
            description: "스포 요약",
            hashtags: [],
            channel: "@foo",
            publishedAt: NOW,
        };
        expect(applyDetails(info, details, NOW).channel).toBe("@card");
    });

    it("카드 설명과 상세 설명을 함께 가져서 두 텍스트 모두에서 키워드를 찾는다", () => {
        const info = makeVideo({ description: "T1 하이라이트" });
        const details: VideoDetails = {
            description: "LCK 결승 요약",
            hashtags: [],
            channel: null,
            publishedAt: null,
        };
        const result = applyDetails(info, details, NOW);
        expect(matchesKeyword(result, makeKeyword({ text: "T1" }))).toBe(true);
        expect(matchesKeyword(result, makeKeyword({ text: "LCK" }))).toBe(true);
    });

    it("게시 시점이 없으면 업로드 경과 시간도 null이다", () => {
        const info = makeVideo({ uploadText: null });
        const details: VideoDetails = {
            description: "스포 요약",
            hashtags: [],
            channel: null,
            publishedAt: null,
        };
        expect(applyDetails(info, details, NOW).publishedAgeMs).toBeNull();
    });

    it("원본 영상 정보를 바꾸지 않는다", () => {
        const info = makeVideo({
            description: null,
            channel: null,
            uploadText: null,
        });
        const before = structuredClone(info);
        const details: VideoDetails = {
            description: "스포 요약",
            hashtags: ["#LCK"],
            channel: "@foo",
            publishedAt: NOW - DAY,
        };
        applyDetails(info, details, NOW);
        expect(info).toEqual(before);
    });
});

/** needsDetails 표의 한 행입니다. */
interface NeedsCase {
    name: string;
    video: VideoInfo;
    keywords: Keyword[];
    expected: boolean;
}

describe("needsDetails", () => {
    /*
     * needsDetails 명세 (TDD)
     * 상세 정보(설명, 해시태그, 채널, 게시 시각)를 더 읽으면 판정이 바뀔 수 있는지 정의한다.
     */
    const W = { value: 1, unit: "week" } as const;
    const FOO = ["@foo"];
    const m = (overrides: Partial<VideoInfo> = {}): VideoInfo =>
        makeVideo({ title: "스포 결승", ...overrides });
    const kw = (text: string, overrides: Partial<Keyword> = {}): Keyword =>
        makeKeyword({ text, ...overrides });
    const check = ({ video, keywords, expected }: NeedsCase): void => {
        expect(needsDetails(video, keywords)).toBe(expected);
    };

    describe("키워드가 없으면", () => {
        it.each<NeedsCase>([
            {
                name: "등록한 키워드가 없으면 가릴 일이 없으므로 조회하지 않는다",
                video: m(),
                keywords: [],
                expected: false,
            },
        ])("$name", check);
    });

    describe("카드에 키워드가 없으면", () => {
        it.each<NeedsCase>([
            {
                name: "설명에 키워드가 있을 수 있으므로 조회한다",
                video: makeVideo(),
                keywords: [kw("스포")],
                expected: true,
            },
            {
                name: "썸네일만 가리는 키워드도 설명에 있을 수 있으므로 조회한다",
                video: makeVideo(),
                keywords: [kw("스포", { target: "thumbnail" })],
                expected: true,
            },
            {
                name: "화이트리스트 채널의 영상은 설명에 키워드가 있어도 안 가리므로 조회하지 않는다",
                video: makeVideo({ channel: "@foo" }),
                keywords: [kw("스포", { channels: FOO })],
                expected: false,
            },
            {
                name: "화이트리스트에 없는 채널의 영상은 설명에 키워드가 있으면 가리므로 조회한다",
                video: makeVideo({ channel: "@channel" }),
                keywords: [kw("스포", { channels: FOO })],
                expected: true,
            },
            {
                name: "채널을 모르면 화이트리스트로 제외할 수 없고 설명에 키워드가 있을 수 있으므로 조회한다",
                video: makeVideo({ channel: null }),
                keywords: [kw("스포", { channels: FOO })],
                expected: true,
            },
            {
                name: "10일 전 영상은 7일 기간 밖이라 설명에 키워드가 있어도 안 가리므로 조회하지 않는다",
                video: makeVideo({ uploadText: "10일 전" }),
                keywords: [kw("스포", { period: W })],
                expected: false,
            },
            {
                name: "3일 전 영상은 7일 기간 안이라 설명에 키워드가 있으면 가리므로 조회한다",
                video: makeVideo({ uploadText: "3일 전" }),
                keywords: [kw("스포", { period: W })],
                expected: true,
            },
            {
                name: "카드에 업로드 시점이 없으면 기간 안일 수 있고 설명에 키워드가 있을 수 있으므로 조회한다",
                video: makeVideo({ uploadText: "조회수 1만회" }),
                keywords: [kw("스포", { period: W })],
                expected: true,
            },
            {
                name: "한 키워드가 기간 밖이어도 기간이 없는 다른 키워드가 설명에 있을 수 있으므로 조회한다",
                video: makeVideo({ uploadText: "10일 전" }),
                keywords: [kw("스포", { period: W }), kw("T1")],
                expected: true,
            },
        ])("$name", check);
    });

    describe("확정된 전체 대상이 있으면", () => {
        it.each<NeedsCase>([
            {
                name: "화이트리스트와 기간이 없는 키워드가 제목에 있으면 채널과 업로드 시점을 몰라도 전체 가림이 확정되므로 조회하지 않는다",
                video: m({ channel: null, uploadText: null }),
                keywords: [kw("스포")],
                expected: false,
            },
            {
                name: "전체 가림이 확정되면 썸네일만 가리는 다른 키워드가 더 나와도 그대로이므로 조회하지 않는다",
                video: m(),
                keywords: [kw("스포"), kw("T1", { target: "thumbnail" })],
                expected: false,
            },
            {
                name: "카드에 보이는 설명에 키워드가 있어도 전체 가림이 확정되므로 조회하지 않는다",
                video: makeVideo({ description: "스포 요약" }),
                keywords: [kw("스포")],
                expected: false,
            },
        ])("$name", check);
    });

    describe("화이트리스트 채널 판정", () => {
        it.each<NeedsCase>([
            {
                name: "제목에 키워드가 있고 채널이 화이트리스트에 없으면 전체 가림이 확정되므로 조회하지 않는다",
                video: m({ channel: "@channel" }),
                keywords: [kw("스포", { channels: FOO })],
                expected: false,
            },
            {
                name: "제목에 키워드가 있어도 채널을 모르면 화이트리스트 채널이라 풀릴 수 있으므로 조회한다",
                video: m({ channel: null }),
                keywords: [kw("스포", { channels: FOO })],
                expected: true,
            },
            {
                name: "제목에 키워드가 있어도 화이트리스트 채널이면 안 가리는 것으로 확정되므로 조회하지 않는다",
                video: m({ channel: "@foo" }),
                keywords: [kw("스포", { channels: FOO })],
                expected: false,
            },
        ])("$name", check);
    });

    describe("기간 판정", () => {
        it.each<NeedsCase>([
            {
                name: "제목에 키워드가 있고 3일 전 영상이면 7일 기간 안이라 전체 가림이 확정되므로 조회하지 않는다",
                video: m({ uploadText: "3일 전" }),
                keywords: [kw("스포", { period: W })],
                expected: false,
            },
            {
                name: "제목에 키워드가 있어도 10일 전 영상이면 7일 기간 밖이라 안 가리는 것으로 확정되므로 조회하지 않는다",
                video: m({ uploadText: "10일 전" }),
                keywords: [kw("스포", { period: W })],
                expected: false,
            },
            {
                name: "제목에 키워드가 있어도 카드에 메타데이터 텍스트가 없으면 기간 밖이라 풀릴 수 있으므로 조회한다",
                video: m({ uploadText: null }),
                keywords: [kw("스포", { period: W })],
                expected: true,
            },
            {
                name: "제목에 키워드가 있어도 카드에 조회수만 있고 업로드 시점이 없으면 기간 밖이라 풀릴 수 있으므로 조회한다",
                video: m({ uploadText: "조회수 1만회" }),
                keywords: [kw("스포", { period: W })],
                expected: true,
            },
        ])("$name", check);
    });

    describe("화이트리스트와 기간이 한 키워드에 함께 있으면", () => {
        it.each<NeedsCase>([
            {
                name: "10일 전 영상은 7일 기간 밖이라 채널을 몰라도 안 가리므로 조회하지 않는다",
                video: m({ channel: null, uploadText: "10일 전" }),
                keywords: [kw("스포", { channels: FOO, period: W })],
                expected: false,
            },
            {
                name: "화이트리스트 채널이면 업로드 시점을 몰라도 안 가리므로 조회하지 않는다",
                video: m({ channel: "@foo", uploadText: null }),
                keywords: [kw("스포", { channels: FOO, period: W })],
                expected: false,
            },
            {
                name: "화이트리스트에 없는 채널이어도 업로드 시점을 모르면 기간 밖이라 풀릴 수 있으므로 조회한다",
                video: m({ channel: "@channel", uploadText: null }),
                keywords: [kw("스포", { channels: FOO, period: W })],
                expected: true,
            },
        ])("$name", check);
    });

    describe("확정된 키워드와 불확실한 키워드가 함께 있으면", () => {
        it.each<NeedsCase>([
            {
                name: "채널을 몰라 풀릴 수 있는 키워드가 있어도 다른 키워드로 전체 가림이 확정되므로 조회하지 않는다",
                video: m({ channel: null }),
                keywords: [kw("스포", { channels: FOO }), kw("결승")],
                expected: false,
            },
            {
                name: "채널을 알게 되면 전체 가림이 풀려 썸네일 가림만 남을 수 있으므로 조회한다",
                video: m({ channel: null }),
                keywords: [
                    kw("스포", { channels: FOO }),
                    kw("결승", { target: "thumbnail" }),
                ],
                expected: true,
            },
        ])("$name", check);
    });

    describe("썸네일 대상 판정", () => {
        it.each<NeedsCase>([
            {
                name: "썸네일 가림이 확정되고 전체 가림 키워드가 없으므로 조회하지 않는다",
                video: m(),
                keywords: [kw("스포", { target: "thumbnail" })],
                expected: false,
            },
            {
                name: "썸네일 가림이 확정되면 썸네일만 가리는 다른 키워드가 더 나와도 그대로이므로 조회하지 않는다",
                video: m(),
                keywords: [
                    kw("스포", { target: "thumbnail" }),
                    kw("T1", { target: "thumbnail" }),
                ],
                expected: false,
            },
            {
                name: "썸네일 가림이 확정되어도 설명에서 전체 가림 키워드가 나올 수 있으므로 조회한다",
                video: m(),
                keywords: [kw("스포", { target: "thumbnail" }), kw("T1")],
                expected: true,
            },
            {
                name: "썸네일 가림이 확정되고 전체 가림 키워드는 화이트리스트 채널이라 제외되므로 조회하지 않는다",
                video: m({ channel: "@foo" }),
                keywords: [
                    kw("스포", { target: "thumbnail" }),
                    kw("T1", { channels: FOO }),
                ],
                expected: false,
            },
            {
                name: "썸네일 가림이 확정되고 전체 가림 키워드는 10일 전 영상이 7일 기간 밖이라 제외되므로 조회하지 않는다",
                video: m({ uploadText: "10일 전" }),
                keywords: [
                    kw("스포", { target: "thumbnail" }),
                    kw("T1", { period: W }),
                ],
                expected: false,
            },
            {
                name: "썸네일 키워드가 제목에 있어도 채널을 모르면 화이트리스트 채널이라 풀릴 수 있으므로 조회한다",
                video: m({ channel: null }),
                keywords: [kw("스포", { target: "thumbnail", channels: FOO })],
                expected: true,
            },
            {
                name: "채널을 몰라 풀릴 수 있는 썸네일 키워드가 있어도 다른 키워드로 썸네일 가림이 확정되므로 조회하지 않는다",
                video: m({ channel: null }),
                keywords: [
                    kw("스포", { target: "thumbnail", channels: FOO }),
                    kw("결승", { target: "thumbnail" }),
                ],
                expected: false,
            },
        ])("$name", check);
    });
});
