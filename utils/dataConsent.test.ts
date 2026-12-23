import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasDataConsent, requestDataConsent } from "./dataConsent";

const request = vi.fn<(permissions: unknown) => Promise<boolean>>();
const contains = vi.fn<(permissions: unknown) => Promise<boolean>>();

/** Firefox에서 넘기는 권한 항목입니다. */
const CONSENT_ARGUMENT = {
    permissions: [],
    data_collection: ["websiteContent"],
};

beforeEach(() => {
    vi.stubGlobal("browser", { permissions: { request, contains } });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("Firefox가 아닌 브라우저", () => {
    beforeEach(() => {
        vi.stubEnv("FIREFOX", "");
    });

    it("동의 요청은 동의한 것으로 보고 API를 부르지 않는다", async () => {
        expect(await requestDataConsent()).toBe(true);
        expect(request).not.toHaveBeenCalled();
    });

    it("동의 확인은 동의한 것으로 보고 API를 부르지 않는다", async () => {
        expect(await hasDataConsent()).toBe(true);
        expect(contains).not.toHaveBeenCalled();
    });
});

describe("Firefox", () => {
    beforeEach(() => {
        vi.stubEnv("FIREFOX", "true");
    });

    it("동의 요청에 websiteContent 항목을 넘기고 사용자의 답을 반환한다", async () => {
        request.mockResolvedValue(true);
        expect(await requestDataConsent()).toBe(true);
        expect(request).toHaveBeenCalledWith(CONSENT_ARGUMENT);

        request.mockResolvedValue(false);
        expect(await requestDataConsent()).toBe(false);
    });

    it("동의 확인에 websiteContent 항목을 넘기고 API의 답을 반환한다", async () => {
        contains.mockResolvedValue(true);
        expect(await hasDataConsent()).toBe(true);
        expect(contains).toHaveBeenCalledWith(CONSENT_ARGUMENT);

        contains.mockResolvedValue(false);
        expect(await hasDataConsent()).toBe(false);
    });
});
