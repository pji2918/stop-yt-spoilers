import { afterEach, describe, expect, it, vi } from "vitest";
import {
    SETTINGS_KEY,
    SYNC_INITIALIZED_KEY,
    SYNC_KEYWORD_PREFIX,
    SYNC_PREFS_KEY,
    applySyncedToLocalPayload,
    diffSyncStorage,
    initSync,
    mergeInitialSyncedSettings,
    parsePersistedSettings,
    parseSyncRecord,
    pushLocalToSync,
    serializePersistedSettings,
    type PersistedSettingsPayload,
    type SyncedSettings,
} from "./sync";
import type { Keyword } from "./types";

function makeKeyword(
    id: string,
    text: string,
    overrides: Partial<Omit<Keyword, "id" | "text">> = {},
): Keyword {
    return {
        id,
        text,
        target: "all",
        period: null,
        channels: [],
        ...overrides,
    };
}

interface StorageAreaMock {
    data: Record<string, unknown>;
    get: ReturnType<
        typeof vi.fn<
            (
                keys?: string | string[] | null,
            ) => Promise<Record<string, unknown>>
        >
    >;
    set: ReturnType<
        typeof vi.fn<(items: Record<string, unknown>) => Promise<void>>
    >;
    remove: ReturnType<
        typeof vi.fn<(keys: string | string[]) => Promise<void>>
    >;
}

function createStorageArea(
    initial: Record<string, unknown> = {},
): StorageAreaMock {
    const data: Record<string, unknown> = structuredClone(initial);

    const get = vi.fn((keys?: string | string[] | null) => {
        if (keys === null || keys === undefined) {
            return Promise.resolve(structuredClone(data));
        }

        const keyList = Array.isArray(keys) ? keys : [keys];
        const result: Record<string, unknown> = {};
        for (const key of keyList) {
            if (key in data) {
                result[key] = structuredClone(data[key]);
            }
        }
        return Promise.resolve(result);
    });

    const set = vi.fn((items: Record<string, unknown>) => {
        for (const [key, value] of Object.entries(items)) {
            data[key] = structuredClone(value);
        }
        return Promise.resolve();
    });

    const remove = vi.fn((keys: string | string[]) => {
        const keyList = Array.isArray(keys) ? keys : [keys];
        for (const key of keyList) {
            delete data[key];
        }
        return Promise.resolve();
    });

    return { data, get, set, remove };
}

