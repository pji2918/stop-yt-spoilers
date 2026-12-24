# HANDOFF (2026-12-24)

## 현재 상태

- 1~11단계와 후속 작업 F 모두 완료(2026-12-24). 8단계(팝업 4상태)는 사용자가 2026-12-22에 승인했고 4~7단계의 밀린 브라우저 검증도 이때 함께 했다. 이어서 진행한 후속 작업 F(해시태그·설명 감지, F0~F4)와 9단계(실험실 Data API, 9a~9c)는 2026-12-23에, 10단계(동기화)와 11단계(마무리)는 2026-12-24에 끝났다.
- 11단계(마무리) 완료(2026-12-24). 검증 결과는 [검증 현황](docs/handoff/verification.md) 11단계 마무리 검증 절에 있다.
    - 미사용 템플릿 파일 4개(`assets/react.svg`, `public/wxt.svg`, `entrypoints/popup/App.css`, `e2e/example.spec.ts`)를 사용자가 직접 삭제했다.
    - 최종 자동 검사: `tsc --noEmit`, `vitest` 211/211, `wxt build`, `wxt build -b firefox`, Chromium E2E 54/54 전건 통과.
- 10단계(동기화) 완료·사용자 승인됨(2026-12-24, 커밋 `2d8f35f` "feat: add settings sync"). 결정·구현 내용은 [구현 계획](docs/handoff/plan.md) 10단계, 검증 결과는 [검증 현황](docs/handoff/verification.md) 10단계 절에 있다.
    - 구현물: `utils/sync.ts`, `utils/sync.test.ts`, `e2e/sync.spec.ts`를 새로 만들고 `entrypoints/background.ts`를 고쳤다. `storage.sync`에 `sync:prefs`와 키워드별 `kw:<id>`를 저장하고, `storage.local`의 `syncInitialized` 플래그로 기기별 최초 동기화를 구분한다.
    - 결정: `keywords`·`revealOnHover`·`unofficialApiEnabled`만 동기화하고, `enabled`·`logLevel`·`dataApiEnabled`·`dataApiKey`·`dataApiStatus`·`stats`는 제외한다. 최초 동기화 시 양쪽 키워드가 있으면 병합(중복 키워드와 단일 설정은 원격 우선)하며, 용량 초과 등 오류 시 background 콘솔에 `console.error`를 남기고 `storage.local`을 유지한다.
    - 자동 검사: `compile`, `build`, `build:firefox`, 단위 테스트 211/211(`utils/sync.test.ts` 16개 포함), E2E(Chromium) 54/54(`e2e/example.spec.ts` 제외, `e2e/sync.spec.ts` 2개 포함) 통과. 신규 3개 파일의 `prettier --write` 서식 정리도 완료했다.
