import { Toggle } from "@/components/Toggle";
import { useSettingsStore } from "@/utils/settings";

import { PageHeader } from "../PageHeader";

/** 표시 설정 페이지입니다. */
export function DisplayPage() {
    const revealOnHover = useSettingsStore((state) => state.revealOnHover);
    const setRevealOnHover = useSettingsStore(
        (state) => state.setRevealOnHover,
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="표시 설정"
                description="표시 방식을 설정합니다."
            />
            <div className="border-t border-line">
                <div className="flex items-center gap-4 border-b border-line p-5">
                    <div className="flex flex-1 flex-col gap-1">
                        <p className="text-label">마우스를 올려서 보기</p>
                        <p className="text-caption text-muted">
                            가려진 영상에 마우스를 올리면 잠시 가림을 해제할 수
                            있습니다.
                        </p>
                    </div>
                    <Toggle
                        checked={revealOnHover}
                        onChange={setRevealOnHover}
                        label="마우스를 올려서 보기"
                    />
                </div>
            </div>
        </div>
    );
}
