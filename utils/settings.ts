import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { extensionStorage, watchStorage } from "./storage";
import type { Keyword, LogLevel } from "./types";

interface SettingsState {
    /** 전역 on/off 여부입니다. 기기별로 따로 저장합니다. */
    enabled: boolean;
    revealOnHover: boolean;
    keywords: Keyword[];
    /** 비공식 API로 카드에 없는 설명, 게시 시각, 채널을 조회할지 여부입니다. */
    unofficialApiEnabled: boolean;
    /** Data API로 설명과 게시 시각을 조회할지 여부입니다. 비공식 API로 얻지 못했을 때만 씁니다. */
    dataApiEnabled: boolean;
    /** 유튜브 탭의 콘솔에 남기는 로그 단계입니다. */
    logLevel: LogLevel;
}

interface SettingsActions {
    addKeyword: (text: string) => void;
    updateKeyword: (id: string, changes: Partial<Omit<Keyword, "id">>) => void;
    removeKeyword: (id: string) => void;
    setEnabled: (enabled: boolean) => void;
    setRevealOnHover: (revealOnHover: boolean) => void;
    setUnofficialApiEnabled: (unofficialApiEnabled: boolean) => void;
    setDataApiEnabled: (dataApiEnabled: boolean) => void;
    setLogLevel: (logLevel: LogLevel) => void;
}

/**
 * 저장소가 비동기이므로 읽기/쓰기 전에 hydration 완료를 기다려야 합니다.
 * `useSettingsStore.persist.hasHydrated()` 또는 `useSettingsStore.persist.onFinishHydration()`을 사용합니다.
 */
export const useSettingsStore = create<SettingsState & SettingsActions>()(
    persist(
        (set) => ({
            enabled: true,
            revealOnHover: false,
            keywords: [],
            unofficialApiEnabled: true,
            dataApiEnabled: false,
            logLevel: "off",
            addKeyword: (text) =>
                set((state) => ({
                    keywords: [
                        ...state.keywords,
                        {
                            id: crypto.randomUUID(),
                            text,
                            target: "all",
                            period: null,
                            channels: [],
                        },
                    ],
                })),
            updateKeyword: (id, changes) =>
                set((state) => ({
                    keywords: state.keywords.map((keyword) =>
                        keyword.id === id
                            ? { ...keyword, ...changes }
                            : keyword,
                    ),
                })),
            removeKeyword: (id) =>
                set((state) => ({
                    keywords: state.keywords.filter(
                        (keyword) => keyword.id !== id,
                    ),
                })),
            setEnabled: (enabled) => set({ enabled }),
            setRevealOnHover: (revealOnHover) => set({ revealOnHover }),
            setUnofficialApiEnabled: (unofficialApiEnabled) =>
                set({ unofficialApiEnabled }),
            setDataApiEnabled: (dataApiEnabled) => set({ dataApiEnabled }),
            setLogLevel: (logLevel) => set({ logLevel }),
        }),
        {
            name: "settings",
            storage: createJSONStorage(() => extensionStorage),
            version: 1,
            partialize: (state) => ({
                enabled: state.enabled,
                revealOnHover: state.revealOnHover,
                keywords: state.keywords,
                unofficialApiEnabled: state.unofficialApiEnabled,
                dataApiEnabled: state.dataApiEnabled,
                logLevel: state.logLevel,
            }),
        },
    ),
);

// 다른 확장 컨텍스트에서 저장된 설정이 바뀌면 다시 불러오기
watchStorage("settings", () => {
    void useSettingsStore.persist.rehydrate();
});
