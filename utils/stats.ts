/** 누적 가림 영상 ID를 저장하는 storage.local 키입니다. */
export const STATS_KEY = "stats";

/** storage.local에 저장되는 통계 객체의 형식입니다. */
interface StatsRecord {
    /** 가림이 확정된 영상 ID 목록입니다. 중복 없이 저장합니다. */
    videoIds: string[];
}

/**
 * 저장소에서 읽은 값이 통계 형식인지 검사합니다.
 * @returns { videoIds: string[] } 형식이면 true를 반환합니다.
 */
function isStatsRecord(value: unknown): value is StatsRecord {
    return (
        typeof value === "object" &&
        value !== null &&
        "videoIds" in value &&
        Array.isArray(value.videoIds) &&
        value.videoIds.every((id: unknown) => typeof id === "string")
    );
}

/**
 * 기존 영상 ID 뒤에 새 ID만 붙입니다. incoming 안의 중복도 한 번만 넣습니다.
 * 추가할 ID가 없으면 existing을 그대로 반환합니다.
 * @returns 병합한 영상 ID 목록입니다.
 */
export function mergeVideoIds(
    existing: string[],
    incoming: string[],
): string[] {
    const known = new Set(existing);
    const added: string[] = [];
    for (const id of incoming) {
        if (!known.has(id)) {
            // 새 ID를 등록
            known.add(id);
            added.push(id);
        }
    }

    return added.length === 0 ? existing : [...existing, ...added];
}

/**
 * 저장된 영상 ID 목록을 읽습니다. 저장 형식이 맞지 않으면 빈 배열을 반환합니다.
 * @returns 저장된 영상 ID 목록입니다.
 */
export async function readVideoIds(): Promise<string[]> {
    const result = await browser.storage.local.get(STATS_KEY);
    const value: unknown = result[STATS_KEY];
    return isStatsRecord(value) ? value.videoIds : [];
}

/** 영상 ID를 누적 목록에 기록합니다. 새로 추가된 ID가 있을 때만 저장합니다. */
export async function recordVideoIds(incoming: string[]): Promise<void> {
    const existing = await readVideoIds();
    const merged = mergeVideoIds(existing, incoming);
    if (merged === existing) {
        return;
    }

    const record: StatsRecord = { videoIds: merged };
    await browser.storage.local.set({ [STATS_KEY]: record });
}

/**
 * 지금까지 가림이 확정된 영상의 누적 개수를 읽습니다.
 * @returns 누적 영상 개수입니다.
 */
export async function readTotalCount(): Promise<number> {
    return (await readVideoIds()).length;
}
