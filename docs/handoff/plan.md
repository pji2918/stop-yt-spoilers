# 구현 계획

현재 진행 단계: 8단계 완료(사용자 승인됨, 2026-12-22). 다음은 후속 작업 F(해시태그·설명 감지 조사, 설계 전)이고, 그 뒤 9단계다. 4~7단계의 밀린 브라우저 검증도 8단계와 함께 2026-12-22에 했다.

각 단계가 끝나면 멈추고 사용자 승인을 받는다.

## 완료 (1~8단계)

- 1~5단계 완료: 유튜브 DOM 조사, 데이터 기반(zustand, vitest, utils/{types,storage,settings}.ts, storage 권한), 매칭 utils/match.ts + 테스트(제목·해시태그·설명 검사, 설명은 `VideoInfo.description`으로 받음). 4단계 구현물: entrypoints/content.ts, assets/content.css, utils/extract.ts, utils/oembed.ts. 5단계 구현물: utils/extract.ts, entrypoints/content.ts (assets/content.css는 수정 안 함).

4. content script (일반 영상 카드, 완료, 커밋 6f7e92b): entrypoints/content.ts 대상 `*://*.youtube.com/*`, MutationObserver + 카드 재사용 시(href 변화) 재판정. 가림은 카드의 `data-syspoiler="all|thumbnail"` 속성 + CSS(중앙 visibility_off 아이콘 포함). 전체 끄기·마우스를 올려서 보기는 `<html>`의 `data-syspoiler-off`/`data-syspoiler-hover` 속성. 검색 카드의 설명(`.metadata-snippet-text`)을 `VideoInfo.description`으로 전달. 시청 추천 채널 핸들은 `/oembed` 조회(영상 ID별 메모리 캐시, 확인 전까지 가림). 광고(`스폰서`)·믹스 재생목록 카드는 처리하지 않음(사용자 결정). 가림 카드 미리보기 차단은 window capture `mouseenter`에서 stopImmediatePropagation. 상세 검증 현황과 알려진 버그는 [검증 현황](verification.md) 참고. 마우스 올려서 보기 버그는 8단계 검증에서 해결 확인됨.
5. 쇼츠 카드 (완료, 커밋 상태 확인 필요. 쇼츠 선반·검색 결과. /shorts/ 재생 화면은 범위 밖): `ytm-shorts-lockup-view-model-v2`를 `ExtractedCard.kind: "shorts"`(`SHORTS_CARD_TAG`)로 인식, 쇼츠 v2를 품은 `ytd-rich-item-renderer`는 `findCards`에서 제외(홈 쇼츠 선반·채널 쇼츠 탭 이중 처리 방지), 영상 ID는 `/shorts/ID`에서 읽음, 메타 선택자 `.shortsLockupViewModelHostMetadataSubhead` 추가. `readChannel`은 시청 추천만 페이지 URL 폴백에서 제외. oEmbed 조건을 `kind === "standard" || info.channel !== null`로 바꿔 쇼츠도 `fetchChannelHandle`(무수정 재사용)으로 핸들을 조회하고, 확인 전까지 가림. 검증 결과는 [검증 현황](verification.md) 참고.
6. 차단 개수 (완료, 커밋 전. 팝업 UI는 8단계): utils/messages.ts(메시지 타입·가드 `stats/record`, `stats/tab-count`), utils/stats.ts(`STATS_KEY="stats"`, 저장 형식 `{ videoIds: string[] }`, 기기별·상한·초기화 없음), utils/stats.test.ts(mergeVideoIds 6개 테스트), entrypoints/background.ts(`onMessage` 동기 등록, Promise 체인으로 직렬화해 기록), entrypoints/content.ts(`stats/tab-count`은 enabled가 꺼지면 0, 아니면 `[data-syspoiler]` 카드의 고유 영상 ID 수 응답. 확정된 가림만 500ms 디바운스로 묶어 `stats/record` 전송, 전역 끄기 상태에서는 전송 안 함). 검증 결과는 [검증 현황](verification.md) 참고.
7. 설정 페이지 (7a·7b·7c 완료·사용자 승인됨, 2026-12-21. 7단계 종료). 기존 entrypoints/options 템플릿 교체(탭에서 열기, manifest.type 메타 제거), react-router HashRouter, Tailwind 토큰, components/. 입력 검증(중복 키워드, 핸들 형식)은 여기서 처리.
   7a. 설정 페이지 기반 (완료, 커밋 4b2db98): 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`), 서랍, HashRouter, 빈 페이지 틀. 옵션 페이지는 탭에서 열림.
   7b. 차단 목록 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 해시는 커밋 후 기입): validation·summary 순수 함수와 vitest, KeywordRow·KeywordSettings·BlocklistPage. 결정: 키워드 중복은 `normalizeText`(대소문자·띄어쓰기 무시)로 비교하고 공백만 입력은 오류 없이 무시, 핸들은 `@`+공백 없는 1자 이상(중복은 대소문자 무시), 기간은 1 이상 정수만 즉시 저장(비우면 null, 숫자 없으면 단위 비활성, 기본 단위 일), 펼침은 항목별 독립·비영속, 목록은 추가 순서. 후속으로 (a) 키워드 행 전체 클릭 펼침 토글(삭제 확인 중 비활성, hover `hover:bg-line/30`, `select-none`, 삭제 버튼 `stopPropagation`), (b) 채널 화이트리스트 칩 이름 클릭 인라인 수정(`ChannelChip`의 `onEdit?`, 상태는 `KeywordSettings`), (c) 새 ESLint 룰 대응(`FormEvent`→`SubmitEvent`, `webkitMaskImage` 폴백 제거, `content.ts`의 `no-misused-promises` disable 주석)을 했다. 사용자가 디자인을 일부 직접 조정(행 패딩 p-5 등)했으며 Figma 시안과 다르다. 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고). 자세한 내용은 HANDOFF 참고.
   7c. 표시 설정·정보·실험실 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 해시는 커밋 후 기입): DisplayPage.tsx("마우스를 올려서 보기" 토글, `revealOnHover` 스토어 연결), AboutPage.tsx(이름·버전은 `browser.runtime.getManifest().version`, 설명, GitHub 링크 https://github.com/pji2918/stop-yt-spoilers 새 탭, 라이선스 MIT, Google 무관 안내 행). 결정: 안내 행은 Figma 시안(4:85)대로 포함, 설명 문구는 시안 문구 사용. ExperimentalPage는 제목·설명만 유지(토글·API 키는 9단계). 정적 검증(compile·lint·fmt:check·build, test 54/54) 통과. 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고). 후속: `components/Toggle.tsx`의 노브를 `absolute`에서 flexbox(버튼 `flex items-center p-0.5`, `checked`에 따라 `justify-end`/`justify-start`, 노브 `size-4`)로 바꿨다. 사용자 제안. 전환 애니메이션은 없음. 노브 여백은 8단계에서 좌우 2px, 상하 3px로 정했다.
8. 팝업 4상태 (완료·사용자 승인됨, 2026-12-22. 이번 정리와 검증 수정은 미커밋, 최초 구현은 `wip:` 커밋 9209ab7)
    - 구현물: `utils/popupState.ts`(+`utils/popupState.test.ts`, 우선순위 유튜브 아님 > 키워드 0개 > 기본), `utils/useTabCount.ts`(활성 탭 content에 `stats/tab-count` 전송, 응답 실패는 null로 보아 유튜브 아님 처리, tabs 권한 추가 없음), `utils/useTotalCount.ts`(`readTotalCount` + `watchStorage(STATS_KEY)`), `entrypoints/popup/{index.html,style.css,App.tsx}` 교체(헤더 토글, 개수 영역 h-43 고정, 호버 토글 행, 설정 열기는 `openOptionsPage` 후 `window.close`).
    - 결정: 상태 우선순위는 유튜브 아님이 키워드 0개보다 먼저다. 전체 토글은 유튜브 페이지이면서 키워드 0개인 상태(`noKeywords`)에서만 비활성이다. 개수는 팝업이 열려 있는 동안 1초 간격으로 다시 조회한다(`utils/useTabCount.ts`, 이전 조회가 끝난 뒤 다음을 예약. 사용자 결정). 누적은 저장소 변경을 감시해 실시간 반영한다.
    - 8단계 정리(2026-12-22): ChannelChip 이름 버튼에 `hover:bg-line/30` 추가(사용자 결정, 배경색만), 좌우 여백 `px-2` 통일, 충돌하던 `pr-1`/`pr-3` 제거, X 버튼 "undefined" 제거. Toggle 버튼의 `px-1` 제거, 노브 여백 좌우 2px·상하 3px(사용자 결정). 옛 문서의 "좌우·상하 2px 대칭" 기준은 폐기.
    - 검증: 자동 검사(fmt:check, lint, compile, build, build:firefox, 단위 58/58, E2E Chromium 29/29) 통과. 브라우저 확인은 2026-12-22 일괄 진행했고, 사용자 재확인에서 실패로 적힌 것은 해시태그 감지뿐이다. 세부는 [검증 현황](verification.md) 8단계 절 참고. 옛 기록 "설치 전부터 열린 유튜브 탭은 새로고침 전까지 '아님'"은 틀렸다. Firefox에서 확장 재로드 후 새로고침 없이도 숫자가 뜬다(Chromium은 확인 안 함).
    - 미사용 템플릿 파일 `entrypoints/popup/App.css`, `public/wxt.svg`, `assets/react.svg`는 11단계에서 사용자가 직접 삭제한다.

## 미완료 (후속 작업 F, 9~11단계)

F. 해시태그·설명 감지 (후속 작업, 8단계 검증에서 발견. 조사 전·설계 전)

- 현상: 8단계 브라우저 검증에서 해시태그가 설명에만 있는 영상이 검색의 일부 쇼츠, 홈의 일부 카드, 재생 화면 추천 목록에서 가려지지 않음.
- 조사 결과(2026-12-22, Firefox, 검색어 `트릭컬`): 카드 35개(쇼츠 17개) 중 글자에 키워드가 없는 카드는 4개(일반 3, 쇼츠 1). 4개 모두 카드 HTML과 `ytInitialData` 카드 데이터에도 키워드가 없음. 영상 페이지(`/watch?v=ID`) 응답의 `shortDescription`에는 4개 모두 `#트릭컬`이 있음. 선택자 문제가 아니라 카드에 정보가 없음. 홈·추천 카드에 설명이 없는 것은 기존 조사와 같음([유튜브 DOM 조사](dom-research.md) 참고).
- 확인된 가능성: 유튜브 탭 안에서 `/watch?v=ID`를 같은 출처 `fetch`로 읽기는 4/4 성공(상태 200). 단 `credentials: "omit"`으로 부른 시도는 NetworkError로 실패했고 원인은 확인 안 함. 응답은 압축 해제 기준 영상당 약 1.3~1.8MB. `<meta name="keywords">`는 4개 중 1개(쇼츠)에 키워드가 없어 설명을 대신하지 못함.
- 사용자 결정: API 키 없이도 설명·해시태그를 감지하길 원함. 방법부터 조사하고 별도 계획으로 진행함.
- 조사할 것: 요청량(캐시, 동시 요청 제한, 더 가벼운 경로), 차단 위험, 가려지기 전 잠깐 보이는 문제.
- 9단계 범위 재검토: 9단계(Data API)와 목적이 겹치므로, F 결과에 따라 9단계 범위를 함께 다시 정해야 함.
- 상태: 설계·승인 전.

