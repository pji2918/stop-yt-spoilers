import { useRef, useState } from "react";
import type { SubmitEvent } from "react";

import { Button } from "@/components/Button";
import { ChannelChip } from "@/components/ChannelChip";
import { SegmentedControl } from "@/components/SegmentedControl";
import { TextInput } from "@/components/TextInput";
import { PERIOD_UNIT_LABELS } from "@/utils/summary";
import type { Keyword, KeywordTarget, PeriodUnit } from "@/utils/types";
import { validateChannelHandle } from "@/utils/validation";

interface KeywordSettingsProps {
    keyword: Keyword;
    onChange: (changes: Partial<Omit<Keyword, "id">>) => void;
}

const TARGET_OPTIONS: { value: KeywordTarget; label: string }[] = [
    { value: "all", label: "전체" },
    { value: "thumbnail", label: "섬네일만" },
];

const PERIOD_UNIT_OPTIONS: { value: PeriodUnit; label: string }[] = (
    Object.keys(PERIOD_UNIT_LABELS) as PeriodUnit[]
).map((unit) => ({ value: unit, label: PERIOD_UNIT_LABELS[unit] }));

/** 키워드 하나의 대상, 업로드 기간, 예외 채널 설정을 편집합니다. */
export function KeywordSettings({ keyword, onChange }: KeywordSettingsProps) {
    const [channelInput, setChannelInput] = useState("");
    const [channelError, setChannelError] = useState<string>();
    const [editingHandle, setEditingHandle] = useState<string | null>(null);
    const [editValue, setEditValue] = useState("");
    const [editError, setEditError] = useState<string>();
    const skipBlurRef = useRef(false);

    function handlePeriodValueChange(raw: string) {
        if (raw === "") {
            onChange({ period: null });
            return;
        }
        if (/^[1-9]\d*$/.test(raw)) {
            onChange({
                period: {
                    value: Number(raw),
                    unit: keyword.period?.unit ?? "day",
                },
            });
        }
    }

    function handlePeriodUnitChange(unit: PeriodUnit) {
        if (keyword.period === null) {
            return;
        }
        onChange({ period: { value: keyword.period.value, unit } });
    }

    function handleChannelInputChange(value: string) {
        setChannelInput(value);
        setChannelError(undefined);
    }

    function handleChannelSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const result = validateChannelHandle(channelInput, keyword.channels);
        if (!result.ok) {
            if (result.error !== undefined) {
                setChannelError(result.error);
            }
            return;
        }
        onChange({ channels: [...keyword.channels, result.value] });
        setChannelInput("");
        setChannelError(undefined);
    }

    function startEdit(handle: string) {
        skipBlurRef.current = false;
        setEditingHandle(handle);
        setEditValue(handle);
        setEditError(undefined);
    }

    function closeEdit() {
        setEditingHandle(null);
        setEditValue("");
        setEditError(undefined);
    }

    function commitEdit(source: "enter" | "blur") {
        if (editingHandle === null) {
            return;
        }
        if (editValue.trim() === editingHandle) {
            closeEdit();
            return;
        }
        const result = validateChannelHandle(
            editValue,
            keyword.channels.filter((channel) => channel !== editingHandle),
        );
        if (!result.ok) {
            if (source === "blur") {
                closeEdit();
            } else if (result.error !== undefined) {
                setEditError(result.error);
            }
            return;
        }
        onChange({
            channels: keyword.channels.map((channel) =>
                channel === editingHandle ? result.value : channel,
            ),
        });
        closeEdit();
    }

    function cancelEdit() {
        skipBlurRef.current = true;
        closeEdit();
    }

    const isEditingValid =
        editingHandle !== null && keyword.channels.includes(editingHandle);

    return (
        <div className="flex flex-col gap-6 px-5 pb-6">
            <div className="flex flex-col gap-2">
                <p className="text-label">가릴 대상</p>
                <SegmentedControl
                    options={TARGET_OPTIONS}
                    value={keyword.target}
                    onChange={(target) => onChange({ target })}
                    label="가릴 대상"
                />
            </div>

            <div className="flex flex-col gap-2">
                <p className="text-label">업로드 기간</p>
                <p className="text-caption text-muted">
                    최근 이 기간 안에 업로드된 영상만 가립니다. 비워 두면 기간
                    상관 없이 모든 영상을 가립니다.
                </p>
                <div className="flex items-center gap-3">
                    <TextInput
                        className="w-24"
                        inputMode="numeric"
                        aria-label="업로드 기간 숫자"
                        value={
                            keyword.period === null
                                ? ""
                                : String(keyword.period.value)
                        }
                        onChange={(event) =>
                            handlePeriodValueChange(event.target.value)
                        }
                    />
                    <SegmentedControl
                        options={PERIOD_UNIT_OPTIONS}
                        value={keyword.period?.unit ?? "day"}
                        onChange={handlePeriodUnitChange}
                        label="업로드 기간 단위"
                        disabled={keyword.period === null}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-2">
                <p className="text-label">채널 화이트리스트</p>
                <p className="text-caption text-muted">
                    아래 채널의 영상은 제외합니다.
                </p>
                {keyword.channels.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {keyword.channels.map((handle) =>
                            isEditingValid && handle === editingHandle ? (
                                <TextInput
                                    key={handle}
                                    className="w-56"
                                    aria-label="채널 핸들 수정"
                                    autoFocus
                                    value={editValue}
                                    onChange={(event) => {
                                        setEditValue(event.target.value);
                                        setEditError(undefined);
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            commitEdit("enter");
                                        } else if (event.key === "Escape") {
                                            event.preventDefault();
                                            cancelEdit();
                                        }
                                    }}
                                    onBlur={() => {
                                        if (skipBlurRef.current) {
                                            skipBlurRef.current = false;
                                            return;
                                        }
                                        commitEdit("blur");
                                    }}
                                />
                            ) : (
                                <ChannelChip
                                    key={handle}
                                    name={handle}
                                    onEdit={() => startEdit(handle)}
                                    onRemove={() =>
                                        onChange({
                                            channels: keyword.channels.filter(
                                                (channel) => channel !== handle,
                                            ),
                                        })
                                    }
                                />
                            ),
                        )}
                    </div>
                )}
                {editError !== undefined && (
                    <p role="alert" className="text-caption text-error">
                        {editError}
                    </p>
                )}
                <form className="flex flex-col" onSubmit={handleChannelSubmit}>
                    <div className="flex items-start gap-2">
                        <TextInput
                            className="w-80"
                            placeholder="@핸들"
                            aria-label="채널 핸들"
                            value={channelInput}
                            onChange={(event) =>
                                handleChannelInputChange(event.target.value)
                            }
                            error={channelError}
                        />
                        <Button variant="secondary" type="submit">
                            채널 추가
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
