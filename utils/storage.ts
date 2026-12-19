import type { StateStorage } from "zustand/middleware";

/** zustand persist에서 사용하는 저장소이며, browser.storage.local을 기반으로 합니다. */
export const extensionStorage: StateStorage = {
    async getItem(name) {
        const result = await browser.storage.local.get(name);
        const value = result[name];
        return typeof value === "string" ? value : null;
    },
    async setItem(name, value) {
        await browser.storage.local.set({ [name]: value });
    },
    async removeItem(name) {
        await browser.storage.local.remove(name);
    },
};

/**
 * 다른 확장 컨텍스트(팝업, 설정 페이지 등)에서 key 값이 바뀌면 onChange를 호출합니다.
 * @returns 호출하면 리스너를 해제하는 함수입니다.
 */
export function watchStorage(key: string, onChange: () => void): () => void {
    const listener = (changes: Record<string, unknown>, areaName: string) => {
        if (areaName === "local" && key in changes) {
            onChange();
        }
    };

    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
}
