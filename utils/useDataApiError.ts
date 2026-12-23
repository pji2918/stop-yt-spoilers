import { useEffect, useState } from "react";
import { readDataApiStatus, watchDataApi } from "./dataApiStorage";
import type { DataApiErrorKind } from "./dataApiStorage";

/**
 * 저장된 Data API 중지 상태의 오류 종류를 읽고, 키나 중지 상태가 바뀌면 다시 읽습니다.
 * 다시 보낼 시각이 지난 상태는 오류가 없는 것으로 봅니다.
 * @returns 오류 종류입니다. 오류가 없거나 아직 읽지 못했으면 null을 반환합니다.
 */
export function useDataApiError(): DataApiErrorKind | null {
    const [error, setError] = useState<DataApiErrorKind | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function refresh() {
            const status = await readDataApiStatus();
            const stillStopped =
                status !== null &&
                (status.retryAt === null || Date.now() < status.retryAt);
            if (!cancelled) {
                setError(stillStopped ? status.error : null);
            }
        }

        void refresh();
        const unwatch = watchDataApi(() => {
            void refresh();
        });
        return () => {
            cancelled = true;
            unwatch();
        };
    }, []);

    return error;
}
