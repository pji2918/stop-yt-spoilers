import { normalizeText } from "./match";
import type {
    Keyword,
    KeywordTarget,
    LogLevel,
    PeriodUnit,
    UploadPeriod,
} from "./types";

/** storage.local에 저장되는 Zustand persist 설정 키입니다. */
export const SETTINGS_KEY = "settings";

/** 기기별 최초 동기화 완료 여부를 저장하는 storage.local 키입니다. */
export const SYNC_INITIALIZED_KEY = "syncInitialized";

/** storage.sync에 저장되는 동기화 메타데이터 키입니다. */
export const SYNC_PREFS_KEY = "sync:prefs";

/** storage.sync에 저장되는 개별 키워드 항목의 키 접두사입니다. */
export const SYNC_KEYWORD_PREFIX = "kw:";

const DEFAULT_SETTINGS_VERSION = 1;

/** 기기 간에 동기화되는 설정 항목입니다. */
export interface SyncedSettings {
    /** 가린 영상에 마우스를 올리면 임시로 보여 줄지 여부입니다. */
    revealOnHover: boolean;
    /** 비공식 API로 영상 정보를 조회할지 여부입니다. */
    unofficialApiEnabled: boolean;
    /** 사용자가 등록한 차단 키워드 목록입니다. */
    keywords: Keyword[];
}

/** storage.sync의 sync:prefs 키에 저장되는 메타데이터 형식입니다. */
export interface SyncPrefs {
    /** 동기화 스키마 버전입니다. */
    version: 1;
    /** 가린 영상에 마우스를 올리면 임시로 보여 줄지 여부입니다. */
    revealOnHover: boolean;
    /** 비공식 API로 영상 정보를 조회할지 여부입니다. */
    unofficialApiEnabled: boolean;
    /** 키워드 목록 순서를 복원하기 위한 ID 배열입니다. */
    keywordOrder: string[];
}

/** Zustand persist로 저장되는 설정 상태 전체입니다. */
export interface PersistedSettingsState {
    /** 전역 on/off 여부입니다. */
    enabled: boolean;
    /** 가린 영상에 마우스를 올리면 임시로 보여 줄지 여부입니다. */
    revealOnHover: boolean;
    /** 사용자가 등록한 차단 키워드 목록입니다. */
    keywords: Keyword[];
    /** 비공식 API로 영상 정보를 조회할지 여부입니다. */
    unofficialApiEnabled: boolean;
    /** Data API로 영상 정보를 조회할지 여부입니다. */
    dataApiEnabled: boolean;
    /** 콘솔 로그 단계입니다. */
    logLevel: LogLevel;
}

/** storage.local의 settings 키에 직렬화되는 Zustand persist 페이로드입니다. */
export interface PersistedSettingsPayload {
    /** 저장된 설정 상태입니다. */
    state: PersistedSettingsState;
    /** persist 스키마 버전입니다. */
    version: number;
}

