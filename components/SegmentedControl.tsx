import { useId } from "react";

interface SegmentedOption<T extends string> {
    value: T;
    label: string;
}

interface SegmentedControlProps<T extends string> {
    options: SegmentedOption<T>[];
    value: T;
    onChange: (value: T) => void;
    label: string;
    className?: string;
    disabled?: boolean;
}

/** 하나만 선택할 수 있는 세그먼트 버튼 묶음입니다. 네이티브 라디오로 동작합니다. */
export function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
    label,
    className,
    disabled,
}: SegmentedControlProps<T>) {
    const groupId = useId();
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={`inline-flex${className ? ` ${className}` : ""}`}
        >
            {options.map((option) => (
                <label
                    key={option.value}
                    className={`relative -ml-px ${disabled ? "cursor-not-allowed" : "cursor-pointer"} first:ml-0`}
                >
                    <input
                        type="radio"
                        name={groupId}
                        value={option.value}
                        className="peer sr-only"
                        checked={option.value === value}
                        disabled={disabled}
                        onChange={() => onChange(option.value)}
                    />
                    <span className="block border border-fg bg-bg px-5 py-2.5 text-label text-fg peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-fg peer-disabled:border-muted peer-disabled:text-muted peer-disabled:peer-checked:bg-muted peer-disabled:peer-checked:text-bg">
                        {option.label}
                    </span>
                </label>
            ))}
        </div>
    );
}
