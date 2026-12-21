# HANDOFF (2026-12-21)

## 현재 상태

- 1~6단계는 완료됐다. 실제 브라우저 검증은 7단계 이후 일괄 예정.
- 6단계(차단 개수) 완료, 커밋 전. 현재 탭 개수는 content가 응답하고, 누적은 background.ts가 기록한다.
- 4단계(content script, 일반 영상 카드) 완료: 커밋 6f7e92b "feat: add card hiding". 설명 검사 변경은 커밋 53b6b6f.
- 5단계(쇼츠 카드) 완료. 커밋 3bf4911 "feat: add shorts blocking".
- 정적 검증(2026-12-21, 6단계 후): compile·lint 통과, test 38/38 통과, build:firefox 통과. 실제 유튜브 DOM·CSS 검증은 미실시.
- 디자인 확정. Figma: https://www.figma.com/design/nS7jh69ZtEPoIEWSRSdqdl/stop-yt-spoilers (fileKey nS7jh69ZtEPoIEWSRSdqdl, Page 1 = 0:1)

## 문서 구성

- [구현 계획](docs/handoff/plan.md) — 1~11단계, 다음 작업(7단계)
- [기능 요구사항](docs/handoff/requirements.md) — 요구사항, 확정 결정
- [디자인](docs/handoff/design.md) — 규칙, 토큰, Figma 노드, 화면별 명세
- [유튜브 DOM 조사](docs/handoff/dom-research.md) — 화면별 선택자·표기
- [검증 현황](docs/handoff/verification.md) — 알려진 버그, 미검증 목록, 콘솔 스니펫
- [Data API 사전 확인](docs/handoff/api-notes.md) — 9단계 전에만 읽음

## 다음 단계

7단계(설정 페이지) 구현. 각 단계가 끝나면 사용자 승인을 받는다. 상세는 [구현 계획](docs/handoff/plan.md) 7단계 항목 참고.