function createDefaultPersistedState(): PersistedSettingsState {
    return {
        enabled: true,
        revealOnHover: false,
        keywords: [],
        unofficialApiEnabled: true,
        dataApiEnabled: false,
        logLevel: "off",
    };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isKeywordTarget(value: unknown): value is KeywordTarget {
    return value === "all" || value === "thumbnail";
}

function isPeriodUnit(value: unknown): value is PeriodUnit {
    return value === "day" || value === "week" || value === "month";
}

function isUploadPeriod(value: unknown): value is UploadPeriod {
    return (
        isPlainObject(value) &&
        typeof value.value === "number" &&
        Number.isFinite(value.value) &&
        value.value > 0 &&
        isPeriodUnit(value.unit)
    );
}

function isLogLevel(value: unknown): value is LogLevel {
    return (
        value === "off" ||
        value === "error" ||
        value === "info" ||
        value === "debug"
    );
}

function isKeyword(value: unknown): value is Keyword {
    return (
        isPlainObject(value) &&
        typeof value.id === "string" &&
        value.id.length > 0 &&
        typeof value.text === "string" &&
        isKeywordTarget(value.target) &&
        (value.period === null || isUploadPeriod(value.period)) &&
        Array.isArray(value.channels) &&
        value.channels.every((channel: unknown) => typeof channel === "string")
    );
}

function isSyncPrefs(value: unknown): value is SyncPrefs {
    return (
        isPlainObject(value) &&
        value.version === 1 &&
        typeof value.revealOnHover === "boolean" &&
        typeof value.unofficialApiEnabled === "boolean" &&
        Array.isArray(value.keywordOrder) &&
        value.keywordOrder.every((id: unknown) => typeof id === "string")
    );
}

/**
 * 키가 동기화 대상 항목인지 확인합니다.
 * @param key 검사할 storage.sync 키입니다.
 * @returns sync:prefs 또는 kw:로 시작하는 키이면 true를 반환합니다.
 */
export function isSyncKey(key: string): boolean {
    return key === SYNC_PREFS_KEY || key.startsWith(SYNC_KEYWORD_PREFIX);
}

/**
 * storage.local에 저장된 settings JSON 문자열을 파싱하고 필드를 검증합니다.
 * 누락되거나 잘못된 개별 필드는 기본값으로 채웁니다.
 * @param raw storage.local에서 읽은 원시 값입니다.
 * @returns 검증된 페이로드입니다. 문자열이 아니거나 파싱할 수 없으면 null을 반환합니다.
 */
export function parsePersistedSettings(
    raw: unknown,
): PersistedSettingsPayload | null {
    if (typeof raw !== "string") {
        return null;
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return null;
    }

    if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) {
        return null;
    }

    const defaults = createDefaultPersistedState();
    const rawState = parsed.state;
    const rawKeywords = rawState.keywords;

    return {
        state: {
            enabled:
                typeof rawState.enabled === "boolean"
                    ? rawState.enabled
                    : defaults.enabled,
            revealOnHover:
                typeof rawState.revealOnHover === "boolean"
                    ? rawState.revealOnHover
                    : defaults.revealOnHover,
            keywords: Array.isArray(rawKeywords)
                ? rawKeywords.filter(isKeyword)
                : [],
            unofficialApiEnabled:
                typeof rawState.unofficialApiEnabled === "boolean"
                    ? rawState.unofficialApiEnabled
                    : defaults.unofficialApiEnabled,
            dataApiEnabled:
                typeof rawState.dataApiEnabled === "boolean"
                    ? rawState.dataApiEnabled
                    : defaults.dataApiEnabled,
            logLevel: isLogLevel(rawState.logLevel)
                ? rawState.logLevel
                : defaults.logLevel,
        },
        version:
            typeof parsed.version === "number" &&
            Number.isFinite(parsed.version)
                ? parsed.version
                : DEFAULT_SETTINGS_VERSION,
    };
}

/**
 * 설정 페이로드를 storage.local에 저장할 JSON 문자열로 직렬화합니다.
 * @param payload 직렬화할 설정 페이로드입니다.
 * @returns JSON 문자열입니다.
 */
export function serializePersistedSettings(
    payload: PersistedSettingsPayload,
): string {
    return JSON.stringify(payload);
}

/**
 * 전체 설정 상태에서 동기화 대상 필드만 추출합니다.
 * @param state 전체 설정 상태입니다.
 * @returns 동기화 대상 설정 객체입니다.
 */
export function extractSyncedSettings(
    state: PersistedSettingsState,
): SyncedSettings {
    return {
        revealOnHover: state.revealOnHover,
        unofficialApiEnabled: state.unofficialApiEnabled,
        keywords: state.keywords,
    };
}

/**
 * 동기화 대상 설정에 기본값과 다른 값이 있는지 확인합니다.
 * @param synced 확인할 동기화 설정입니다.
 * @returns 키워드가 있거나 단일 설정이 기본값과 다르면 true를 반환합니다.
 */
export function hasNonDefaultSyncedSettings(synced: SyncedSettings): boolean {
    return (
        synced.keywords.length > 0 ||
        synced.revealOnHover !== false ||
        synced.unofficialApiEnabled !== true
    );
}

/**
 * storage.sync에서 읽은 전체 항목을 동기화 설정 객체로 복원합니다.
 * @param items storage.sync.get(null)로 읽은 원시 레코드입니다.
 * @returns 복원된 동기화 설정입니다. 유효한 메타데이터와 키워드가 모두 없으면 null을 반환합니다.
 */
