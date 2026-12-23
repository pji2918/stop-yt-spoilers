import { watchStorage } from "./storage";

/** YouTube Data API 키를 저장하는 storage.local 키입니다. settings와 따로 둡니다. */
const API_KEY_ITEM = "dataApiKey";

/** Data API 조회를 멈춘 상태를 저장하는 storage.local 키입니다. */
const STATUS_ITEM = "dataApiStatus";

/** Data API 조회를 멈추게 한 오류의 종류입니다. 잘못된 키, 한도 초과, 그 밖의 거부, 네트워크·서버 오류, 데이터 전송 동의 없음입니다. */
export type DataApiErrorKind =
    "invalid-key" | "quota" | "denied" | "network" | "no-consent";

/** 저장된 중지 상태입니다. */
export interface DataApiStatus {
    /** 조회를 멈추게 한 오류의 종류입니다. */
    error: DataApiErrorKind;
    /** 조회를 다시 보낼 수 있는 시각(epoch 밀리초)입니다. null이면 키가 바뀌거나, 다시 확인하거나, 데이터 전송 동의를 다시 받을 때까지 멈춥니다. */
    retryAt: number | null;
}

/**
 * 값이 오류 종류인지 검사합니다.
 * @returns 오류 종류이면 true를 반환합니다.
 */
export function isDataApiErrorKind(value: unknown): value is DataApiErrorKind {
    return (
        value === "invalid-key" ||
        value === "quota" ||
        value === "denied" ||
        value === "network" ||
        value === "no-consent"
    );
}

/**
 * 저장소에서 읽은 값이 중지 상태 형식인지 검사합니다.
 * @returns 중지 상태 형식이면 true를 반환합니다.
 */
function isDataApiStatus(value: unknown): value is DataApiStatus {
    return (
        typeof value === "object" &&
        value !== null &&
        "error" in value &&
        isDataApiErrorKind(value.error) &&
        "retryAt" in value &&
        (value.retryAt === null || typeof value.retryAt === "number")
    );
}

/**
 * 저장된 Data API 키를 읽습니다.
 * @returns 저장된 키입니다. 없거나 문자열이 아니면 빈 문자열을 반환합니다.
 */
export async function readApiKey(): Promise<string> {
    const result = await browser.storage.local.get(API_KEY_ITEM);
    const value: unknown = result[API_KEY_ITEM];
    return typeof value === "string" ? value : "";
}

/**
 * Data API 키를 저장합니다. 앞뒤 공백을 지우고 저장하며, 이전 키의 중지 상태는 지웁니다.
 */
export async function saveApiKey(apiKey: string): Promise<void> {
    await browser.storage.local.set({ [API_KEY_ITEM]: apiKey.trim() });
    await clearDataApiStatus();
}

/**
 * 저장된 중지 상태를 읽습니다.
 * @returns 중지 상태입니다. 없거나 형식이 맞지 않으면 null을 반환합니다.
 */
export async function readDataApiStatus(): Promise<DataApiStatus | null> {
    const result = await browser.storage.local.get(STATUS_ITEM);
    const value: unknown = result[STATUS_ITEM];
    return isDataApiStatus(value) ? value : null;
}

/** 중지 상태를 저장합니다. */
export async function saveDataApiStatus(status: DataApiStatus): Promise<void> {
    await browser.storage.local.set({ [STATUS_ITEM]: status });
}

/** 저장된 중지 상태를 지웁니다. */
export async function clearDataApiStatus(): Promise<void> {
    await browser.storage.local.remove(STATUS_ITEM);
}

/**
 * 키나 중지 상태가 다른 확장 컨텍스트에서 바뀌면 onChange를 호출합니다.
 * @returns 호출하면 두 항목의 리스너를 모두 해제하는 함수입니다.
 */
export function watchDataApi(onChange: () => void): () => void {
    const stopWatchingKey = watchStorage(API_KEY_ITEM, onChange);
    const stopWatchingStatus = watchStorage(STATUS_ITEM, onChange);
    return () => {
        stopWatchingKey();
        stopWatchingStatus();
    };
}
