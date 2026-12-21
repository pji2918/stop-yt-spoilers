import { Button } from "@/components/Button";
import { Toggle } from "@/components/Toggle";
import { getPopupState } from "@/utils/popupState";
import type { PopupState } from "@/utils/popupState";
import { useSettingsStore } from "@/utils/settings";
import { useSettingsHydrated } from "@/utils/useSettingsHydrated";
import { useTabCount } from "@/utils/useTabCount";
import { useTotalCount } from "@/utils/useTotalCount";

interface CountItemProps {
    label: string;
    value: number;
}

/** 라벨과 숫자를 세로로 가운데 정렬해 보여 줍니다. */
function CountItem({ label, value }: CountItemProps) {
    return (
        <div className="flex flex-1 flex-col items-center">
            <p className="text-caption text-muted">{label}</p>
            <p className="text-title">{value.toLocaleString()}</p>
        </div>
    );
}

interface CountAreaProps {
    state: PopupState | undefined;
    tabCount: number | null | undefined;
    total: number | undefined;
}

/** 팝업 상태에 따라 차단 개수 영역의 내용을 바꿉니다. 조회 중에는 빈 영역입니다. */
function CountArea({ state, tabCount, total }: CountAreaProps) {
    if (state === "notYoutube") {
        return (
            <div className="flex h-full items-center justify-center">
                <p className="text-body text-muted">
                    유튜브 페이지가 아닙니다.
                </p>
            </div>
        );
    }

    if (state === "noKeywords") {
        return (
            <div className="flex h-full flex-col items-center justify-center">
                <p className="text-label">차단한 키워드가 없습니다.</p>
                <p className="text-caption text-muted">
                    설정에서 키워드를 추가해 주세요.
                </p>
            </div>
        );
    }

    if (state === "default") {
        return (
            <div className="flex h-full flex-col items-center pt-[35px]">
                <p className="text-label">차단된 영상</p>
                <div className="mt-[14px] flex w-full px-5">
                    <CountItem label="현재 탭" value={tabCount ?? 0} />
                    <CountItem label="누적" value={total ?? 0} />
                </div>
            </div>
        );
    }

    return null;
}

/** 팝업 본문입니다. 설정 저장소를 읽은 뒤에 그립니다. */
function App() {
    const hydrated = useSettingsHydrated();
    const enabled = useSettingsStore((state) => state.enabled);
    const setEnabled = useSettingsStore((state) => state.setEnabled);
    const revealOnHover = useSettingsStore((state) => state.revealOnHover);
    const setRevealOnHover = useSettingsStore(
        (state) => state.setRevealOnHover,
    );
    const keywordCount = useSettingsStore((state) => state.keywords.length);
    const tabCount = useTabCount();
    const total = useTotalCount();

    if (!hydrated) {
        return null;
    }

    // 조회 중에는 상태를 정하지 않습니다.
    const state =
        tabCount === undefined
            ? undefined
            : getPopupState(keywordCount, tabCount);

    return (
        <div className="flex h-120 w-90 flex-col">
            <header className="flex h-14 items-center justify-between border-b border-line px-5">
                <h1 className="text-heading">Stop YT Spoilers</h1>
                <Toggle
                    checked={enabled}
                    onChange={setEnabled}
                    disabled={state === "noKeywords"}
                    label="전체 켜기/끄기"
                />
            </header>

            <section className="h-43 border-b border-line">
                <CountArea state={state} tabCount={tabCount} total={total} />
            </section>

            <div className="flex h-16 items-center justify-between px-5">
                <p className="text-label">마우스를 올려서 보기</p>
                <Toggle
                    checked={revealOnHover}
                    onChange={setRevealOnHover}
                    label="마우스를 올려서 보기"
                />
            </div>

            <div className="flex-1" />

            <footer className="p-5">
                <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                        void browser.runtime
                            .openOptionsPage()
                            .then(() => window.close());
                    }}
                >
                    설정 열기
                </Button>
            </footer>
        </div>
    );
}

export default App;
