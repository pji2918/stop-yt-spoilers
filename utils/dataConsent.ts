/**
 * 데이터 전송 동의를 요청하고 확인할 때 쓰는 권한 항목입니다. 브라우저 타입에는 data_collection이 없으므로 변수로 넘깁니다.
 */
const DATA_CONSENT = {
    permissions: [],
    data_collection: ["websiteContent"],
};

/**
 * 데이터 전송 동의를 요청합니다. Firefox에서만 동의 창을 띄우고, 다른 브라우저는 동의한 것으로 봅니다.
 * 사용자 클릭을 처리하는 중에 바로 불러야 하므로 호출하기 전에 다른 await를 쓰지 않습니다.
 * @returns 동의했으면 true를 반환합니다.
 */
export function requestDataConsent(): Promise<boolean> {
    if (!import.meta.env.FIREFOX) {
        return Promise.resolve(true);
    }

    return browser.permissions.request(DATA_CONSENT);
}

/**
 * 데이터 전송에 동의했는지 확인합니다. Firefox에서만 브라우저에 저장된 동의를 확인하고, 다른 브라우저는 동의한 것으로 봅니다.
 * @returns 동의했으면 true를 반환합니다.
 */
export function hasDataConsent(): Promise<boolean> {
    if (!import.meta.env.FIREFOX) {
        return Promise.resolve(true);
    }

    return browser.permissions.contains(DATA_CONSENT);
}
