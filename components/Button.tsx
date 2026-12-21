import type { ComponentProps } from "react";

interface ButtonProps extends ComponentProps<"button"> {
    variant?: "primary" | "secondary";
}

/** 테두리가 있는 버튼입니다. `primary`는 채워진 배경을, `secondary`는 빈 배경을 씁니다. */
export function Button({
    variant = "primary",
    className,
    type = "button",
    ...rest
}: ButtonProps) {
    const variantClass =
        variant === "primary"
            ? "bg-fg text-bg disabled:border-muted disabled:bg-muted"
            : "bg-bg text-fg disabled:border-muted disabled:text-muted";
    return (
        <button
            type={type}
            className={`border border-fg px-5 py-2.5 text-label whitespace-nowrap ${variantClass}${className ? ` ${className}` : ""}`}
            {...rest}
        />
    );
}
