interface PageHeaderProps {
    title: string;
    description?: string;
}

/** 설정 페이지 상단의 제목과 선택적 설명을 그립니다. */
export function PageHeader({ title, description }: PageHeaderProps) {
    return (
        <header className="flex flex-col gap-1">
            <h1 className="text-title">{title}</h1>
            {description && (
                <p className="text-body text-muted">{description}</p>
            )}
        </header>
    );
}
