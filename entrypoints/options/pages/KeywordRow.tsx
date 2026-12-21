import { useId, useState } from "react";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useSettingsStore } from "@/utils/settings";
import { summarizeKeyword } from "@/utils/summary";
import type { Keyword } from "@/utils/types";

import { KeywordSettings } from "./KeywordSettings";

interface KeywordRowProps {
    keyword: Keyword;
}

/** 키워드 한 줄의 요약과 삭제 확인, 설정 펼치기를 그립니다. */
export function KeywordRow({ keyword }: KeywordRowProps) {
    const updateKeyword = useSettingsStore((state) => state.updateKeyword);
    const removeKeyword = useSettingsStore((state) => state.removeKeyword);
    const [expanded, setExpanded] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const settingsId = useId();

    return (
        <div>
            <div
                className={`flex select-none justify-center items-center gap-4 p-5 ${confirmingDelete ? "" : "cursor-pointer hover:bg-line/30"}`}
                onClick={() => {
                    if (!confirmingDelete) {
                        setExpanded((value) => !value);
                    }
                }}
            >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-heading truncate">
                        {keyword.text}
                    </span>
                    <span className="text-caption text-muted">
                        {summarizeKeyword(keyword)}
                    </span>
                </div>
                {!confirmingDelete && (
                    <>
                        <button
                            type="button"
                            className="text-label text-muted"
                            aria-label={`${keyword.text} 삭제`}
                            onClick={(event) => {
                                // 행 클릭으로 펼쳐지는 것을 막기 위해 버블링 중단
                                event.stopPropagation();
                                setConfirmingDelete(true);
                            }}
                        >
                            삭제
                        </button>
                        <button
                            type="button"
                            aria-expanded={expanded}
                            aria-controls={settingsId}
                            aria-label={`${keyword.text} 설정 ${expanded ? "접기" : "펼치기"}`}
                            className="flex justify-center items-center"
                        >
                            <Icon name={expanded ? "up" : "down"} />
                        </button>
                    </>
                )}
            </div>
            {confirmingDelete && (
                <div className="flex items-center gap-2 px-5 pb-4">
                    <p className="flex-1 text-body">
                        이 키워드를 삭제하시겠습니까?
                    </p>
                    <Button
                        variant="secondary"
                        onClick={() => setConfirmingDelete(false)}
                    >
                        취소
                    </Button>
                    <Button onClick={() => removeKeyword(keyword.id)}>
                        삭제
                    </Button>
                </div>
            )}
            {expanded && (
                <div id={settingsId}>
                    <KeywordSettings
                        keyword={keyword}
                        onChange={(changes) =>
                            updateKeyword(keyword.id, changes)
                        }
                    />
                </div>
            )}
        </div>
    );
}
