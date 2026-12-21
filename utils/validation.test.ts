import { describe, expect, it } from "vitest";
import type { Keyword } from "./types";
import { validateChannelHandle, validateKeywordText } from "./validation";

function makeKeyword(text: string): Keyword {
    return { id: "1", text, target: "all", period: null, channels: [] };
}

describe("validateKeywordText", () => {
    it("공백만 입력하면 오류 메시지 없이 실패한다", () => {
        expect(validateKeywordText("   ", [])).toEqual({ ok: false });
        expect(validateKeywordText("", [])).toEqual({ ok: false });
    });

    it("앞뒤 공백을 제거한 값을 반환한다", () => {
        expect(validateKeywordText("  스포일러  ", [])).toEqual({
            ok: true,
            value: "스포일러",
        });
    });

    it("대소문자와 띄어쓰기를 무시하고 기존 키워드와 같으면 실패한다", () => {
        const keywords = [makeKeyword("Spoiler Alert")];

        expect(validateKeywordText("spoileralert", keywords)).toEqual({
            ok: false,
            error: "이미 추가한 키워드입니다.",
        });
        expect(validateKeywordText(" SPOILER ALERT ", keywords)).toEqual({
            ok: false,
            error: "이미 추가한 키워드입니다.",
        });
    });

    it("기존 키워드와 다르면 통과한다", () => {
        const keywords = [makeKeyword("spoiler")];

        expect(validateKeywordText("spoilers", keywords)).toEqual({
            ok: true,
            value: "spoilers",
        });
    });
});

describe("validateChannelHandle", () => {
    it("공백만 입력하면 오류 메시지 없이 실패한다", () => {
        expect(validateChannelHandle("   ", [])).toEqual({ ok: false });
    });

    it("앞뒤 공백을 제거한 값을 반환한다", () => {
        expect(validateChannelHandle("  @handle  ", [])).toEqual({
            ok: true,
            value: "@handle",
        });
    });

    it("@가 없으면 실패한다", () => {
        expect(validateChannelHandle("handle", [])).toEqual({
            ok: false,
            error: "@로 시작하는 핸들을 입력해 주세요.",
        });
    });

    it("@만 입력하면 실패한다", () => {
        expect(validateChannelHandle("@", [])).toEqual({
            ok: false,
            error: "@로 시작하는 핸들을 입력해 주세요.",
        });
        expect(validateChannelHandle("@   ", [])).toEqual({
            ok: false,
            error: "@로 시작하는 핸들을 입력해 주세요.",
        });
    });

    it("내부에 공백이 있으면 실패한다", () => {
        expect(validateChannelHandle("@my channel", [])).toEqual({
            ok: false,
            error: "@로 시작하는 핸들을 입력해 주세요.",
        });
    });

    it("기존 채널과 대소문자만 다른 핸들은 중복으로 실패한다", () => {
        expect(validateChannelHandle("@handle", ["@Handle"])).toEqual({
            ok: false,
            error: "이미 추가한 채널입니다.",
        });
        expect(validateChannelHandle("@HANDLE", ["@handle"])).toEqual({
            ok: false,
            error: "이미 추가한 채널입니다.",
        });
    });

    it("한글 핸들은 통과한다", () => {
        expect(validateChannelHandle("@한글핸들", [])).toEqual({
            ok: true,
            value: "@한글핸들",
        });
    });
});