9. 실험실 (YouTube Data API, 선택 기능, 범위는 F 결과에 따라 재검토): 설정 페이지 `실험실` 탭에 `YouTube Data API 사용` 토글(기본 끔)과 API 키 입력란. background.ts가 googleapis.com의 videos.list(part=snippet,liveStreamingDetails)를 최대 50개씩 배치 호출, channels.list(forHandle)로 화이트리스트 핸들을 채널 ID로 변환·캐시. 설명·태그는 키워드 검사에, 업로드·라이브 시각은 기간 판정에 카드 텍스트보다 우선. 응답 캐시는 storage.local(영상 ID별 7일, 최대 2000개, 구현 전 용량 재검토). 실패·한도 초과 시 기존 방식으로 되돌림. Figma 시안을 먼저 추가하고 확인받음. 구현 전 확인 사항은 [Data API 사전 확인](api-notes.md) 참고.
10. 동기화: background.ts가 local ↔ storage.sync 반영, 키워드 1개당 항목 1개(8KB 제한), 새 기기의 빈 설정이 원격을 덮어쓰지 않게, 용량 초과 시 local 유지. API 키·켜기 상태는 sync 제외
11. 마무리: HANDOFF 갱신, 안 쓰는 템플릿 파일(assets/react.svg, public/wxt.svg, App.css, e2e/example.spec.ts) 삭제 요청. `playwright.config.ts`의 firefox 프로젝트 정리 여부 확인.

## 구현 시 참고

- entrypoints: background.ts, content.ts(example.com 템플릿), popup/, options/(이미 있음, popup과 같은 템플릿)
- zustand persist는 비동기이므로 읽기/쓰기 전에 hydration을 기다린다. rehydrate는 저장소에 쓰지 않는다(버전 마이그레이션 때 제외)
- pnpm add는 샌드박스에서 저장소 잠금 파일 쓰기에 실패했다(사용자가 직접 실행해 설치함)
- eslint.config.ts의 .output 제외는 사용자가 추가했다
- AGENTS.md: 브라우저는 Firefox, 패키지 매니저 pnpm, WXT 자동 임포트
