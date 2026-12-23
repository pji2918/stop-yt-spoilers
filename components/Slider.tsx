interface SliderOption<T extends string> {
    value: T;
    label: string;
}

interface SliderProps<T extends string> {
    options: SliderOption<T>[];
    value: T;
    onChange: (value: T) => void;
    label: string;
}

/** 정해진 단계 중 하나를 고르는 슬라이더입니다. 네이티브 range로 동작하며, `label`은 접근성 이름으로 쓰입니다. */
export function Slider<T extends string>({
    options,
    value,
    onChange,
    label,
}: SliderProps<T>) {
    const lastIndex = options.length - 1;
    const selectedIndex = options.findIndex((option) => option.value === value);

    function toPosition(index: number): string {
        return `${(index / lastIndex) * 100}%`;
    }

    function handleIndexChange(index: number) {
        const option = options[index];
        if (option !== undefined) {
            onChange(option.value);
        }
    }

    return (
        <div className="flex w-70 shrink-0 flex-col gap-1">
            <div className="relative mx-5 h-6">
                {/* 단계 글자도 눌리도록 글자까지 덮음 */}
                <input
                    type="range"
                    min={0}
                    max={lastIndex}
                    step={1}
                    value={selectedIndex}
                    onChange={(event) =>
                        handleIndexChange(event.target.valueAsNumber)
                    }
                    aria-label={label}
                    aria-valuetext={options[selectedIndex]?.label}
                    className="peer absolute top-0 -left-5 z-10 h-12 w-70 cursor-pointer opacity-0"
                />
                <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-2.5 h-1 bg-line"
                />
                <span
                    aria-hidden="true"
                    className="absolute top-2.5 left-0 h-1 bg-fg"
                    style={{ width: toPosition(selectedIndex) }}
                />
                {options.map((option, index) => (
                    <span
                        key={option.value}
                        aria-hidden="true"
                        className="absolute top-1.5 h-3 w-0.5 -translate-x-1/2 bg-fg"
                        style={{ left: toPosition(index) }}
                    />
                ))}
                <span
                    aria-hidden="true"
                    className="absolute top-1 size-4 -translate-x-1/2 bg-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-fg"
                    style={{ left: toPosition(selectedIndex) }}
                />
            </div>
            <div
                aria-hidden="true"
                className="flex justify-between text-center text-caption"
            >
                {options.map((option) => (
                    <span
                        key={option.value}
                        className={`w-10 ${option.value === value ? "text-fg" : "text-muted"}`}
                    >
                        {option.label}
                    </span>
                ))}
            </div>
        </div>
    );
}
