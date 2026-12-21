import { normalizeText } from "./match";
import type { Keyword } from "./types";

/** 입력값 검증 결과입니다. 성공하면 정리된 값을, 실패하면 표시할 오류 메시지(있는 경우)를 담습니다. */
export type ValidationResult =
    { ok: true; value: string } | { ok: false; error?: string };

/**
 * 새 키워드 입력값을 검증합니다. 앞뒤 공백을 제거하고, 기존 키워드와 같은 키워드인지 확인합니다.
 * 대소문자와 띄어쓰기는 무시하고 비교합니다.
 * @returns 검증에 통과하면 공백을 제거한 값을 담은 `{ ok: true }`를, 아니면 `{ ok: false }`를 반환합니다.
 */
export function validateKeywordText(
    text: string,
    keywords: Keyword[],
): ValidationResult {
    const trimmed = text.trim();
    if (trimmed === "") {
        return { ok: false };
    }

    const normalized = normalizeText(trimmed);
    if (
        keywords.some((keyword) => normalizeText(keyword.text) === normalized)
    ) {
        return { ok: false, error: "이미 추가한 키워드입니다." };
    }

    return { ok: true, value: trimmed };
}

/**
 * 새 채널 핸들 입력값을 검증합니다. 앞뒤 공백을 제거하고, "@"로 시작하는 형식인지 확인한 뒤 기존 채널과 중복되는지 확인합니다.
 * 중복 검사는 대소문자를 무시합니다. 길이와 실제 존재 여부는 검사하지 않습니다.
 * @returns 검증에 통과하면 공백을 제거한 값을 담은 `{ ok: true }`를, 아니면 `{ ok: false }`를 반환합니다.
 */
export function validateChannelHandle(
    handle: string,
    channels: string[],
): ValidationResult {
    const trimmed = handle.trim();
    if (trimmed === "") {
        return { ok: false };
    }

    if (!/^@\S+$/.test(trimmed)) {
        return { ok: false, error: "@로 시작하는 핸들을 입력해 주세요." };
    }

    const lower = trimmed.toLowerCase();
    if (channels.some((channel) => channel.toLowerCase() === lower)) {
        return { ok: false, error: "이미 추가한 채널입니다." };
    }

    return { ok: true, value: trimmed };
}