export function parseSyncRecord(
    items: Record<string, unknown>,
): SyncedSettings | null {
    const rawPrefs = items[SYNC_PREFS_KEY];
    const prefs = isSyncPrefs(rawPrefs) ? rawPrefs : null;

    const keywordMap = new Map<string, Keyword>();
    for (const [key, value] of Object.entries(items)) {
        if (!key.startsWith(SYNC_KEYWORD_PREFIX)) {
            continue;
        }

        const id = key.slice(SYNC_KEYWORD_PREFIX.length);
        if (id.length > 0 && isKeyword(value) && value.id === id) {
            keywordMap.set(id, value);
        }
    }

    if (prefs === null && keywordMap.size === 0) {
        return null;
    }

    const defaults = createDefaultPersistedState();
    const keywordOrder = prefs?.keywordOrder ?? [];
    const keywords: Keyword[] = [];
    const placedIds = new Set<string>();

    for (const id of keywordOrder) {
        if (placedIds.has(id)) {
            continue;
        }

        const keyword = keywordMap.get(id);
        if (keyword !== undefined) {
            keywords.push(keyword);
            placedIds.add(id);
        }
    }

    // keywordOrder에 누락된 원격 키워드도 ID 오름차순으로 뒤에 붙여 동시 추가 유실을 방지
    const extraIds = [...keywordMap.keys()]
        .filter((id) => !placedIds.has(id))
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    for (const id of extraIds) {
        const keyword = keywordMap.get(id);
        if (keyword !== undefined) {
            keywords.push(keyword);
        }
    }

    return {
        revealOnHover: prefs?.revealOnHover ?? defaults.revealOnHover,
        unofficialApiEnabled:
            prefs?.unofficialApiEnabled ?? defaults.unofficialApiEnabled,
        keywords,
    };
}

/**
 * 최초 동기화 시 원격 설정과 로컬 설정을 병합합니다.
 * 단일 설정은 원격 값을 우선하고, 로컬 전용 키워드는 원격 목록 뒤에 붙입니다.
 * @param remote 원격 동기화 설정입니다.
 * @param local 로컬 동기화 설정입니다.
 * @returns 병합된 동기화 설정입니다.
 */
export function mergeInitialSyncedSettings(
    remote: SyncedSettings,
    local: SyncedSettings,
): SyncedSettings {
    const seenIds = new Set(remote.keywords.map((keyword) => keyword.id));
    const seenTexts = new Set(
        remote.keywords.map((keyword) => normalizeText(keyword.text)),
    );
    const mergedKeywords = [...remote.keywords];

    for (const keyword of local.keywords) {
        const normalizedText = normalizeText(keyword.text);
        if (seenIds.has(keyword.id) || seenTexts.has(normalizedText)) {
            continue;
        }

        seenIds.add(keyword.id);
        seenTexts.add(normalizedText);
        mergedKeywords.push(keyword);
    }

    return {
        revealOnHover: remote.revealOnHover,
        unofficialApiEnabled: remote.unofficialApiEnabled,
        keywords: mergedKeywords,
    };
}

function arePeriodsEqual(
    a: UploadPeriod | null,
    b: UploadPeriod | null,
): boolean {
    if (a === null || b === null) {
        return a === b;
    }

    return a.value === b.value && a.unit === b.unit;
}

function areKeywordsEqual(a: Keyword, b: Keyword): boolean {
    return (
        a.id === b.id &&
        a.text === b.text &&
        a.target === b.target &&
        arePeriodsEqual(a.period, b.period) &&
        a.channels.length === b.channels.length &&
        a.channels.every((channel, index) => channel === b.channels[index])
    );
}

function areSyncPrefsEqual(a: SyncPrefs, b: SyncPrefs): boolean {
    return (
        a.version === b.version &&
        a.revealOnHover === b.revealOnHover &&
        a.unofficialApiEnabled === b.unofficialApiEnabled &&
        a.keywordOrder.length === b.keywordOrder.length &&
        a.keywordOrder.every((id, index) => id === b.keywordOrder[index])
    );
}

/**
 * 두 동기화 설정 객체가 순서와 내용을 포함해 완전히 같은지 비교합니다.
 * @param a 첫 번째 동기화 설정입니다.
 * @param b 두 번째 동기화 설정입니다.
 * @returns 모든 필드와 키워드 순서·내용이 같으면 true를 반환합니다.
 */
export function areSyncedSettingsEqual(
    a: SyncedSettings,
    b: SyncedSettings,
): boolean {
    return (
        a.revealOnHover === b.revealOnHover &&
        a.unofficialApiEnabled === b.unofficialApiEnabled &&
        a.keywords.length === b.keywords.length &&
        a.keywords.every((keyword, index) => {
            const other = b.keywords[index];
            return other !== undefined && areKeywordsEqual(keyword, other);
        })
    );
}

