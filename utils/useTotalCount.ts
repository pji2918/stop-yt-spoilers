import { useEffect, useState } from "react";
import { readTotalCount, STATS_KEY } from "./stats";
import { watchStorage } from "./storage";

/**
 * 누적 차단 영상 개수를 읽고, 저장된 통계가 바뀌면 다시 읽습니다.
 * @returns undefined는 조회 중, 숫자는 누적 개수입니다.
 */
export function useTotalCount(): number | undefined {
    const [total, setTotal] = useState<number | undefined>(undefined);

    useEffect(() => {
        let cancelled = false;

        async function refresh() {
            const count = await readTotalCount();
            if (!cancelled) {
                setTotal(count);
            }
        }

        void refresh();
        const unwatch = watchStorage(STATS_KEY, () => {
            void refresh();
        });
        return () => {
            cancelled = true;
            unwatch();
        };
    }, []);

    return total;
}