- 후속 작업 F 완료(2026-12-23). 결정과 단계별 계획은 [구현 계획](docs/handoff/plan.md) 후속 작업 F에 있다.
    - 방법: 유튜브 내부 API(`POST /youtubei/v1/player`)로 카드에 없는 설명, 게시 시각, 채널 핸들을 읽는다. API 키와 로그인 쿠키가 필요 없다. 측정값은 [유튜브 DOM 조사](docs/handoff/dom-research.md) 2026-12-23 절에 있다.
    - F0 완료: 확장 content script에서 보낸 요청이 Firefox 162와 Chromium 161에서 모두 성공했다. 우회 코드는 필요 없다.
    - F1 완료(사용자 확정, 2026-12-23): 실험실 시안을 Figma `설정/실험실` 페이지에 추가했고 사용자가 문구와 링크를 고쳐 확정했다. 9단계의 Data API 항목까지 포함한다. 명세는 [디자인](docs/handoff/design.md) 실험실 절에 있다.
    - F2 완료·사용자 승인됨(2026-12-23, 커밋 fa9518e): `utils/playerApi.ts`와 `utils/logger.ts`를 새로 만들고 `utils/{types,settings,match,extract}.ts`와 `entrypoints/content.ts`를 고쳤다. 카드 글자에 키워드가 없어도 영상 설명에 있으면 가린다. 비공식 API 토글과 로그 단계를 바꾸는 화면은 F3에서 만들었다. 검증 결과와 받아들인 한계는 [검증 현황](docs/handoff/verification.md) F2 절에 있다.
    - F2에서 추가로 정한 것: 설명 본문은 단어 단위로 매칭한다(사용자 결정, [기능 요구사항](docs/handoff/requirements.md) 참고). 요청에 `hl`을 넣지 않는다. 설정이 바뀔 때마다 content script의 `start()`가 다시 실행되던 기존 버그를 함께 고쳤다(사용자 결정).
    - F3 완료·사용자 승인됨(2026-12-23, 커밋 413f32f): 실험실 화면에 "비공식 API 사용" 토글과 "콘솔 로그" 4단계 슬라이더를 넣었다. `components/Slider.tsx`와 `assets/icons/science.svg`를 새로 만들고 `components/Icon.tsx`, `entrypoints/options/Drawer.tsx`, `entrypoints/options/pages/{ExperimentalPage,DisplayPage}.tsx`를 고쳤다. 사용자 결정: 콘솔 로그 설명은 Figma 문구를 쓴다, 행의 제목과 설명 간격은 실험실과 표시 설정 모두 4px로 한다, 슬라이더 아래 단계 글자도 눌리게 한다. 검증 결과와 한계는 [검증 현황](docs/handoff/verification.md) F3 절에 있다.
    - F4 완료(2026-12-23): 실제 유튜브(Firefox)에서 설명에만 키워드가 있는 카드가 검색·추천·홈·쇼츠에서 가려지는 것을 확인했다. 로그인 상태, 구독 화면, 실제 설정 페이지의 토글과 슬라이더는 사용자가 확인했다. 코드 수정은 없었다. 결과와 미확인 항목은 [검증 현황](docs/handoff/verification.md) F4 절에 있다.
- 9단계 완료(2026-12-23). 결정과 구현 내용은 [구현 계획](docs/handoff/plan.md) 9단계, 검증 결과는 [검증 현황](docs/handoff/verification.md) 9단계 절에 있다.
    - 9a(커밋 edf3626 "feat: add YouTube Data API lookup"): 비공식 API로 못 읽은 영상의 설명과 게시 시각을 background에서 `videos.list`로 읽는다. `utils/{dataApi,dataApiClient,dataApiStorage}.ts`와 테스트를 새로 만들고 `utils/{messages,settings}.ts`, `entrypoints/{background,content}.ts`를 고쳤다.
    - 9b(커밋 4f83cb8 "feat: add YouTube Data API settings"): 실험실 화면에 Data API 토글, 링크 2개, API 키 입력란, 오류 문구를 넣었다. `entrypoints/options/pages/DataApiRow.tsx`, `utils/dataConsent.ts`(Firefox 데이터 전송 동의), `utils/useDataApiError.ts`를 새로 만들고, `components/TextInput.tsx`에 비활성 모양을, `assets/theme.css`에 `text-hyperlink` 토큰을 추가했다.
    - 9c 완료: 실제 API 키로 하는 조회, Firefox 동의 창(허용, 거부, 철회), Chrome 159의 팝업 숫자를 사용자가 확인했다. 확인 중 찾은 오류 문구 깜빡임을 고쳤고, 발급 가이드 링크와 동의 없음 로그 문구는 사용자가 직접 바꿨다.
    - 최소 브라우저 버전을 Chrome 136 → 152, Firefox 134 → 140으로 올렸다. 구버전용 우회 코드를 쓰지 않고 최신 문법을 쓰면서 최소 버전을 올린다(사용자 결정).
