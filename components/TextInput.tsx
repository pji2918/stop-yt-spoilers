import { useId } from "react";
import type { ComponentProps } from "react";

interface TextInputProps extends ComponentProps<"input"> {
    error?: string;
}

/** 오류 문구를 함께 표시할 수 있는 텍스트 입력창입니다. 폭은 `className`으로 지정합니다. */
export function TextInput({ error, className, id, ...rest }: TextInputProps) {
    const reactId = useId();
    const inputId = id ?? reactId;
    const errorId = `${reactId}-error`;
    const hasError = error !== undefined;
    return (
        <div className={className}>
            <input
                id={inputId}
                aria-invalid={hasError}
                aria-describedby={hasError ? errorId : undefined}
                className={`w-full bg-bg text-body text-fg placeholder:text-muted disabled:cursor-not-allowed disabled:border-muted disabled:text-muted ${hasError ? "border-2 border-error px-[13px] py-[9px]" : "border border-fg px-3.5 py-2.5"}`}
                {...rest}
            />
            {hasError && (
                <p
                    role="alert"
                    id={errorId}
                    className="mt-1 text-caption text-error"
                >
                    {error}
                </p>
            )}
        </div>
    );
}