function setupBrowserStorage(
    localInitial: Record<string, unknown> = {},
    syncInitial: Record<string, unknown> = {},
): { local: StorageAreaMock; sync: StorageAreaMock } {
    const local = createStorageArea(localInitial);
    const sync = createStorageArea(syncInitial);

    vi.stubGlobal("browser", {
        storage: {
            local,
            sync,
        },
    });

    return { local, sync };
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("parsePersistedSettings", () => {
    it("정상 JSON 문자열을 파싱해 페이로드를 반환한다", () => {
        const kw = makeKeyword("1", "LCK", {
            target: "thumbnail",
            period: { value: 7, unit: "day" },
            channels: ["@LCK"],
        });
        const payload: PersistedSettingsPayload = {
            state: {
                enabled: false,
                revealOnHover: true,
                keywords: [kw],
                unofficialApiEnabled: false,
                dataApiEnabled: true,
                logLevel: "debug",
            },
            version: 1,
        };

        expect(parsePersistedSettings(JSON.stringify(payload))).toEqual(
            payload,
        );
    });

    it("누락되거나 잘못된 개별 필드는 기본값으로 채우고 유효한 키워드만 남긴다", () => {
        const validKeyword = makeKeyword("1", "LCK");
        const raw = JSON.stringify({
            state: {
                enabled: "not-boolean",
                keywords: [
                    validKeyword,
                    { id: "bad", text: 123, target: "all" },
                    null,
                ],
                logLevel: "verbose",
            },
        });

        expect(parsePersistedSettings(raw)).toEqual({
            state: {
                enabled: true,
                revealOnHover: false,
                keywords: [validKeyword],
                unofficialApiEnabled: true,
                dataApiEnabled: false,
                logLevel: "off",
            },
            version: 1,
        });
    });

    it("문자열이 아니거나 잘못된 JSON이거나 state가 객체가 아니면 null을 반환한다", () => {
        expect(parsePersistedSettings(null)).toBeNull();
        expect(parsePersistedSettings(123)).toBeNull();
        expect(parsePersistedSettings("{invalid")).toBeNull();
        expect(
            parsePersistedSettings(JSON.stringify({ state: null })),
        ).toBeNull();
        expect(
            parsePersistedSettings(JSON.stringify({ state: [] })),
        ).toBeNull();
    });
});

describe("parseSyncRecord", () => {
    it("유효한 메타데이터와 키워드가 없으면 null을 반환한다", () => {
        expect(parseSyncRecord({})).toBeNull();
        expect(
            parseSyncRecord({
                [SYNC_PREFS_KEY]: { version: 2 },
                [`${SYNC_KEYWORD_PREFIX}bad`]: { id: "bad" },
            }),
        ).toBeNull();
    });

    it("keywordOrder 순서대로 복원하고 누락된 원격 키워드는 ID 오름차순으로 뒤에 붙인다", () => {
        const kwA = makeKeyword("a", "A");
        const kwB = makeKeyword("b", "B");
        const kwC = makeKeyword("c", "C");
        const kwD = makeKeyword("d", "D");

        const result = parseSyncRecord({
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: true,
                unofficialApiEnabled: false,
                keywordOrder: ["c", "c", "missing", "a"],
            },
            [`${SYNC_KEYWORD_PREFIX}d`]: kwD,
            [`${SYNC_KEYWORD_PREFIX}b`]: kwB,
            [`${SYNC_KEYWORD_PREFIX}c`]: kwC,
            [`${SYNC_KEYWORD_PREFIX}a`]: kwA,
        });

        expect(result).toEqual({
            revealOnHover: true,
            unofficialApiEnabled: false,
            keywords: [kwC, kwA, kwB, kwD],
        });
    });

    it("잘못된 항목을 무시하고 sync:prefs 없이 유효한 kw:*만 있으면 기본 메타값으로 복원한다", () => {
        const kw1 = makeKeyword("1", "First");
        const kw2 = makeKeyword("2", "Second");

        const result = parseSyncRecord({
            [SYNC_PREFS_KEY]: "corrupted",
            [`${SYNC_KEYWORD_PREFIX}2`]: kw2,
            [`${SYNC_KEYWORD_PREFIX}1`]: kw1,
            [`${SYNC_KEYWORD_PREFIX}bad`]: { id: "other", text: "X" },
            otherKey: 42,
        });

        expect(result).toEqual({
            revealOnHover: false,
            unofficialApiEnabled: true,
            keywords: [kw1, kw2],
        });
    });
});

describe("mergeInitialSyncedSettings", () => {
    it("단일 설정은 원격 우선이고 normalizeText 기준 중복 키워드는 원격을 유지하며 로컬 전용 키워드는 뒤에 붙인다", () => {
        const remoteKw = makeKeyword("r1", "L C K");
        const remote: SyncedSettings = {
            revealOnHover: true,
            unofficialApiEnabled: false,
            keywords: [remoteKw],
        };
        const local: SyncedSettings = {
            revealOnHover: false,
            unofficialApiEnabled: true,
            keywords: [
                makeKeyword("l1", "lck"),
                makeKeyword("r1", "다른 텍스트"),
                makeKeyword("l2", "Worlds"),
            ],
        };

        expect(mergeInitialSyncedSettings(remote, local)).toEqual({
            revealOnHover: true,
            unofficialApiEnabled: false,
            keywords: [remoteKw, makeKeyword("l2", "Worlds")],
        });
    });
});

describe("diffSyncStorage", () => {
    it("추가·수정·삭제 항목별 최소 diff를 계산한다", () => {
        const kw1 = makeKeyword("1", "Keep");
        const kw2Old = makeKeyword("2", "Before");
        const kw2New = makeKeyword("2", "After");
        const kw3 = makeKeyword("3", "Removed");
        const kw4 = makeKeyword("4", "Added");

        const desired: SyncedSettings = {
            revealOnHover: true,
            unofficialApiEnabled: true,
            keywords: [kw1, kw2New, kw4],
        };
        const currentRemote = {
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: false,
                unofficialApiEnabled: true,
                keywordOrder: ["1", "2", "3"],
            },
            [`${SYNC_KEYWORD_PREFIX}1`]: kw1,
            [`${SYNC_KEYWORD_PREFIX}2`]: kw2Old,
            [`${SYNC_KEYWORD_PREFIX}3`]: kw3,
        };

        expect(diffSyncStorage(desired, currentRemote)).toEqual({
            toSet: {
                [SYNC_PREFS_KEY]: {
                    version: 1,
                    revealOnHover: true,
                    unofficialApiEnabled: true,
                    keywordOrder: ["1", "2", "4"],
                },
                [`${SYNC_KEYWORD_PREFIX}2`]: kw2New,
                [`${SYNC_KEYWORD_PREFIX}4`]: kw4,
            },
            toRemove: [`${SYNC_KEYWORD_PREFIX}3`],
        });
    });

    it("원격과 동일하면 빈 diff를 반환한다", () => {
        const kw1 = makeKeyword("1", "LCK");
        const desired: SyncedSettings = {
            revealOnHover: false,
            unofficialApiEnabled: true,
            keywords: [kw1],
        };
        const currentRemote = {
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: false,
                unofficialApiEnabled: true,
                keywordOrder: ["1"],
            },
            [`${SYNC_KEYWORD_PREFIX}1`]: kw1,
        };

        expect(diffSyncStorage(desired, currentRemote)).toEqual({
            toSet: {},
            toRemove: [],
        });
    });
});