- 6단계(차단 개수) 완료: 커밋 0097a02 "feat: add blocked video count". 현재 탭 개수는 content가 응답하고, 누적은 background.ts가 기록한다.
- 4단계(content script, 일반 영상 카드) 완료: 커밋 6f7e92b "feat: add card hiding". 설명 검사 변경은 커밋 53b6b6f.
- 5단계(쇼츠 카드) 완료. 커밋 3bf4911 "feat: add shorts blocking".
- 7a단계(설정 페이지 기반) 완료: 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`: Button, TextInput, Toggle, SegmentedControl, ChannelChip, Icon), 서랍(`entrypoints/options/Drawer.tsx`), HashRouter 라우팅, 빈 페이지 틀(차단 목록·표시 설정·실험실·정보). 옵션 페이지는 탭에서 열린다(`manifest.open_in_tab`). 사용자가 Firefox에서 아이콘 렌더링을 확인했다.
- 7b단계(차단 목록 화면) 완료·사용자 승인됨(2026-12-21, 커밋 09b4c26): 키워드 추가·목록·펼친 설정(가릴 대상·업로드 기간·채널 화이트리스트)·삭제 확인·빈 목록. `utils/validation.ts`(`validateKeywordText`, `validateChannelHandle`), `utils/summary.ts`(`summarizeKeyword`, `PERIOD_UNIT_LABELS`)와 테스트, `entrypoints/options/pages/{BlocklistPage,KeywordRow,KeywordSettings}.tsx`, `components/SegmentedControl.tsx`에 `disabled` prop 추가. 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고).
    - 7b 후속(2026-12-21, 사용자 승인됨, 커밋 09b4c26): (a) 키워드 행 전체 클릭으로 펼침·접힘을 토글한다(삭제 확인 중에는 비활성). 행에 hover 효과 `hover:bg-line/30`을 주고, 연속 클릭 시 텍스트 선택을 막기 위해 `select-none`을 준다. 삭제 버튼은 `stopPropagation`으로 버블링을 막고, 화살표 버튼은 자체 onClick 없이 행으로 버블링된다. (b) 채널 화이트리스트 칩의 이름을 클릭하면 인라인으로 수정한다. `ChannelChip`의 `onEdit?` prop이 편집 버튼을 그리고, 편집 UI·상태는 `KeywordSettings`가 가진다. Enter 저장, Esc 취소, blur는 유효하며, 값이 바뀌었으면 저장하고 아니면 원래 값으로 되돌린다. 중복은 자기 자신을 제외하고 비교하며, 오류는 칩 목록 아래 한 줄로 표시한다. (c) 새 ESLint 룰에 맞춰 `FormEvent`를 `SubmitEvent`로 바꾸고, `e2e/options-icons.spec.ts`의 `webkitMaskImage` 폴백을 제거했다. `entrypoints/content.ts`의 `onMessage` 리스너에는 `no-misused-promises` disable 주석을 추가했다(`@wxt-dev/browser` 타입이 `void` 반환만 허용하지만, Firefox는 반환된 Promise를 응답으로 쓴다).
- 사용자 디자인 직접 조정(2026-12-21): 사용자가 디자인이 거슬려 아래 값을 직접 고쳤다. Figma 시안과 다르며, 시안(Figma)은 갱신하지 않았다.
    - 키워드 행 패딩 `px-5 py-4`→`p-5`(행 높이가 시안보다 8px 크다), 행에 `justify-center` 추가, 화살표 버튼에 `flex justify-center items-center` 적용.
    - 채널 칩 수정 버튼 `px-2`, X 버튼 `px-2`.
    - `Drawer.tsx` 접힘 패딩 `px-[22px]`→`px-5.5`(값은 같다).
- 7c단계(표시 설정·정보·실험실) 완료·사용자 승인됨(2026-12-21, 커밋 7d99ab6): `entrypoints/options/pages/DisplayPage.tsx`에 "마우스를 올려서 보기" 토글을 두고 `revealOnHover` 스토어에 연결했다. `AboutPage.tsx`는 이름·버전(`browser.runtime.getManifest().version`, manifest 런타임 값)·설명("키워드로 스포일러 영상을 가립니다.")·GitHub 링크(https://github.com/pji2918/stop-yt-spoilers, 새 탭)·라이선스 MIT·Google 무관 안내 행을 Figma 시안(4:85, 노드 38:371)대로 구현했다. `ExperimentalPage`는 이 단계에서 제목·설명만 뒀다(비공식 API 토글과 로그 슬라이더는 F3에서 추가했고, Data API 토글과 API 키는 9단계에서 추가했다). 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고).
    - 7c 후속(2026-12-21, 사용자 승인됨): `components/Toggle.tsx`의 노브를 `absolute` 배치에서 flexbox로 바꿨다. 전환 애니메이션은 없으며, 넣게 되면 `translate` 방식으로 재검토한다. 노브 여백은 8단계에서 좌우 2px, 상하 3px로 정했다(아래 8단계 참고).
- 8단계(팝업 4상태) 완료·사용자 승인됨(2026-12-22). 커밋 482743a "feat: complete popup and fix card detection". 최초 구현은 `wip:` 커밋 9209ab7이다.
    - 구현물: `utils/popupState.ts`(+`utils/popupState.test.ts`, 상태 우선순위는 유튜브 아님 > 키워드 0개 > 기본), `utils/useTabCount.ts`(활성 탭 content에 `stats/tab-count`를 보내고, 응답이 없으면 null로 보아 "유튜브 페이지가 아닙니다."로 처리한다. tabs 권한은 추가하지 않았다), `utils/useTotalCount.ts`(`readTotalCount` + `watchStorage(STATS_KEY)`로 누적을 실시간 반영), `entrypoints/popup/{index.html,style.css,App.tsx}` 교체(헤더 토글, 개수 영역 h-43 고정, 호버 토글 행, 설정 열기 버튼은 `openOptionsPage` 호출 후 `window.close`).
    - 결정: 상태 우선순위는 유튜브 아님이 키워드 0개보다 먼저다. 전체 토글은 유튜브 페이지이면서 키워드 0개인 상태에서만 비활성이다. 개수는 팝업이 열려 있는 동안 1초 간격으로 다시 조회한다(사용자 결정. 이전 조회가 끝난 뒤 다음을 예약한다). 누적은 저장소 변경을 감시해 실시간 반영한다.
    - UI 정리: ChannelChip 이름(수정) 버튼에 `hover:bg-line/30`을 추가했다(사용자 결정, 배경색만). 좌우 여백은 `px-2`(8px)로 통일하고 충돌하던 `pr-1`/`pr-3`을 뺐다. X 버튼 className의 "undefined" 문자열도 없앴다. 이로써 "ChannelChip 확인 필요" 3건은 해결됐다. Toggle 버튼의 `px-1`을 뺐고, 노브 여백은 좌우 2px, 상하 3px이다(사용자 결정).
    - 자동 검사(2026-12-22, 마지막 코드 수정 후): fmt:check, lint, compile, build, build:firefox 통과. 단위 테스트 58/58, E2E(Chromium) 29/29.
    - 브라우저 검증(2026-12-22, 실제 유튜브, Firefox): 사용자 재확인에서 실패로 적힌 것은 해시태그 감지뿐이다. 나머지는 통과로 승인됐다. 세부는 [검증 현황](docs/handoff/verification.md) 8단계 절 참고. 옛 서술 "설치 전부터 열린 유튜브 탭은 새로고침 전까지 '아님'"은 틀렸다. Firefox에서 확장을 다시 로드한 뒤에는 새로고침 없이도 숫자가 뜬다(Chromium은 확인하지 않았다).
    - 미사용 템플릿 파일 `entrypoints/popup/App.css`, `public/wxt.svg`, `assets/react.svg`는 11단계에서 사용자가 직접 삭제했다.
- 8단계 검증에서 고친 버그(원인은 유튜브 DOM, 2026-12-22 조사, 상세는 [유튜브 DOM 조사](docs/handoff/dom-research.md) 2026-12-22 절):
    - 메타데이터 줄 클래스가 바뀌어 업로드 시점을 못 읽고, 못 읽는 카드가 전부 가려지던 문제. `utils/extract.ts`에 새 클래스와 태그를 추가했다.
    - 일반 영상 링크의 `list=RD`를 믹스로 오인해 누락하던 문제. 이제 재생목록 묶음 썸네일이 있을 때만 믹스로 본다.
    - 검색 카드의 새 영상 요약(`#description-text`)을 읽지 않던 문제. 읽고 블러한다.
