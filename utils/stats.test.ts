import { describe, expect, it } from "vitest";
import { mergeVideoIds } from "./stats";

describe("mergeVideoIds", () => {
    it("기존 목록에 없는 새 ID를 뒤에 추가한다", () => {
        expect(mergeVideoIds(["a", "b"], ["c"])).toEqual(["a", "b", "c"]);
    });

    it("기존 목록에 있는 ID는 중복으로 제외한다", () => {
        expect(mergeVideoIds(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
    });

    it("incoming 안의 중복 ID는 한 번만 추가한다", () => {
        expect(mergeVideoIds(["a"], ["b", "b", "c", "c"])).toEqual([
            "a",
            "b",
            "c",
        ]);
    });

    it("입력이 비어 있으면 빈 목록을 반환한다", () => {
        expect(mergeVideoIds([], [])).toEqual([]);
        expect(mergeVideoIds(["a"], [])).toEqual(["a"]);
        expect(mergeVideoIds([], ["a"])).toEqual(["a"]);
    });

    it("추가할 ID가 없으면 기존 배열을 같은 참조로 반환한다", () => {
        const existing = ["a", "b"];
        expect(mergeVideoIds(existing, ["a"])).toBe(existing);
        expect(mergeVideoIds(existing, [])).toBe(existing);
    });

    it("기존 순서를 유지하고 새 ID를 incoming 순서대로 붙인다", () => {
        expect(mergeVideoIds(["c", "a"], ["z", "b"])).toEqual([
            "c",
            "a",
            "z",
            "b",
        ]);
    });
});
