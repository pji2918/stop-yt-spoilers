import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import { TextInput } from "@/components/TextInput";
import { Toggle } from "@/components/Toggle";
import { readApiKey, saveApiKey } from "@/utils/dataApiStorage";
import type { DataApiErrorKind } from "@/utils/dataApiStorage";
import { requestDataConsent } from "@/utils/dataConsent";
import type { CheckApiKeyMessage } from "@/utils/messages";
import { useSettingsStore } from "@/utils/settings";
import { useDataApiError } from "@/utils/useDataApiError";

/** 입력이 멈춘 뒤 키를 저장하기까지 기다리는 시간(밀리초)입니다. */
const KEY_SAVE_DELAY_MS = 1000;

/** 오류 종류별로 입력란 아래에 보일 문구입니다. 여기 없는 오류는 문구를 보이지 않습니다. */
const ERROR_MESSAGES: Partial<Record<DataApiErrorKind, string>> = {
    "invalid-key": "API 키가 올바르지 않습니다.",
    quota: "오늘 사용할 수 있는 한도를 모두 사용했습니다.",
    denied: "YouTube Data API를 사용할 수 없습니다. API 키 설정을 확인해 주세요.",
};

/**
 * background에 저장된 키를 확인하도록 요청합니다. 보내지 못해도 화면은 그대로 둡니다.
 */
async function checkKey(): Promise<void> {
    try {
        await browser.runtime.sendMessage({
            type: "data-api/check-key",
        } satisfies CheckApiKeyMessage);
    } catch {
        // 확장 컨텍스트가 무효화된 경우 등
    }
}

/**
 * 키를 저장하고, 비어 있지 않으면 확인을 요청합니다.
 */
async function persistKey(value: string): Promise<void> {
    await saveApiKey(value);
    if (value.trim() !== "") {
        await checkKey();
    }
}

/** YouTube Data API 사용 설정과 API 키 입력 행입니다. 실험실 페이지에서 씁니다. */
export function DataApiRow() {
    const dataApiEnabled = useSettingsStore((state) => state.dataApiEnabled);
    const setDataApiEnabled = useSettingsStore(
        (state) => state.setDataApiEnabled,
    );
    const error = useDataApiError();
    const [savedKey, setSavedKey] = useState("");
    // undefined이면 입력을 바꾸지 않은 상태
    const [draft, setDraft] = useState<string | undefined>(undefined);
    // 입력했지만 아직 저장하지 않은 키
    // 저장하면 undefined로 되돌림
    const pendingRef = useRef<string | undefined>(undefined);
    const timerRef = useRef<number | undefined>(undefined);
    // 저장과 키 확인이 진행 중인 수
    const [busyCount, setBusyCount] = useState(0);

    // 동의를 철회했으면 켜져 있어도 꺼진 것으로 봄
    const enabled = dataApiEnabled && error !== "no-consent";

    useEffect(() => {
        let cancelled = false;

        async function load() {
            const key = await readApiKey();
            if (!cancelled) {
                setSavedKey(key);
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, []);

    /** 작업이 끝날 때까지 진행 중인 수를 늘려 두고, 끝나면 줄입니다. */
    async function track(task: () => Promise<void>): Promise<void> {
        setBusyCount((count) => count + 1);
        try {
            await task();
        } finally {
            setBusyCount((count) => count - 1);
        }
    }

    /** 저장하지 않은 키가 있으면 지금 저장합니다. 같은 키를 다시 저장하지는 않습니다. */
    function commitPendingKey() {
        const value = pendingRef.current;
        if (value === undefined) {
            return;
        }

        pendingRef.current = undefined;
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;

        const trimmed = value.trim();
        if (trimmed !== savedKey) {
            setSavedKey(trimmed);
            // 저장하는 사이 입력이 더 있었으면 초안을 남김
            void track(() => persistKey(value));
        }
        setDraft((current) => (current === value ? undefined : current));
    }

    /** 사용 설정을 켜거나 끕니다. 켤 때는 먼저 데이터 전송 동의를 받습니다. */
    function handleToggle(checked: boolean) {
        if (!checked) {
            setDataApiEnabled(false);
            return;
        }

        void enableDataApi();
    }

    async function enableDataApi(): Promise<void> {
        // 클릭 처리 중에 바로 불러야 Firefox가 동의 창을 띄움
        const consented = await requestDataConsent();
        if (!consented) {
            return;
        }

        // 켜는 순간부터 확인이 끝날 때까지 이전 오류를 숨김
        await track(async () => {
            setDataApiEnabled(true);
            await checkKey();
        });
    }

    function handleKeyChange(event: ChangeEvent<HTMLInputElement>) {
        const { value } = event.target;
        pendingRef.current = value;
        setDraft(value);
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(
            commitPendingKey,
            KEY_SAVE_DELAY_MS,
        );
    }

    // 입력 중이거나 저장·확인이 진행 중이거나 저장된 키가 없으면 오류 문구를 숨김
    const errorKind =
        enabled && draft === undefined && busyCount === 0 && savedKey !== ""
            ? error
            : null;
    const errorMessage =
        errorKind === null ? undefined : ERROR_MESSAGES[errorKind];

    return (
        <div className="flex flex-col gap-3 border-b border-line p-5">
            <div className="flex items-center gap-4">
                <div className="flex flex-1 flex-col gap-1">
                    <p className="text-label">YouTube Data API 사용</p>
                    <p className="text-caption text-muted">
                        YouTube Data API를 사용하여 정확한 데이터를 불러옵니다.
                        <br />
                        비공식 API 사용이 켜져 있으면 비공식 API를 우선적으로
                        사용합니다.
                    </p>
                    <a
                        href="https://developers.google.com/youtube/data/guides/authentication#prerequisites"
                        target="_blank"
                        rel="noreferrer"
                        className="self-start text-hyperlink text-fg hover:underline"
                    >
                        API 키 발급 가이드 ↗
                    </a>
                    <a
                        href="https://developers.google.com/youtube/data/determine_quota_cost"
                        target="_blank"
                        rel="noreferrer"
                        className="self-start text-hyperlink text-fg hover:underline"
                    >
                        한도 안내 ↗
                    </a>
                </div>
                <Toggle
                    checked={enabled}
                    onChange={handleToggle}
                    label="YouTube Data API 사용"
                />
            </div>
            <TextInput
                type="password"
                placeholder="API 키 입력"
                aria-label="API 키"
                autoComplete="off"
                spellCheck={false}
                disabled={!enabled}
                value={draft ?? savedKey}
                onChange={handleKeyChange}
                onBlur={commitPendingKey}
                error={errorMessage}
            />
        </div>
    );
}
