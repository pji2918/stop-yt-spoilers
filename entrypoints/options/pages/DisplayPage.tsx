import { PageHeader } from "../PageHeader";

/** 표시 설정 페이지입니다. */
export function DisplayPage() {
    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="표시 설정"
                description="표시 방식을 설정합니다."
            />
        </div>
    );
}