/**
 * 목표 동기화 설정을 현재 storage.sync 상태와 비교해 변경할 키와 삭제할 키를 계산합니다.
 * @param desired 반영할 목표 동기화 설정입니다.
 * @param currentRemoteItems 현재 storage.sync 항목들입니다.
 * @returns storage.sync.set에 넘길 객체와 storage.sync.remove에 넘길 키 배열입니다.
 */
export function diffSyncStorage(
    desired: SyncedSettings,
    currentRemoteItems: Record<string, unknown>,
): { toSet: Record<string, unknown>; toRemove: string[] } {
    const desiredPrefs: SyncPrefs = {
        version: 1,
        revealOnHover: desired.revealOnHover,
        unofficialApiEnabled: desired.unofficialApiEnabled,
        keywordOrder: desired.keywords.map((keyword) => keyword.id),
    };

    const toSet: Record<string, unknown> = {};
    const toRemove: string[] = [];

    const currentPrefs = currentRemoteItems[SYNC_PREFS_KEY];
    if (
        !isSyncPrefs(currentPrefs) ||
        !areSyncPrefsEqual(currentPrefs, desiredPrefs)
    ) {
        toSet[SYNC_PREFS_KEY] = desiredPrefs;
    }

    const desiredKeys = new Set<string>();
    for (const keyword of desired.keywords) {
        const key = SYNC_KEYWORD_PREFIX + keyword.id;
        desiredKeys.add(key);

        const currentKeyword = currentRemoteItems[key];
        if (
            !isKeyword(currentKeyword) ||
            !areKeywordsEqual(currentKeyword, keyword)
        ) {
            toSet[key] = keyword;
        }
    }

    for (const key of Object.keys(currentRemoteItems)) {
        if (key.startsWith(SYNC_KEYWORD_PREFIX) && !desiredKeys.has(key)) {
            toRemove.push(key);
        }
    }

    return { toSet, toRemove };
}

/**
 * 기존 로컬 설정 페이로드의 기기별 설정을 유지하면서 동기화 대상 설정만 교체합니다.
 * @param existing 기존 로컬 설정 페이로드입니다. 없으면 기본값을 사용합니다.
 * @param synced 반영할 동기화 설정입니다.
 * @returns 병합된 로컬 설정 페이로드입니다.
 */
export function applySyncedToLocalPayload(
    existing: PersistedSettingsPayload | null,
    synced: SyncedSettings,
): PersistedSettingsPayload {
    const baseState = existing?.state ?? createDefaultPersistedState();
    return {
        state: {
            enabled: baseState.enabled,
            revealOnHover: synced.revealOnHover,
            keywords: synced.keywords,
            unofficialApiEnabled: synced.unofficialApiEnabled,
            dataApiEnabled: baseState.dataApiEnabled,
            logLevel: baseState.logLevel,
        },
        version: existing?.version ?? DEFAULT_SETTINGS_VERSION,
    };
}

async function readSyncItems(): Promise<Record<string, unknown> | null> {
    try {
        const items: Record<string, unknown> =
            await browser.storage.sync.get(null);
        return items;
    } catch (error: unknown) {
        console.error("Failed to sync settings", error);
        return null;
    }
}

async function applySyncDiff(diff: {
    toSet: Record<string, unknown>;
    toRemove: string[];
}): Promise<{ ok: boolean; wrote: boolean }> {
    const hasSet = Object.keys(diff.toSet).length > 0;
    const hasRemove = diff.toRemove.length > 0;
    if (!hasSet && !hasRemove) {
        return { ok: true, wrote: false };
    }

    try {
        if (hasSet) {
            await browser.storage.sync.set(diff.toSet);
        }
        if (hasRemove) {
            await browser.storage.sync.remove(diff.toRemove);
        }
        return { ok: true, wrote: true };
    } catch (error: unknown) {
        console.error("Failed to sync settings", error);
        return { ok: false, wrote: false };
    }
}

/**
 * 확장 시작 시 로컬과 원격 저장소 상태를 비교해 최초 병합 또는 초기 동기화를 수행합니다.
 */
