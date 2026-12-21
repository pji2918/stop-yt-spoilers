import ky, { isKyError } from "ky";

/** YouTube oEmbed 엔드포인트입니다. */
const OEMBED_ENDPOINT = "https://www.youtube.com/oembed";

/** 영상 ID별 조회 결과입니다. 진행 중인 조회도 같은 Promise를 공유합니다. */
const handleCache = new Map<string, Promise<string | null>>();

/**
 * 영상의 채널 핸들을 oEmbed로 조회합니다. 영상 ID별로 메모리에 캐시합니다.
 * @returns "@handle" 형식의 채널 핸들입니다. 조회에 실패하거나 형식이 맞지 않으면 null을 반환합니다.
 */
export function fetchChannelHandle(videoId: string): Promise<string | null> {
    const cached = handleCache.get(videoId);
    if (cached !== undefined) {
        return cached;
    }

    const pending = requestChannelHandle(videoId);
    handleCache.set(videoId, pending);
    return pending;
}

/**
 * oEmbed 응답의 author_url에서 @핸들을 꺼냅니다.
 * @returns "@handle" 형식의 핸들입니다. 형식이 맞지 않으면 null을 반환합니다.
 */
function parseAuthorHandle(data: unknown): string | null {
    if (typeof data !== "object" || data === null || !("author_url" in data)) {
        return null;
    }

    if (typeof data.author_url !== "string") {
        return null;
    }

    const handle = /\/(@[^/?#]+)/.exec(data.author_url)?.[1];
    return handle === undefined ? null : decodeURIComponent(handle);
}

/** oEmbed를 실제로 요청합니다. 네트워크, HTTP, 응답 형식 오류는 null로 처리합니다. */
async function requestChannelHandle(videoId: string): Promise<string | null> {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

    try {
        const data: unknown = await ky
            .get(OEMBED_ENDPOINT, {
                searchParams: { url: watchUrl, format: "json" },
            })
            .json();
        return parseAuthorHandle(data);
    } catch (error) {
        if (
            isKyError(error) ||
            error instanceof SyntaxError ||
            error instanceof URIError
        ) {
            return null;
        }

        throw error;
    }
}
