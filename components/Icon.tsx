import closeSvg from "../assets/icons/close.svg?raw";
import downSvg from "../assets/icons/down.svg?raw";
import infoSvg from "../assets/icons/info.svg?raw";
import listSvg from "../assets/icons/list.svg?raw";
import menuSvg from "../assets/icons/menu.svg?raw";
import scienceSvg from "../assets/icons/science.svg?raw";
import upSvg from "../assets/icons/up.svg?raw";
import visibilitySvg from "../assets/icons/visibility.svg?raw";

export type IconName =
    | "menu"
    | "list"
    | "visibility"
    | "science"
    | "info"
    | "down"
    | "up"
    | "close";

/** SVG 원문을 CSS mask-image에 쓸 수 있는 url() 값으로 바꿉니다. */
function toMaskImage(svg: string): string {
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const maskImages: Record<IconName, string> = {
    menu: toMaskImage(menuSvg),
    list: toMaskImage(listSvg),
    visibility: toMaskImage(visibilitySvg),
    science: toMaskImage(scienceSvg),
    info: toMaskImage(infoSvg),
    down: toMaskImage(downSvg),
    up: toMaskImage(upSvg),
    close: toMaskImage(closeSvg),
};

interface IconProps {
    name: IconName;
    size?: number;
    className?: string;
}

/** 단색 SVG 아이콘을 마스크로 그립니다. 색은 글자색을 따릅니다. */
export function Icon({ name, size = 20, className }: IconProps) {
    const mask = maskImages[name];
    return (
        <span
            aria-hidden="true"
            className={["inline-block shrink-0 bg-current", className]
                .filter(Boolean)
                .join(" ")}
            style={{
                width: size,
                height: size,
                maskImage: mask,
                WebkitMaskImage: mask,
                maskSize: "100% 100%",
                maskRepeat: "no-repeat",
            }}
        />
    );
}
