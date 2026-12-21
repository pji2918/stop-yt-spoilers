interface ToggleProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    label: string;
    className?: string;
}

type ToggleTone = "on" | "off" | "disabledOn" | "disabledOff";

const toneClasses: Record<ToggleTone, { track: string; knob: string }> = {
    on: { track: "border-fg bg-fg", knob: "bg-bg" },
    off: { track: "border-fg bg-bg", knob: "bg-fg" },
    disabledOn: { track: "border-muted bg-muted", knob: "bg-bg" },
    disabledOff: { track: "border-muted bg-bg", knob: "bg-muted" },
};

function getToggleTone(checked: boolean, disabled: boolean): ToggleTone {
    if (disabled) {
        return checked ? "disabledOn" : "disabledOff";
    }
    return checked ? "on" : "off";
}

/** 켜짐과 꺼짐을 전환하는 스위치입니다. `label`은 접근성 이름으로 쓰입니다. */
export function Toggle({
    checked,
    onChange,
    disabled = false,
    label,
    className,
}: ToggleProps) {
    const tone = toneClasses[getToggleTone(checked, disabled)];
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative h-6 w-11 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg ${tone.track}${className ? ` ${className}` : ""}`}
        >
            <span
                aria-hidden="true"
                className={`absolute top-0.5 size-4 ${checked ? "left-[22px]" : "left-0.5"} ${tone.knob}`}
            />
        </button>
    );
}
