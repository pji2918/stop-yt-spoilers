import { NavLink } from "react-router";

import { Icon, type IconName } from "@/components/Icon";

interface DrawerTab {
    path: string;
    label: string;
    icon?: IconName;
}

const tabs: DrawerTab[] = [
    { path: "/blocklist", label: "차단 목록", icon: "list" },
    { path: "/display", label: "표시 설정", icon: "visibility" },
    { path: "/experimental", label: "실험실" },
    { path: "/about", label: "정보", icon: "info" },
];

interface DrawerProps {
    collapsed: boolean;
    onToggle: () => void;
}

/** 설정 페이지를 전환하는 왼쪽 서랍 메뉴입니다. 펼치기와 접기를 지원합니다. */
export function Drawer({ collapsed, onToggle }: DrawerProps) {
    return (
        <nav
            aria-label="설정 메뉴"
            className={`h-full shrink-0 border-r border-line ${collapsed ? "w-16" : "w-70"}`}
        >
            <button
                type="button"
                onClick={onToggle}
                aria-label={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
                aria-expanded={!collapsed}
                className={`w-full flex items-center ${collapsed ? "px-[22px] py-5" : "gap-3 p-5"}`}
            >
                <Icon name="menu" />
                {!collapsed && (
                    <span className="text-heading">Stop YT Spoilers</span>
                )}
            </button>
            <ul>
                {tabs.map((tab) => (
                    <li key={tab.path}>
                        <NavLink
                            to={tab.path}
                            className={({ isActive }) =>
                                `${collapsed ? "flex items-center p-3.5" : "flex items-center gap-3 px-5 py-3.5 text-label"} ${isActive ? "bg-fg text-bg" : "text-fg"}`
                            }
                        >
                            {tab.icon ? (
                                <Icon name={tab.icon} />
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="flex size-5 shrink-0 items-center justify-center text-label"
                                >
                                    실
                                </span>
                            )}
                            <span className={collapsed ? "sr-only" : undefined}>
                                {tab.label}
                            </span>
                        </NavLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
