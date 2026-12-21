# HANDOFF (2026-12-21)

## 현재 상태

- 1~6단계는 완료됐다. 실제 브라우저 검증은 7단계 이후 일괄 예정.
- 6단계(차단 개수) 완료: 커밋 0097a02 "feat: add blocked video count". 현재 탭 개수는 content가 응답하고, 누적은 background.ts가 기록한다.
- 4단계(content script, 일반 영상 카드) 완료: 커밋 6f7e92b "feat: add card hiding". 설명 검사 변경은 커밋 53b6b6f.
- 5단계(쇼츠 카드) 완료. 커밋 3bf4911 "feat: add shorts blocking".
- 7a단계(설정 페이지 기반) 완료: 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`: Button, TextInput, Toggle, SegmentedControl, ChannelChip, Icon), 서랍(`entrypoints/options/Drawer.tsx`), HashRouter 라우팅, 빈 페이지 틀(차단 목록·표시 설정·실험실·정보). 옵션 페이지는 탭에서 열린다(`manifest.open_in_tab`). 사용자가 Firefox에서 아이콘 렌더링을 확인했다.
- 실험실 탭 아이콘은 Figma에 없어 임시로 "실" 글자를 쓴다. 아이콘 결정은 미정.
- 정적 검증(2026-12-21, 7a 후): compile·lint 통과, fmt 변경 없음, test 38/38 통과. 아이콘 E2E(Chromium) 통과. 실제 유튜브 DOM·CSS 검증은 미실시.
- E2E는 Playwright로 실행한다. 확장 E2E는 Chromium 영구 컨텍스트로 `.output/chrome-mv3`를 로드한다(`e2e/fixtures.ts`, `e2e/options-icons.spec.ts`). Firefox 확장은 Playwright로 올릴 수 없어 확장 테스트에 쓰지 않는다. 이 환경에서는 Chromium 기동에 샌드박스 해제가 필요했다. 실행 예: `pnpm build` 후 `pnpm exec playwright test e2e/options-icons.spec.ts --project=chromium`. `playwright.config.ts`의 firefox 프로젝트 정리와 템플릿 `e2e/example.spec.ts` 삭제는 7단계 끝에 정리한다.
- 디자인 확정. Figma: https://www.figma.com/design/nS7jh69ZtEPoIEWSRSdqdl/stop-yt-spoilers (fileKey nS7jh69ZtEPoIEWSRSdqdl, Page 1 = 0:1)

## 문서 구성

- [구현 계획](docs/handoff/plan.md) — 1~11단계, 다음 작업(7단계)
- [기능 요구사항](docs/handoff/requirements.md) — 요구사항, 확정 결정
- [디자인](docs/handoff/design.md) — 규칙, 토큰, Figma 노드, 화면별 명세
- [유튜브 DOM 조사](docs/handoff/dom-research.md) — 화면별 선택자·표기
- [검증 현황](docs/handoff/verification.md) — 알려진 버그, 미검증 목록, 콘솔 스니펫
- [Data API 사전 확인](docs/handoff/api-notes.md) — 9단계 전에만 읽음

## 다음 단계

7단계(설정 페이지)는 하위 단계로 나눠 진행하며, 하위 단계마다 사용자 승인을 받는다. 상세는 [구현 계획](docs/handoff/plan.md) 7단계 항목 참고.

- 7b: 차단 목록 화면(키워드 행, 펼친 설정, 삭제 확인, 빈 목록) + `utils/validation.ts`, `utils/summary.ts`와 테스트.
- 7c: 표시 설정, 정보, 실험실(제목·설명만) 화면과 문서 갱신.
