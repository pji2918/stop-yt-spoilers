import { useEffect, useState } from "react";
import type { TabCountMessage } from "./messages";

/**
 * 활성 탭의 content에 차단 영상 개수를 물어봅니다. 탭이 없거나, 응답이 없거나, 숫자가 아니면 null을 반환합니다.
 * @returns 현재 탭의 차단 영상 개수입니다. 유튜브 페이지가 아니면 null입니다.
 */
async function readActiveTabCount(): Promise<number | null> {
    try {
        const tabs = await browser.tabs.query({
            active: true,
            currentWindow: true,
        });
        const tabId = tabs[0]?.id;
        if (tabId === undefined) {
            return null;
        }

        const response: unknown = await browser.tabs.sendMessage(tabId, {
            type: "stats/tab-count",
        } satisfies TabCountMessage);
        return typeof response === "number" ? response : null;
    } catch {
        // content script가 없는 페이지는 응답이 없으므로 유튜브 페이지가 아닌 것으로 봅니다.
        return null;
    }
}

/**
 * 팝업을 열 때 현재 탭의 차단 영상 개수를 한 번 조회합니다.
 * @returns undefined는 조회 중, null은 유튜브 페이지가 아님, 숫자는 현재 탭의 개수입니다.
 */
export function useTabCount(): number | null | undefined {
    const [tabCount, setTabCount] = useState<number | null | undefined>(
        undefined,
    );

    useEffect(() => {
        let cancelled = false;

        async function load() {
            const count = await readActiveTabCount();
            if (!cancelled) {
                setTabCount(count);
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, []);

    return tabCount;
}
