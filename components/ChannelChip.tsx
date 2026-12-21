import { Icon } from "./Icon";

interface ChannelChipProps {
    name: string;
    onRemove?: () => void;
    className?: string;
}

/** 채널 이름을 담은 칩입니다. `onRemove`가 있으면 삭제 버튼을 함께 그립니다. */
export function ChannelChip({ name, onRemove, className }: ChannelChipProps) {
    return (
        <div
            className={`inline-flex items-center gap-2 border border-fg px-3 py-1.5 text-caption text-fg${className ? ` ${className}` : ""}`}
        >
            <span>{name}</span>
            {onRemove && (
                <button
                    type="button"
                    aria-label={`${name} 삭제`}
                    onClick={onRemove}
                >
                    <Icon name="close" size={14} />
                </button>
            )}
        </div>
    );
}