describe("applySyncedToLocalPayload", () => {
    it("기존 로컬 전용 설정은 보존하고 동기화 대상 필드만 교체한다", () => {
        const existing: PersistedSettingsPayload = {
            state: {
                enabled: false,
                revealOnHover: false,
                keywords: [makeKeyword("old", "Old")],
                unofficialApiEnabled: true,
                dataApiEnabled: true,
                logLevel: "info",
            },
            version: 1,
        };
        const synced: SyncedSettings = {
            revealOnHover: true,
            unofficialApiEnabled: false,
            keywords: [makeKeyword("new", "New")],
        };

        expect(applySyncedToLocalPayload(existing, synced)).toEqual({
            state: {
                enabled: false,
                revealOnHover: true,
                keywords: [makeKeyword("new", "New")],
                unofficialApiEnabled: false,
                dataApiEnabled: true,
                logLevel: "info",
            },
            version: 1,
        });
    });
});

describe("storage sync integration", () => {
    it("새 기기에서 로컬이 비어 있고 원격이 있으면 원격을 내려받고 sync는 덮어쓰지 않는다", async () => {
        const remoteKw = makeKeyword("r1", "Spoiler");
        const { local, sync } = setupBrowserStorage(
            {},
            {
                [SYNC_PREFS_KEY]: {
                    version: 1,
                    revealOnHover: true,
                    unofficialApiEnabled: false,
                    keywordOrder: ["r1"],
                },
                [`${SYNC_KEYWORD_PREFIX}r1`]: remoteKw,
            },
        );

        await initSync();

        expect(sync.set).not.toHaveBeenCalled();
        expect(sync.remove).not.toHaveBeenCalled();
        expect(local.data[SYNC_INITIALIZED_KEY]).toBe(true);
        expect(parsePersistedSettings(local.data[SETTINGS_KEY])).toEqual({
            state: {
                enabled: true,
                revealOnHover: true,
                keywords: [remoteKw],
                unofficialApiEnabled: false,
                dataApiEnabled: false,
                logLevel: "off",
            },
            version: 1,
        });
    });

    it("새 기기에서 로컬과 원격이 모두 비어 있으면 sync에 쓰지 않고 기기별 설정 변경 시에도 쓰지 않는다", async () => {
        const { local, sync } = setupBrowserStorage({}, {});

        await initSync();
        expect(sync.set).not.toHaveBeenCalled();
        expect(sync.remove).not.toHaveBeenCalled();
        expect(local.data[SYNC_INITIALIZED_KEY]).toBeUndefined();

        local.data[SETTINGS_KEY] = serializePersistedSettings({
            state: {
                enabled: false,
                revealOnHover: false,
                keywords: [],
                unofficialApiEnabled: true,
                dataApiEnabled: true,
                logLevel: "debug",
            },
            version: 1,
        });

        await pushLocalToSync();
        expect(sync.set).not.toHaveBeenCalled();
        expect(sync.remove).not.toHaveBeenCalled();
    });

    it("최초 동기화 시 양쪽에 키워드가 있으면 병합 후 local과 sync에 모두 반영한다", async () => {
        const remoteKw = makeKeyword("r1", "LCK");
        const localDupKw = makeKeyword("l1", "l c k");
        const localOnlyKw = makeKeyword("l2", "Worlds");

        const { local, sync } = setupBrowserStorage(
            {
                [SETTINGS_KEY]: serializePersistedSettings({
                    state: {
                        enabled: false,
                        revealOnHover: false,
                        keywords: [localDupKw, localOnlyKw],
                        unofficialApiEnabled: true,
                        dataApiEnabled: true,
                        logLevel: "error",
                    },
                    version: 1,
                }),
            },
            {
                [SYNC_PREFS_KEY]: {
                    version: 1,
                    revealOnHover: true,
                    unofficialApiEnabled: false,
                    keywordOrder: ["r1"],
                },
                [`${SYNC_KEYWORD_PREFIX}r1`]: remoteKw,
            },
        );

        await initSync();

        expect(local.data[SYNC_INITIALIZED_KEY]).toBe(true);
        expect(parsePersistedSettings(local.data[SETTINGS_KEY])).toEqual({
            state: {
                enabled: false,
                revealOnHover: true,
                keywords: [remoteKw, localOnlyKw],
                unofficialApiEnabled: false,
                dataApiEnabled: true,
                logLevel: "error",
            },
            version: 1,
        });
        expect(sync.data).toEqual({
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: true,
                unofficialApiEnabled: false,
                keywordOrder: ["r1", "l2"],
            },
            [`${SYNC_KEYWORD_PREFIX}r1`]: remoteKw,
            [`${SYNC_KEYWORD_PREFIX}l2`]: localOnlyKw,
        });
    });

    it("syncInitialized가 true인 상태에서 원격이 키워드를 삭제한 뒤 initSync를 다시 실행하면 로컬에서도 삭제한다", async () => {
        const localKw = makeKeyword("1", "DeletedRemotely");
        const { local, sync } = setupBrowserStorage(
            {
                [SYNC_INITIALIZED_KEY]: true,
                [SETTINGS_KEY]: serializePersistedSettings({
                    state: {
                        enabled: true,
                        revealOnHover: false,
                        keywords: [localKw],
                        unofficialApiEnabled: true,
                        dataApiEnabled: false,
                        logLevel: "off",
                    },
                    version: 1,
                }),
            },
            {
                [SYNC_PREFS_KEY]: {
                    version: 1,
                    revealOnHover: false,
                    unofficialApiEnabled: true,
                    keywordOrder: [],
                },
            },
        );

        await initSync();

        expect(sync.set).not.toHaveBeenCalled();
        expect(sync.remove).not.toHaveBeenCalled();
        expect(
            parsePersistedSettings(local.data[SETTINGS_KEY])?.state.keywords,
        ).toEqual([]);
    });

    it("초기화된 기기에서 마지막 키워드를 삭제한 뒤 pushLocalToSync를 호출하면 kw 항목을 제거하고 빈 keywordOrder를 유지한다", async () => {
        const removedKw = makeKeyword("1", "LastOne");
        const { sync } = setupBrowserStorage(
            {
                [SYNC_INITIALIZED_KEY]: true,
                [SETTINGS_KEY]: serializePersistedSettings({
                    state: {
                        enabled: true,
                        revealOnHover: false,
                        keywords: [],
                        unofficialApiEnabled: true,
                        dataApiEnabled: false,
                        logLevel: "off",
                    },
                    version: 1,
                }),
            },
            {
                [SYNC_PREFS_KEY]: {
                    version: 1,
                    revealOnHover: false,
                    unofficialApiEnabled: true,
                    keywordOrder: ["1"],
                },
                [`${SYNC_KEYWORD_PREFIX}1`]: removedKw,
            },
        );

        await pushLocalToSync();

        expect(sync.remove).toHaveBeenCalledWith([`${SYNC_KEYWORD_PREFIX}1`]);
        expect(sync.data).toEqual({
            [SYNC_PREFS_KEY]: {
                version: 1,
                revealOnHover: false,
                unofficialApiEnabled: true,
                keywordOrder: [],
            },
        });
    });

    it("storage.sync.set에서 용량 초과 오류가 발생하면 console.error를 기록하고 storage.local은 유지한다", async () => {
        const localKw = makeKeyword("1", "QuotaTest");
        const rawSettings = serializePersistedSettings({
            state: {
                enabled: true,
                revealOnHover: false,
                keywords: [localKw],
                unofficialApiEnabled: true,
                dataApiEnabled: false,
                logLevel: "off",
            },
            version: 1,
        });
        const { local, sync } = setupBrowserStorage(
            { [SETTINGS_KEY]: rawSettings },
            {},
        );
        const quotaError = new Error("QUOTA_BYTES quota exceeded");
        sync.set.mockRejectedValueOnce(quotaError);
        const errorSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});

        await expect(pushLocalToSync()).resolves.toBeUndefined();

        expect(errorSpy).toHaveBeenCalledWith(
            "Failed to sync settings",
            quotaError,
        );
        expect(local.set).not.toHaveBeenCalled();
        expect(local.data).toEqual({ [SETTINGS_KEY]: rawSettings });
    });
});
