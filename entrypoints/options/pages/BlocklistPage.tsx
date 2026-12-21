import { useState } from "react";
import type { SubmitEvent } from "react";

import { Button } from "@/components/Button";
import { TextInput } from "@/components/TextInput";
import { useSettingsStore } from "@/utils/settings";
import { validateKeywordText } from "@/utils/validation";

import { PageHeader } from "../PageHeader";
import { KeywordRow } from "./KeywordRow";

/** 차단 목록 페이지입니다. */
export function BlocklistPage() {
    const keywords = useSettingsStore((state) => state.keywords);
    const addKeyword = useSettingsStore((state) => state.addKeyword);
    const [input, setInput] = useState("");
    const [error, setError] = useState<string>();

    function handleInputChange(value: string) {
        setInput(value);
        setError(undefined);
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const result = validateKeywordText(input, keywords);
        if (!result.ok) {
            if (result.error !== undefined) {
                setError(result.error);
            }
            return;
        }
        addKeyword(result.value);
        setInput("");
        setError(undefined);
    }

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="차단 목록"
                description="특정 키워드가 포함된 영상을 가립니다."
            />
            <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
                <div className="flex items-start gap-2">
                    <TextInput
                        className="flex-1"
                        placeholder="차단할 키워드 입력"
                        aria-label="차단할 키워드"
                        value={input}
                        onChange={(event) =>
                            handleInputChange(event.target.value)
                        }
                        error={error}
                    />
                    <Button type="submit">추가</Button>
                </div>
            </form>
            {keywords.length === 0 ? (
                <div className="flex flex-col items-center gap-1 border-y border-line py-14">
                    <p className="text-label">차단한 키워드가 없습니다.</p>
                    <p className="text-caption text-muted">
                        위 입력창에 키워드를 입력해서 시작하세요.
                    </p>
                </div>
            ) : (
                <ul className="border-t border-line">
                    {keywords.map((keyword) => (
                        <li key={keyword.id} className="border-b border-line">
                            <KeywordRow keyword={keyword} />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
