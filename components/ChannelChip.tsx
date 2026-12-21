import { Icon } from "./Icon";

interface ChannelChipProps {
    name: string;
    onEdit?: () => void;
    onRemove?: () => void;
    className?: string;
}

/**
 * 채널 이름을 담은 칩입니다. `onEdit`가 있으면 이름을 눌러 수정하는 버튼을,
 * `onRemove`가 있으면 삭제 버튼을 함께 그립니다.
 */
export function ChannelChip({
    name,
    onEdit,
    onRemove,
    className,
}: ChannelChipProps) {
    const baseClassName = onEdit
        ? "inline-flex items-center border border-fg text-caption text-fg"
        : "inline-flex items-center gap-2 border border-fg px-3 py-1.5 text-caption text-fg";
    return (
        <div className={`${baseClassName}${className ? ` ${className}` : ""}`}>
            {onEdit ? (
                <button
                    type="button"
                    aria-label={`${name} 수정`}
                    onClick={onEdit}
                    className={`cursor-pointer px-2 py-1.5 ${onRemove ? "pr-1" : "pr-3"}`}
                >
                    {name}
                </button>
            ) : (
                <span>{name}</span>
            )}
            {onRemove && (
                <button
                    type="button"
                    aria-label={`${name} 삭제`}
                    onClick={onRemove}
                    className={`flex justify-center content-center text-center ${
                        onEdit
                            ? "cursor-pointer px-2 py-1.5 hover:bg-line/30"
                            : undefined
                    }`}
                >
                    <Icon name="close" size={14} />
                </button>
            )}
        </div>
    );
}
