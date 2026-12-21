import { useSyncExternalStore } from "react";
import { useSettingsStore } from "./settings";

/** hydration 완료 시점에 리스너를 호출하고, 구독 해제 함수를 반환합니다. */
function subscribe(listener: () => void) {
    return useSettingsStore.persist.onFinishHydration(listener);
}

/** 설정 저장소의 hydration 완료 여부를 반환합니다. */
function getSnapshot() {
    return useSettingsStore.persist.hasHydrated();
}

/** 설정 저장소의 hydration이 끝났는지 구독합니다. 끝나기 전에는 `false`를 반환합니다. */
export function useSettingsHydrated(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot);
}
