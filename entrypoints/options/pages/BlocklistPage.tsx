import { PageHeader } from "../PageHeader";

/** 차단 목록 페이지입니다. */
export function BlocklistPage() {
    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="차단 목록"
                description="특정 키워드가 포함된 영상을 가립니다."
            />
        </div>
    );
}