export async function initSync(): Promise<void> {
    const localResult = await browser.storage.local.get([
        SETTINGS_KEY,
        SYNC_INITIALIZED_KEY,
    ]);
    const syncItems = await readSyncItems();
    if (syncItems === null) {
        return;
    }

    const localPayload = parsePersistedSettings(localResult[SETTINGS_KEY]);
    const syncInitialized = localResult[SYNC_INITIALIZED_KEY] === true;
    const remote = parseSyncRecord(syncItems);

    if (remote !== null) {
        if (
            !syncInitialized &&
            localPayload !== null &&
            localPayload.state.keywords.length > 0
        ) {
            const localSynced = extractSyncedSettings(localPayload.state);
            const merged = mergeInitialSyncedSettings(remote, localSynced);
            const diff = diffSyncStorage(merged, syncItems);
            const result = await applySyncDiff(diff);
            if (!result.ok) {
                return;
            }

            if (!areSyncedSettingsEqual(localSynced, merged)) {
                const nextPayload = applySyncedToLocalPayload(
                    localPayload,
                    merged,
                );
                await browser.storage.local.set({
                    [SETTINGS_KEY]: serializePersistedSettings(nextPayload),
                    [SYNC_INITIALIZED_KEY]: true,
                });
            } else {
                await browser.storage.local.set({
                    [SYNC_INITIALIZED_KEY]: true,
                });
            }
            return;
        }

        const localNeedsUpdate =
            localPayload === null ||
            !areSyncedSettingsEqual(
                extractSyncedSettings(localPayload.state),
                remote,
            );
        if (localNeedsUpdate) {
            const nextPayload = applySyncedToLocalPayload(localPayload, remote);
            await browser.storage.local.set({
                [SETTINGS_KEY]: serializePersistedSettings(nextPayload),
                [SYNC_INITIALIZED_KEY]: true,
            });
        } else if (!syncInitialized) {
            await browser.storage.local.set({
                [SYNC_INITIALIZED_KEY]: true,
            });
        }
        return;
    }

    if (
        localPayload !== null &&
        hasNonDefaultSyncedSettings(extractSyncedSettings(localPayload.state))
    ) {
        const diff = diffSyncStorage(
            extractSyncedSettings(localPayload.state),
            syncItems,
        );
        const result = await applySyncDiff(diff);
        if (!result.ok) {
            return;
        }

        await browser.storage.local.set({
            [SYNC_INITIALIZED_KEY]: true,
        });
    }
}

/**
 * 로컬 설정 변경분을 storage.sync에 반영합니다.
 */
export async function pushLocalToSync(): Promise<void> {
    const localResult = await browser.storage.local.get([
        SETTINGS_KEY,
        SYNC_INITIALIZED_KEY,
    ]);
    const localPayload = parsePersistedSettings(localResult[SETTINGS_KEY]);
    if (localPayload === null) {
        return;
    }

    const syncItems = await readSyncItems();
    if (syncItems === null) {
        return;
    }

    const localSynced = extractSyncedSettings(localPayload.state);
    const syncInitialized = localResult[SYNC_INITIALIZED_KEY] === true;

    if (
        parseSyncRecord(syncItems) === null &&
        !hasNonDefaultSyncedSettings(localSynced) &&
        !syncInitialized
    ) {
        return;
    }

    const diff = diffSyncStorage(localSynced, syncItems);
    const result = await applySyncDiff(diff);
    if (!result.ok) {
        return;
    }

    if (result.wrote && !syncInitialized) {
        await browser.storage.local.set({
            [SYNC_INITIALIZED_KEY]: true,
        });
    }
}

/**
 * storage.sync의 원격 변경분을 로컬 설정에 반영합니다.
 */
export async function pullSyncToLocal(): Promise<void> {
    const syncItems = await readSyncItems();
    if (syncItems === null) {
        return;
    }

    const remote = parseSyncRecord(syncItems);
    if (remote === null) {
        return;
    }

    const localResult = await browser.storage.local.get([
        SETTINGS_KEY,
        SYNC_INITIALIZED_KEY,
    ]);
    const localPayload = parsePersistedSettings(localResult[SETTINGS_KEY]);
    const syncInitialized = localResult[SYNC_INITIALIZED_KEY] === true;

    if (
        localPayload !== null &&
        areSyncedSettingsEqual(
            extractSyncedSettings(localPayload.state),
            remote,
        )
    ) {
        if (!syncInitialized) {
            await browser.storage.local.set({
                [SYNC_INITIALIZED_KEY]: true,
            });
        }
        return;
    }

    const nextPayload = applySyncedToLocalPayload(localPayload, remote);
    await browser.storage.local.set({
        [SETTINGS_KEY]: serializePersistedSettings(nextPayload),
        [SYNC_INITIALIZED_KEY]: true,
    });
}