- 실험실 탭 아이콘은 F1 시안에서 플라스크(Figma `icon/science` 46:340)로 정했다. F3에서 임시 글자 "실"을 이 아이콘으로 바꿨다.
- 정적 검증(2026-12-21, 7c 구현 후, Toggle flexbox 수정 후 재검증): compile·lint·fmt:check·build 통과, test 54/54 통과. 아이콘 E2E는 7a 때 통과했다.
- 디자인 확정. Figma: https://www.figma.com/design/nS7jh69ZtEPoIEWSRSdqdl/stop-yt-spoilers (fileKey nS7jh69ZtEPoIEWSRSdqdl, 첫 페이지 `설정/차단목록` = 0:1)
- E2E는 Playwright로 실행한다. 확장 E2E는 Chromium 영구 컨텍스트로 `.output/chrome-mv3`를 로드한다(`e2e/fixtures.ts`, `e2e/options-icons.spec.ts`). Firefox 확장은 Playwright로 올릴 수 없어 확장 테스트에 쓰지 않는다. 이 환경에서는 Chromium 기동에 샌드박스 해제가 필요했다. 실행 예: `pnpm build` 후 `pnpm exec playwright test e2e/options-icons.spec.ts --project=chromium`. `playwright.config.ts`의 firefox 프로젝트는 주석 처리되어 있어 chromium만 실행된다. 템플릿 `e2e/example.spec.ts`는 11단계에서 사용자가 직접 삭제했다.

