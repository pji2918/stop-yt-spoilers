import { PageHeader } from "../PageHeader";

/** 실험실 페이지입니다. */
export function ExperimentalPage() {
    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="실험실"
                description="아직 실험 중인 기능입니다."
            />
        </div>
    );
}
