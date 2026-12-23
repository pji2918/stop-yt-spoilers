import { Slider } from "@/components/Slider";
import { Toggle } from "@/components/Toggle";
import { useSettingsStore } from "@/utils/settings";
import type { LogLevel } from "@/utils/types";

import { PageHeader } from "../PageHeader";

import { DataApiRow } from "./DataApiRow";

const LOG_LEVEL_OPTIONS: { value: LogLevel; label: string }[] = [
    { value: "off", label: "꺼짐" },
    { value: "error", label: "오류" },
    { value: "info", label: "정보" },
    { value: "debug", label: "디버그" },
];

/** 실험실 페이지입니다. */
export function ExperimentalPage() {
    const unofficialApiEnabled = useSettingsStore(
        (state) => state.unofficialApiEnabled,
    );
    const setUnofficialApiEnabled = useSettingsStore(
        (state) => state.setUnofficialApiEnabled,
    );
    const logLevel = useSettingsStore((state) => state.logLevel);
    const setLogLevel = useSettingsStore((state) => state.setLogLevel);

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="실험실"
                description="아직 실험 중인 기능입니다."
            />
            <div className="border-t border-line">
                <div className="flex items-center gap-4 border-b border-line p-5">
                    <div className="flex flex-1 flex-col gap-1">
                        <p className="text-label">비공식 API 사용</p>
                        <p className="text-caption text-muted">
                            화면에 보이지 않는 설명과 해시태그도 유튜브에서
                            불러와 검사합니다.
                            <br />
                            비공식 API를 사용하므로 제대로 작동하지 않을 수
                            있습니다.
                        </p>
                    </div>
                    <Toggle
                        checked={unofficialApiEnabled}
                        onChange={setUnofficialApiEnabled}
                        label="비공식 API 사용"
                    />
                </div>
                <DataApiRow />
                <div className="flex flex-wrap items-center gap-4 border-b border-line p-5">
                    <div className="flex min-w-60 flex-1 flex-col gap-1">
                        <p className="text-label">콘솔 로그</p>
                        <p className="text-caption text-muted">
                            브라우저 콘솔에 동작 로그를 남깁니다. 오류는
                            불러오기 실패만, 정보는 설명 때문에 가린 영상까지,
                            디버그는 모든 불러오기까지 기록합니다.
                        </p>
                    </div>
                    <Slider
                        options={LOG_LEVEL_OPTIONS}
                        value={logLevel}
                        onChange={setLogLevel}
                        label="콘솔 로그"
                    />
                </div>
            </div>
        </div>
    );
}