## 문서 구성

- [구현 계획](docs/handoff/plan.md) — 1~11단계와 후속 작업 F 모두 완료(2026-12-24)
- [기능 요구사항](docs/handoff/requirements.md) — 요구사항, 확정 결정
- [디자인](docs/handoff/design.md) — 규칙, 토큰, Figma 노드, 화면별 명세
- [유튜브 DOM 조사](docs/handoff/dom-research.md) — 화면별 선택자·표기, 2026-12-22 추가 조사, 2026-12-23 내부 API 조사 포함
- [검증 현황](docs/handoff/verification.md) — 11단계·10단계·9단계 검증 결과, F4·F3·F2 검증 결과, 8단계 일괄 브라우저 검증 결과, 해결된 버그, 미확인 목록, 콘솔 스니펫
- [Data API 조사 결과](docs/handoff/api-notes.md) — 비용, 오류 응답, Firefox 데이터 전송 동의

## 진행 완료

7단계(설정 페이지)는 하위 단계로 나눠 진행했고, 7a~7c가 모두 완료되어 7단계가 종료됐다. 하위 단계마다 사용자 승인을 받았다. 상세는 [구현 계획](docs/handoff/plan.md) 7단계 항목 참고.

- 1~11단계와 후속 작업 F 전체 계획이 모두 완료됐다(2026-12-24).
- 최종 자동 검사 결과는 [검증 현황](docs/handoff/verification.md) 11단계 마무리 검증 절, 10단계 자동 검증·미확인 항목은 10단계 절, 8단계 일괄 브라우저 검증 결과와 미확인 항목은 8단계 절 참고.
