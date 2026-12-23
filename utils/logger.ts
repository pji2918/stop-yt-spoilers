import { useSettingsStore } from "./settings";
import type { LogLevel } from "./types";

/** 로그를 남길 수 있는 단계입니다. */
type ActiveLogLevel = Exclude<LogLevel, "off">;

/** 확장 프로그램이 남긴 로그임을 알리는 접두어입니다. */
const LOG_PREFIX = "[Stop YT Spoilers]";

/** 로그 단계의 순서입니다. 뒤 단계는 앞 단계를 포함합니다. */
const LOG_LEVEL_ORDER: LogLevel[] = ["off", "error", "info", "debug"];

/** 정보 로그를 이미 남긴 key입니다. */
const loggedKeys = new Set<string>();

/**
 * 현재 로그 단계에서 주어진 단계의 로그를 남길 수 있는지 확인합니다.
 * @returns 남길 수 있으면 true, 아니면 false를 반환합니다.
 */
export function isLogEnabled(level: ActiveLogLevel): boolean {
    const current = useSettingsStore.getState().logLevel;
    return LOG_LEVEL_ORDER.indexOf(current) >= LOG_LEVEL_ORDER.indexOf(level);
}

/** "error" 단계의 로그를 남깁니다. 조회 실패와 요청 중지에 씁니다. */
export function logError(message: string, ...details: unknown[]): void {
    if (isLogEnabled("error")) {
        console.error(LOG_PREFIX, message, ...details);
    }
}

/**
 * "info" 단계의 로그를 key당 한 번만 남깁니다.
 * key는 실제로 출력했을 때만 기억하므로, 단계를 나중에 올리면 그때 다시 남깁니다.
 */
export function logInfoOnce(key: string, message: string): void {
    if (!isLogEnabled("info") || loggedKeys.has(key)) {
        return;
    }

    loggedKeys.add(key);
    console.info(LOG_PREFIX, message);
}

/** "debug" 단계의 로그를 남깁니다. Chrome은 console.debug를 기본으로 숨기므로 console.log를 씁니다. */
export function logDebug(message: string, ...details: unknown[]): void {
    if (isLogEnabled("debug")) {
        console.log(LOG_PREFIX, message, ...details);
    }
}
