/**
 * 키워드가 가리는 대상입니다.
 * - "all": 섬네일과 제목을 가립니다. 채널명, 조회수, 업로드일, 길이는 표시됩니다.
 * - "thumbnail": 섬네일만 가립니다.
 */
export type KeywordTarget = "all" | "thumbnail";

/** 업로드 기간의 단위입니다. "month"는 30일로 계산합니다. */
export type PeriodUnit = "day" | "week" | "month";

/** 업로드 기간을 나타냅니다. 예: `{ value: 7, unit: "day" }`는 최근 7일을 의미합니다. */
export interface UploadPeriod {
    /** 기간의 수량입니다. */
    value: number;
    /** 기간의 단위입니다. */
    unit: PeriodUnit;
}

/** 사용자가 등록한 차단 키워드 하나와 그 설정입니다. */
export interface Keyword {
    /** 키워드를 구분하는 고유 값입니다(`crypto.randomUUID`). 수정이나 삭제 대상을 찾을 때 사용하며, 키워드 문자열과는 무관합니다. */
    id: string;
    /** 영상 제목과 해시태그에서 찾을 문자열입니다. 대소문자와 띄어쓰기를 무시하고 비교합니다. */
    text: string;
    /** 가릴 대상입니다. */
    target: KeywordTarget;
    /** 업로드 후 이 기간 이내인 영상만 가립니다. `null`이면 전체 기간에 적용합니다. */
    period: UploadPeriod | null;
    /**
     * 화이트리스트 채널 핸들 목록입니다(예: "@handle").
     * 이 채널의 영상은 키워드가 일치해도 가리지 않습니다. 빈 배열이면 예외가 없습니다.
     */
    channels: string[];
}

/**
 * 콘솔 로그 단계입니다. 뒤 단계는 앞 단계의 로그를 포함합니다.
 * - "off": 로그를 남기지 않습니다.
 * - "error": 조회 실패와 요청 중지를 남깁니다.
 * - "info": 설명 때문에 가린 영상의 ID와 키워드까지 남깁니다.
 * - "debug": 모든 조회 결과까지 남깁니다.
 */
export type LogLevel = "off" | "error" | "info" | "debug";
