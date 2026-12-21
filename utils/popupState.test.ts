import { describe, expect, it } from "vitest";
import { getPopupState } from "./popupState";

describe("getPopupState", () => {
    it("유튜브 페이지가 아니면 notYoutube를 반환한다", () => {
        expect(getPopupState(3, null)).toBe("notYoutube");
    });

    it("키워드가 없고 유튜브 페이지이면 noKeywords를 반환한다", () => {
        expect(getPopupState(0, 0)).toBe("noKeywords");
        expect(getPopupState(0, 5)).toBe("noKeywords");
    });

    it("키워드가 있고 유튜브 페이지이면 default를 반환한다", () => {
        expect(getPopupState(2, 0)).toBe("default");
        expect(getPopupState(2, 5)).toBe("default");
    });

    it("키워드가 없어도 유튜브 페이지가 아니면 notYoutube를 우선한다", () => {
        expect(getPopupState(0, null)).toBe("notYoutube");
    });
});
