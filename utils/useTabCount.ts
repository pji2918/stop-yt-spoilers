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

/** 팝업이 열려 있는 동안 현재 탭의 개수를 다시 조회하는 간격(ms)입니다. */
const POLL_INTERVAL_MS = 1000;

/**
 * 팝업이 열려 있는 동안 현재 탭의 차단 영상 개수를 조회합니다.
 * 마운트 시 즉시 조회하고, 조회가 끝난 뒤 POLL_INTERVAL_MS 후 다시 조회합니다. 언마운트되면 조회를 멈춥니다.
 * @returns undefined는 첫 조회 중, null은 유튜브 페이지가 아님, 숫자는 현재 탭의 개수입니다.
 */
export function useTabCount(): number | null | undefined {
    const [tabCount, setTabCount] = useState<number | null | undefined>(
        undefined,
    );

    useEffect(() => {
        let cancelled = false;
        let timerId: ReturnType<typeof setTimeout> | undefined;

        async function load() {
            const count = await readActiveTabCount();
            if (cancelled) {
                return;
            }

            setTabCount(count);
            timerId = setTimeout(() => void load(), POLL_INTERVAL_MS);
        }

        void load();
        return () => {
            cancelled = true;
            clearTimeout(timerId);
        };
    }, []);

    return tabCount;
}
