# HANDOFF (2026-12-21)

## 현재 상태

- 1~6단계, 7a~7c는 완료됐다. 7c를 사용자가 2026-12-21에 승인해 7단계 전체가 종료됐다. 실제 브라우저 검증은 7단계 이후 일괄 예정.
- 6단계(차단 개수) 완료: 커밋 0097a02 "feat: add blocked video count". 현재 탭 개수는 content가 응답하고, 누적은 background.ts가 기록한다.
- 4단계(content script, 일반 영상 카드) 완료: 커밋 6f7e92b "feat: add card hiding". 설명 검사 변경은 커밋 53b6b6f.
- 5단계(쇼츠 카드) 완료. 커밋 3bf4911 "feat: add shorts blocking".
- 7a단계(설정 페이지 기반) 완료: 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`: Button, TextInput, Toggle, SegmentedControl, ChannelChip, Icon), 서랍(`entrypoints/options/Drawer.tsx`), HashRouter 라우팅, 빈 페이지 틀(차단 목록·표시 설정·실험실·정보). 옵션 페이지는 탭에서 열린다(`manifest.open_in_tab`). 사용자가 Firefox에서 아이콘 렌더링을 확인했다.
- 7b단계(차단 목록 화면) 완료·사용자 승인됨(2026-12-21, 커밋 해시는 커밋 후 기입): 키워드 추가·목록·펼친 설정(가릴 대상·업로드 기간·채널 화이트리스트)·삭제 확인·빈 목록. `utils/validation.ts`(`validateKeywordText`, `validateChannelHandle`), `utils/summary.ts`(`summarizeKeyword`, `PERIOD_UNIT_LABELS`)와 테스트, `entrypoints/options/pages/{BlocklistPage,KeywordRow,KeywordSettings}.tsx`, `components/SegmentedControl.tsx`에 `disabled` prop 추가. 실제 브라우저 확인은 미실시.
    - 7b 후속(2026-12-21, 사용자 승인됨, 커밋 해시는 커밋 후 기입): (a) 키워드 행 전체 클릭으로 펼침·접힘을 토글한다(삭제 확인 중에는 비활성). 행에 hover 효과 `hover:bg-line/30`을 주고, 연속 클릭 시 텍스트 선택을 막기 위해 `select-none`을 준다. 삭제 버튼은 `stopPropagation`으로 버블링을 막고, 화살표 버튼은 자체 onClick 없이 행으로 버블링된다. (b) 채널 화이트리스트 칩의 이름을 클릭하면 인라인으로 수정한다. `ChannelChip`의 `onEdit?` prop이 편집 버튼을 그리고, 편집 UI·상태는 `KeywordSettings`가 가진다. Enter 저장, Esc 취소, blur는 유효하며, 값이 바뀌었으면 저장하고 아니면 원래 값으로 되돌린다. 중복은 자기 자신을 제외하고 비교하며, 오류는 칩 목록 아래 한 줄로 표시한다. (c) 새 ESLint 룰에 맞춰 `FormEvent`를 `SubmitEvent`로 바꾸고, `e2e/options-icons.spec.ts`의 `webkitMaskImage` 폴백을 제거했다. `entrypoints/content.ts`의 `onMessage` 리스너에는 `no-misused-promises` disable 주석을 추가했다(`@wxt-dev/browser` 타입이 `void` 반환만 허용하지만, Firefox는 반환된 Promise를 응답으로 쓴다).
- 사용자 디자인 직접 조정(2026-12-21): 사용자가 디자인이 거슬려 아래 값을 직접 고쳤다. Figma 시안과 다르며, 시안(Figma)은 갱신하지 않았다.
    - 키워드 행 패딩 `px-5 py-4`→`p-5`(행 높이가 시안보다 8px 크다), 행에 `justify-center` 추가, 화살표 버튼에 `flex justify-center items-center` 적용.
    - 채널 칩 수정 버튼 `px-2`, X 버튼 `px-2`.
    - `Drawer.tsx` 접힘 패딩 `px-[22px]`→`px-5.5`(값은 같다).
- ChannelChip 확인 필요(사용자 결정 전이라 코드는 그대로 둠): (i) 수정 버튼에는 hover 효과가 없고 X 버튼에만 `hover:bg-line/30`이 있다. 의도인지 확인이 필요하다. (ii) 수정 버튼 className에서 `px-2`와 `pr-1`/`pr-3`이 충돌하므로, 실제 적용 값은 브라우저에서 확인이 필요하다. (iii) `onEdit`가 없을 때 X 버튼 className에 문자열 "undefined"가 붙는다(동작 영향 없음).
- 7c단계(표시 설정·정보·실험실) 완료·사용자 승인됨(2026-12-21, 커밋 해시는 커밋 후 기입): `entrypoints/options/pages/DisplayPage.tsx`에 "마우스를 올려서 보기" 토글을 두고 `revealOnHover` 스토어에 연결했다. `AboutPage.tsx`는 이름·버전(`browser.runtime.getManifest().version`, manifest 런타임 값)·설명("키워드로 스포일러 영상을 가립니다.")·GitHub 링크(https://github.com/pji2918/stop-yt-spoilers, 새 탭)·라이선스 MIT·Google 무관 안내 행을 Figma 시안(4:85, 노드 38:371)대로 구현했다. `ExperimentalPage`는 제목·설명만 둔다(토글·API 키는 9단계, Figma 시안 확인 후).
    - 7c 후속(2026-12-21, 사용자 승인됨): `components/Toggle.tsx`의 노브를 `absolute` 배치에서 flexbox로 바꿨다. 버튼에 `flex items-center p-0.5`, `checked`에 따라 `justify-end`/`justify-start`를 주고 노브는 `size-4`만 둔다. 수정 전에는 안쪽 42×22px에서 노브 위치가 좌 2px/우 4px, 상 2px/하 4px로 비대칭이었다. 사용자 제안이다. 전환 애니메이션은 없으며, 넣게 되면 `translate` 방식으로 재검토한다. 브라우저 확인 항목은 [검증 현황](docs/handoff/verification.md) 7c 절 참고.
- 8단계(팝업 4상태) 코드 구현 완료, **WIP(사용자 승인 전, 브라우저 검증 미실시)**. 퇴근 전 `wip:` 커밋 예정(커밋 해시는 커밋 후 기입).
    - 구현물: `utils/popupState.ts`(+`utils/popupState.test.ts`, 상태 우선순위는 유튜브 아님 > 키워드 0개 > 기본), `utils/useTabCount.ts`(활성 탭 content에 `stats/tab-count`를 보내고, 응답이 없으면 null로 보아 "유튜브 페이지가 아닙니다."로 처리한다. tabs 권한은 추가하지 않았다), `utils/useTotalCount.ts`(`readTotalCount` + `watchStorage(STATS_KEY)`로 누적을 실시간 반영), `entrypoints/popup/{index.html,style.css,App.tsx}` 교체(헤더 토글, 개수 영역 h-43 고정, 호버 토글 행, 설정 열기 버튼은 `openOptionsPage` 호출 후 `window.close`).
    - 결정: 상태 우선순위는 유튜브 아님이 키워드 0개보다 먼저다. 전체 토글은 유튜브 페이지이면서 키워드 0개인 상태(`noKeywords`)에서만 비활성이다. 개수는 팝업을 열 때 1회 조회하고, 이후 누적만 실시간으로 반영한다.
    - 정적 검증(2026-12-21 16:26): compile·lint·test 58/58·build 통과. `fmt:check`는 `utils/useTabCount.ts` 1개 파일에서 실패했다. 사용자가 `pnpm exec prettier --write utils/useTabCount.ts`를 실행한 뒤 재검증해야 한다.
    - 브라우저 확인 항목: 4상태 렌더링, 유튜브 탭의 현재 탭|누적 표시, 비유튜브 탭 문구, 키워드 0개일 때 전체 토글 비활성, 설정 열기, 설치 전부터 열려 있던 유튜브 탭은 새로고침 전까지 "아님"으로 보이는지 확인.
    - 미사용 템플릿 파일 `entrypoints/popup/App.css`, `public/wxt.svg`, `assets/react.svg`는 11단계에서 사용자가 직접 삭제한다.
- 실험실 탭 아이콘은 Figma에 없어 임시로 "실" 글자를 쓴다. 아이콘 결정은 미정.
- 정적 검증(2026-12-21, 7c 구현 후, Toggle flexbox 수정 후 재검증): compile·lint·fmt:check·build 통과, test 54/54 통과. 아이콘 E2E는 7a 때 통과했고 이후 재실행하지 않았다. 브라우저 검증은 미실시. 브라우저 확인 항목은 다음과 같다.
    - 키워드 추가와 중복 오류.
    - 행 클릭 펼침·접힘(두 번 토글되지 않음), hover, 연속 클릭 시 텍스트 선택 없음.
    - 삭제 버튼이 펼침을 유발하지 않음.
    - 기간 숫자 입력·비우기(단위 비활성).
    - 채널 추가·형식 오류·삭제.
    - 채널 칩 수정(Enter/Esc/blur, 다른 칩으로 전환, Esc 후 다음 편집의 blur 정상 처리). Firefox와 Chromium은 요소 제거 시 blur 동작이 다르다.
    - `SegmentedControl`의 `peer-disabled:peer-checked:` 중첩 변형 렌더링.
    - 삭제 확인(취소·삭제)·빈 목록.
    - 실제 유튜브 DOM·CSS 검증.
- E2E는 Playwright로 실행한다. 확장 E2E는 Chromium 영구 컨텍스트로 `.output/chrome-mv3`를 로드한다(`e2e/fixtures.ts`, `e2e/options-icons.spec.ts`). Firefox 확장은 Playwright로 올릴 수 없어 확장 테스트에 쓰지 않는다. 이 환경에서는 Chromium 기동에 샌드박스 해제가 필요했다. 실행 예: `pnpm build` 후 `pnpm exec playwright test e2e/options-icons.spec.ts --project=chromium`. `playwright.config.ts`의 firefox 프로젝트 정리와 템플릿 `e2e/example.spec.ts` 삭제는 7단계 끝에 정리한다.
- 디자인 확정. Figma: https://www.figma.com/design/nS7jh69ZtEPoIEWSRSdqdl/stop-yt-spoilers (fileKey nS7jh69ZtEPoIEWSRSdqdl, Page 1 = 0:1)

## 문서 구성

- [구현 계획](docs/handoff/plan.md) — 1~11단계, 1~7단계 완료, 8단계 WIP(사용자 승인 대기)
- [기능 요구사항](docs/handoff/requirements.md) — 요구사항, 확정 결정
- [디자인](docs/handoff/design.md) — 규칙, 토큰, Figma 노드, 화면별 명세
- [유튜브 DOM 조사](docs/handoff/dom-research.md) — 화면별 선택자·표기
- [검증 현황](docs/handoff/verification.md) — 알려진 버그, 미검증 목록, 콘솔 스니펫
- [Data API 사전 확인](docs/handoff/api-notes.md) — 9단계 전에만 읽음

## 다음 단계

7단계(설정 페이지)는 하위 단계로 나눠 진행했고, 7a~7c가 모두 완료되어 7단계가 종료됐다. 하위 단계마다 사용자 승인을 받았다. 상세는 [구현 계획](docs/handoff/plan.md) 7단계 항목 참고.

- 8단계 승인 후 9단계(실험실)다. 8단계는 WIP이며 브라우저 확인과 사용자 승인이 남아 있다. 상세는 [구현 계획](docs/handoff/plan.md) 8단계 참고.
- 7c 브라우저 확인(표시 설정 토글, 정보 페이지, Toggle 4상태 정렬)은 [검증 현황](docs/handoff/verification.md) 7c 절 참고. 7단계 이후 일괄 검증한다.
