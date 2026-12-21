import type { ReactNode } from "react";

import { PageHeader } from "../PageHeader";

interface InfoRowProps {
    label: string;
    children: ReactNode;
}

/** 정보 목록의 한 줄로, 왼쪽에 라벨과 오른쪽에 값을 그립니다. */
function InfoRow({ label, children }: InfoRowProps) {
    return (
        <div className="flex gap-4 border-b border-line px-5 py-4">
            <dt className="w-40 shrink-0 text-body text-muted">{label}</dt>
            <dd className="min-w-0 flex-1 text-body">{children}</dd>
        </div>
    );
}

/** 정보 페이지입니다. */
export function AboutPage() {
    const version = browser.runtime.getManifest().version;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title="정보" />
            <div>
                <dl className="border-t border-line">
                    <InfoRow label="이름">Stop YT Spoilers</InfoRow>
                    <InfoRow label="버전">{version}</InfoRow>
                    <InfoRow label="설명">
                        키워드로 스포일러 영상을 가립니다.
                    </InfoRow>
                    <InfoRow label="GitHub">
                        <a
                            href="https://github.com/pji2918/stop-yt-spoilers"
                            target="_blank"
                            rel="noreferrer"
                            className="text-inherit hover:underline"
                        >
                            저장소 열기 ↗
                        </a>
                    </InfoRow>
                    <InfoRow label="라이선스">MIT</InfoRow>
                </dl>
                <p className="border-b border-line p-5 text-center text-body">
                    해당 프로젝트는 Google과 연관되지 않았습니다.
                </p>
            </div>
        </div>
    );
}
