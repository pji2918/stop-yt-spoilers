# 구현 계획

현재 진행 단계: 1~11단계와 후속 작업 F 모두 완료(2026-12-24). 4~7단계의 밀린 브라우저 검증은 8단계와 함께 2026-12-22에 했다.

각 단계가 끝나면 멈추고 사용자 승인을 받는다.

## 완료 (1~8단계)

- 1~5단계 완료: 유튜브 DOM 조사, 데이터 기반(zustand, vitest, utils/{types,storage,settings}.ts, storage 권한), 매칭 utils/match.ts + 테스트(제목·해시태그·설명 검사, 설명은 `VideoInfo.description`으로 받음). 4단계 구현물: entrypoints/content.ts, assets/content.css, utils/extract.ts, utils/oembed.ts. 5단계 구현물: utils/extract.ts, entrypoints/content.ts (assets/content.css는 수정 안 함).

4. content script (일반 영상 카드, 완료, 커밋 6f7e92b): entrypoints/content.ts 대상 `*://*.youtube.com/*`, MutationObserver + 카드 재사용 시(href 변화) 재판정. 가림은 카드의 `data-syspoiler="all|thumbnail"` 속성 + CSS(중앙 visibility_off 아이콘 포함). 전체 끄기·마우스를 올려서 보기는 `<html>`의 `data-syspoiler-off`/`data-syspoiler-hover` 속성. 검색 카드의 설명(`.metadata-snippet-text`)을 `VideoInfo.description`으로 전달. 시청 추천 채널 핸들은 `/oembed` 조회(영상 ID별 메모리 캐시, 확인 전까지 가림). 광고(`스폰서`)·믹스 재생목록 카드는 처리하지 않음(사용자 결정). 가림 카드 미리보기 차단은 window capture `mouseenter`에서 stopImmediatePropagation. 상세 검증 현황과 알려진 버그는 [검증 현황](verification.md) 참고. 마우스 올려서 보기 버그는 8단계 검증에서 해결 확인됨.
5. 쇼츠 카드 (완료, 커밋 3bf4911. 쇼츠 선반·검색 결과. /shorts/ 재생 화면은 범위 밖): `ytm-shorts-lockup-view-model-v2`를 `ExtractedCard.kind: "shorts"`(`SHORTS_CARD_TAG`)로 인식, 쇼츠 v2를 품은 `ytd-rich-item-renderer`는 `findCards`에서 제외(홈 쇼츠 선반·채널 쇼츠 탭 이중 처리 방지), 영상 ID는 `/shorts/ID`에서 읽음, 메타 선택자 `.shortsLockupViewModelHostMetadataSubhead` 추가. `readChannel`은 시청 추천만 페이지 URL 폴백에서 제외. oEmbed 조건을 `kind === "standard" || info.channel !== null`로 바꿔 쇼츠도 `fetchChannelHandle`(무수정 재사용)으로 핸들을 조회하고, 확인 전까지 가림. 검증 결과는 [검증 현황](verification.md) 참고.
6. 차단 개수 (완료, 커밋 0097a02. 팝업 UI는 8단계): utils/messages.ts(메시지 타입·가드 `stats/record`, `stats/tab-count`), utils/stats.ts(`STATS_KEY="stats"`, 저장 형식 `{ videoIds: string[] }`, 기기별·상한·초기화 없음), utils/stats.test.ts(mergeVideoIds 6개 테스트), entrypoints/background.ts(`onMessage` 동기 등록, Promise 체인으로 직렬화해 기록), entrypoints/content.ts(`stats/tab-count`은 enabled가 꺼지면 0, 아니면 `[data-syspoiler]` 카드의 고유 영상 ID 수 응답. 확정된 가림만 500ms 디바운스로 묶어 `stats/record` 전송, 전역 끄기 상태에서는 전송 안 함). 검증 결과는 [검증 현황](verification.md) 참고.
7. 설정 페이지 (7a·7b·7c 완료·사용자 승인됨, 2026-12-21. 7단계 종료). 기존 entrypoints/options 템플릿 교체(탭에서 열기, manifest.type 메타 제거), react-router HashRouter, Tailwind 토큰, components/. 입력 검증(중복 키워드, 핸들 형식)은 여기서 처리.
   7a. 설정 페이지 기반 (완료, 커밋 4b2db98): 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`), 서랍, HashRouter, 빈 페이지 틀. 옵션 페이지는 탭에서 열림.
   7b. 차단 목록 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 09b4c26): validation·summary 순수 함수와 vitest, KeywordRow·KeywordSettings·BlocklistPage. 결정: 키워드 중복은 `normalizeText`(대소문자·띄어쓰기 무시)로 비교하고 공백만 입력은 오류 없이 무시, 핸들은 `@`+공백 없는 1자 이상(중복은 대소문자 무시), 기간은 1 이상 정수만 즉시 저장(비우면 null, 숫자 없으면 단위 비활성, 기본 단위 일), 펼침은 항목별 독립·비영속, 목록은 추가 순서. 후속으로 (a) 키워드 행 전체 클릭 펼침 토글(삭제 확인 중 비활성, hover `hover:bg-line/30`, `select-none`, 삭제 버튼 `stopPropagation`), (b) 채널 화이트리스트 칩 이름 클릭 인라인 수정(`ChannelChip`의 `onEdit?`, 상태는 `KeywordSettings`), (c) 새 ESLint 룰 대응(`FormEvent`→`SubmitEvent`, `webkitMaskImage` 폴백 제거, `content.ts`의 `no-misused-promises` disable 주석)을 했다. 사용자가 디자인을 일부 직접 조정(행 패딩 p-5 등)했으며 Figma 시안과 다르다. 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고). 자세한 내용은 HANDOFF 참고.
   7c. 표시 설정·정보·실험실 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 7d99ab6): DisplayPage.tsx("마우스를 올려서 보기" 토글, `revealOnHover` 스토어 연결), AboutPage.tsx(이름·버전은 `browser.runtime.getManifest().version`, 설명, GitHub 링크 https://github.com/pji2918/stop-yt-spoilers 새 탭, 라이선스 MIT, Google 무관 안내 행). 결정: 안내 행은 Figma 시안(4:85)대로 포함, 설명 문구는 시안 문구 사용. ExperimentalPage는 제목·설명만 유지(비공식 API 토글과 로그 슬라이더는 F3에서 추가함, Data API 토글과 API 키는 9단계). 정적 검증(compile·lint·fmt:check·build, test 54/54) 통과. 브라우저 확인은 8단계와 함께 2026-12-22에 했다(검증 현황 참고). 후속: `components/Toggle.tsx`의 노브를 `absolute`에서 flexbox(버튼 `flex items-center p-0.5`, `checked`에 따라 `justify-end`/`justify-start`, 노브 `size-4`)로 바꿨다. 사용자 제안. 전환 애니메이션은 없음. 노브 여백은 8단계에서 좌우 2px, 상하 3px로 정했다.
8. 팝업 4상태 (완료·사용자 승인됨, 2026-12-22. 커밋 482743a, 최초 구현은 `wip:` 커밋 9209ab7)
    - 구현물: `utils/popupState.ts`(+`utils/popupState.test.ts`, 우선순위 유튜브 아님 > 키워드 0개 > 기본), `utils/useTabCount.ts`(활성 탭 content에 `stats/tab-count` 전송, 응답 실패는 null로 보아 유튜브 아님 처리, tabs 권한 추가 없음), `utils/useTotalCount.ts`(`readTotalCount` + `watchStorage(STATS_KEY)`), `entrypoints/popup/{index.html,style.css,App.tsx}` 교체(헤더 토글, 개수 영역 h-43 고정, 호버 토글 행, 설정 열기는 `openOptionsPage` 후 `window.close`).
    - 결정: 상태 우선순위는 유튜브 아님이 키워드 0개보다 먼저다. 전체 토글은 유튜브 페이지이면서 키워드 0개인 상태(`noKeywords`)에서만 비활성이다. 개수는 팝업이 열려 있는 동안 1초 간격으로 다시 조회한다(`utils/useTabCount.ts`, 이전 조회가 끝난 뒤 다음을 예약. 사용자 결정). 누적은 저장소 변경을 감시해 실시간 반영한다.
    - 8단계 정리(2026-12-22): ChannelChip 이름 버튼에 `hover:bg-line/30` 추가(사용자 결정, 배경색만), 좌우 여백 `px-2` 통일, 충돌하던 `pr-1`/`pr-3` 제거, X 버튼 "undefined" 제거. Toggle 버튼의 `px-1` 제거, 노브 여백 좌우 2px·상하 3px(사용자 결정). 옛 문서의 "좌우·상하 2px 대칭" 기준은 폐기.
    - 검증: 자동 검사(fmt:check, lint, compile, build, build:firefox, 단위 58/58, E2E Chromium 29/29) 통과. 브라우저 확인은 2026-12-22 일괄 진행했고, 사용자 재확인에서 실패로 적힌 것은 해시태그 감지뿐이다. 세부는 [검증 현황](verification.md) 8단계 절 참고. 옛 기록 "설치 전부터 열린 유튜브 탭은 새로고침 전까지 '아님'"은 틀렸다. Firefox에서 확장 재로드 후 새로고침 없이도 숫자가 뜬다(Chromium은 확인 안 함).
    - 미사용 템플릿 파일 `entrypoints/popup/App.css`, `public/wxt.svg`, `assets/react.svg`는 11단계에서 사용자가 직접 삭제한다.

## 후속 작업 F와 9~11단계 (완료)

F. 해시태그·설명 감지 (후속 작업, 8단계 검증에서 발견. 완료, 2026-12-23)

- 현상: 8단계 브라우저 검증에서 해시태그가 설명에만 있는 영상이 검색의 일부 쇼츠, 홈의 일부 카드, 재생 화면 추천 목록에서 가려지지 않음.
- 조사 결과(2026-12-22, Firefox, 검색어 `트릭컬`): 카드 35개(쇼츠 17개) 중 글자에 키워드가 없는 카드는 4개(일반 3, 쇼츠 1). 4개 모두 카드 HTML과 `ytInitialData` 카드 데이터에도 키워드가 없음. 영상 페이지(`/watch?v=ID`) 응답의 `shortDescription`에는 4개 모두 `#트릭컬`이 있음. 선택자 문제가 아니라 카드에 정보가 없음. 홈·추천 카드에 설명이 없는 것은 기존 조사와 같음([유튜브 DOM 조사](dom-research.md) 참고).
- 방법(2026-12-23 조사): 유튜브 내부 API `POST /youtubei/v1/player`에 `X-Goog-FieldMask` 헤더를 붙여 설명·게시 시각·채널 URL만 받음. 영상당 약 0.5KB, 약 0.13초이고 API 키가 필요 없음. `/watch` 페이지를 읽는 방법은 전송량이 약 136KB라 쓰지 않음. 측정값은 [유튜브 DOM 조사](dom-research.md) 2026-12-23 절 참고.
- 결정(사용자, 2026-12-23)
    - 화면 이름은 `비공식 API 사용`. 실험실 탭의 토글이며 기본 켬.
    - 확인 전에는 카드를 보여 주고, 걸리면 가림. 제목으로 걸리는 카드는 지금처럼 바로 가림.
    - 설명 전체를 검사함. 화면에 안 보이는 영상 태그(`keywords`)는 검사하지 않음.
    - 게시 시각과 채널 핸들은 카드에 없을 때만 채움.
    - 요청에 로그인 쿠키를 넣지 않음. 캐시는 탭 메모리에만 둠.
    - 조회에 실패하면 카드 글자로만 판정함. 화면에 오류를 표시하지 않고 콘솔 로그로 남김.
    - 콘솔 로그는 4단계 슬라이더 `꺼짐|오류|정보|디버그`, 기본 꺼짐. 오른쪽으로 갈수록 누적됨. 오류는 조회 실패와 요청 중지, 정보는 설명 때문에 가린 영상 ID와 키워드까지, 디버그는 모든 조회 결과까지 기록함.
    - 9단계 Data API는 원래대로 진행하고, 비공식 API가 실패할 때 대신 씀.
- 단계 (F1~F4는 각각 끝나면 멈추고 사용자 승인을 받음)
    - F0. 확장 컨텍스트 확인 (완료, 2026-12-23): 임시 확장의 content script에서 보낸 요청이 Firefox 162와 Chromium 161에서 5/5 성공. 일반 `fetch`로 충분함.
    - F1. Figma 시안 (완료·사용자 확정, 2026-12-23): `설정/실험실` 페이지, Slider 컴포넌트, `icon/science`. 9단계 항목까지 포함함. 명세는 [디자인](design.md) 실험실 절 참고.
    - F2. 조회·판정 로직 (완료·사용자 승인됨, 2026-12-23, 커밋 fa9518e. 결과와 한계는 [검증 현황](verification.md) F2 절 참고)
        - `utils/playerApi.ts`(신규): `utils/oembed.ts` 구조를 따름(ky, 영상 ID별 캐시, `unknown` 응답 검증). `fetchVideoDetails(videoId)`는 `{ description, hashtags, channel, publishedAt } | null`을 반환하고 거부되지 않음. `readVideoDetails(videoId)`는 캐시를 동기로 읽어(실패·중지는 `null`, 아직 모르면 `undefined`), 다시 스캔할 때 가림이 풀렸다 걸리지 않게 함.
        - 요청 규칙: `credentials: "omit"`, 동시 요청 12개 제한, 재시도 없음. 5회 연속 실패하면 5분 동안 요청을 멈추고, 그동안 건너뛴 ID는 캐시하지 않음. `clientVersion`은 상수로 둠(약 3년 전 버전 `2.20240101.00.00`도 동작함). `hl`은 보내지 않음.
        - 응답 해석: `videoDetails` 없이 `status: "ERROR"`만 오면 볼 수 없는 영상으로 보고 `null`로 캐시하되 실패로 세지 않음. 그 밖의 비정상 응답과 모든 예외는 실패로 처리하고 `null`로 캐시함.
        - 진행 중이거나 예정된 라이브(`liveBroadcastDetails`에 `endTimestamp`가 없음)는 `publishedAt`을 null로 둠. 24시간 라이브는 게시일이 몇 년 전이라, 채우면 지금 가려지는 카드가 풀림.
        - `utils/match.ts`: `VideoInfo.publishedAgeMs`는 `parseAge` 결과가 없을 때만 씀. `applyDetails(info, details)`는 설명과 해시태그를 이어 붙이고 채널·게시 시각은 빈 값만 채움. 설명 본문은 단어 단위로 매칭함([기능 요구사항](requirements.md) 참고).
        - `needsDetails(info, keywords)`: 키워드마다 "조회 뒤에 가릴 수 있음"과 "조회 결과와 상관없이 가림"을 구해, 둘의 결론이 다를 때만 조회함. 채널을 모르는 카드에 화이트리스트가 서로 다른 키워드가 함께 걸리면 필요 없는 조회를 할 수 있으나 판정은 틀리지 않음.
        - `utils/settings.ts`, `utils/types.ts`: `unofficialApiEnabled`(기본 true), `logLevel`(`"off" | "error" | "info" | "debug"`, 기본 `"off"`)과 setter 추가. `partialize`에도 두 필드를 추가함. persist 기본 병합이 새 필드를 채우므로 version은 1을 유지함.
        - `utils/logger.ts`(신규): 단계별 콘솔 출력. 정보 로그는 영상당 한 번만 남김. Chrome 콘솔은 `console.debug`를 기본으로 숨기므로 디버그 단계도 `console.log`를 씀.
        - `entrypoints/content.ts`: `judgeCard`는 조회한 값이 있으면 합쳐서 바로 확정하고, 없으면 카드 글자로 임시 판정한 뒤 `needsDetails`일 때만 조회함. 응답이 오면 카드가 페이지에 있을 때만 `processCard`를 다시 실행해 카드의 영상 ID, 토글, 키워드를 새로 읽음. 조회에 실패하거나 토글이 꺼져 있으면 `judgeByCard`(기존 oEmbed 흐름)를 씀. 누적 기록(`reportHidden`)은 확정된 가림만 함.
        - 기존 버그 수정(사용자 결정): `onFinishHydration`이 설정이 바뀔 때마다 호출되어 `start()`가 다시 실행되고 구독과 감시자가 쌓이던 문제. 첫 호출 때 해제함.
        - 테스트: `utils/match.test.ts`, `utils/playerApi.test.ts`, `utils/logger.test.ts`, `e2e/fixtures.ts`의 player 응답 헬퍼(`routeYoutube`의 `players` 인자), `e2e/content.spec.ts`(설명에만 키워드가 있는 추천·쇼츠 카드가 가려짐, 응답이 실패해도 제목 판정 유지, 기간 7일에서 오래된 쇼츠는 안 가려짐).
    - F3. 실험실 화면 (완료·사용자 승인됨, 2026-12-23, 커밋 413f32f. 결과와 한계는 [검증 현황](verification.md) F3 절 참고)
        - `components/Slider.tsx`(신규): 투명한 네이티브 `input[type=range]`를 맨 위에 깔고 선·눈금·손잡이는 span으로 그림. 입력이 단계 글자까지 덮어 글자를 눌러도 값이 바뀜(사용자 결정). `aria-valuetext`는 단계 이름임.
        - `entrypoints/options/pages/ExperimentalPage.tsx`: `DisplayPage.tsx`의 행 구조와 `Toggle`을 재사용해 비공식 API 토글과 로그 슬라이더를 구현함. Data API 행은 9단계에서 구현함. 창이 좁아 설명 폭이 240px보다 작아지면 슬라이더가 설명 아래로 내려감.
        - `entrypoints/options/pages/DisplayPage.tsx`: 행의 제목과 설명 간격을 실험실과 같은 4px로 맞춤(사용자 결정).
        - 탭 아이콘: `assets/icons/science.svg`(Figma 46:340)를 추가하고 `components/Icon.tsx`와 `entrypoints/options/Drawer.tsx`에 연결해 임시 글자 "실"을 바꿈.
        - 테스트: `e2e/options.spec.ts`(토글과 슬라이더 값 유지, 키보드·글자·눈금 조작, 눈금과 손잡이 위치, 좁은 창), `e2e/content.spec.ts`(토글을 끄면 요청 0건, 다시 켜면 열린 탭에서 가려짐, 로그 단계별 출력), `e2e/options-icons.spec.ts`(서랍 아이콘 5개).
    - F4. 검증·문서 (완료, 2026-12-23. 결과는 [검증 현황](verification.md) F4 절 참고): 정적 검사, 단위, E2E 통과. 실제 유튜브(Firefox)의 검색·추천·홈·쇼츠에서 설명에만 키워드가 있는 카드가 가려지는 것을 에이전트가 비로그인으로 확인함. 로그인 상태, 구독 화면, 실제 설정 페이지는 사용자가 확인함. 코드 수정은 없음.

9. 실험실 YouTube Data API (선택 기능. 완료, 2026-12-23. Figma 시안은 F1에서 확정됨, [디자인](design.md) 실험실 절)
    - 결정(사용자, 2026-12-23)
        - 조회 순서는 비공식 API → Data API → 카드 글자. 두 토글은 독립임.
        - 영상 태그는 검사하지 않음. 게시 시각은 카드에 없을 때만 채움. 진행 중이거나 예정된 라이브의 게시 시각은 쓰지 않음. F의 결정과 같음.
        - 화이트리스트는 @핸들로 비교함. `videos.list` 응답에는 채널 ID만 있고 핸들이 없으므로, 카드에 채널이 없으면 기존 oEmbed 조회를 씀. `channels.list`와 채널 ID 비교는 쓰지 않음.
        - 응답은 탭 메모리에만 캐시함. storage.local에 7일 저장하려던 계획은 버림.
        - API 키는 `settings`와 별도 항목(`dataApiKey`)에, 켜기 상태는 `settings.dataApiEnabled`(기본 끔)에 저장함.
        - 키는 입력이 1초 멈추거나 입력란을 벗어날 때 저장하고, 요청 1건(1유닛)으로 확인함. 저장된 키가 있는 채로 토글을 켤 때도 확인함.
        - 오류 문구는 잘못된 키, 한도 초과, 그 밖의 거부 3가지임. 네트워크·서버 오류는 화면에 표시하지 않고 콘솔 로그에만 남김.
        - 멈춤: 잘못된 키는 키가 바뀌거나 토글을 다시 켤 때까지, 한도 초과와 거부는 1시간, 네트워크·서버 오류는 5회 연속 실패하면 5분.
        - Firefox에서는 토글을 켤 때 선택 데이터 권한 `websiteContent`의 동의를 요청하고, 거부하면 꺼진 채로 둠.
        - 구버전 브라우저용 우회 코드를 쓰지 않음. 최신 문법을 쓰고 최소 버전을 올림(Chrome 152, Firefox 140).
    - 9a. 조회 로직 (완료, 커밋 edf3626)
        - `utils/dataApi.ts`(신규, background 전용): `lookupVideos(videoIds)`가 `videos.list`(`part=snippet`, `fields`로 필요한 값만)를 부르고, `checkApiKey()`가 멈춤 상태를 지운 뒤 확인 요청 1건을 보냄. 키는 `X-Goog-Api-Key` 헤더로만 보냄. `host_permissions`는 추가하지 않음.
        - `utils/dataApiClient.ts`(신규, content 전용): 100ms 동안 모아 최대 50개씩 background에 보냄. 결과는 "아직 모름"(`undefined`)과 "실패했거나 지금 조회할 수 없음"(`null`)을 구분함. 구분하지 않으면 같은 카드를 계속 다시 조회함.
        - `utils/dataApiStorage.ts`(신규): 키와 멈춤 상태(`dataApiStatus`)를 읽고 쓰고 감시함. 상태가 바뀌면 열린 유튜브 탭이 모두 다시 조회하므로, 같은 상태는 다시 쓰지 않음.
        - `utils/messages.ts`: `data-api/lookup`, `data-api/check-key` 메시지. `entrypoints/background.ts`와 `entrypoints/content.ts`의 `onMessage` 리스너는 Promise를 반환해 응답함. `async` 함수로 만들면 다른 메시지에도 응답하게 되므로 일반 함수로 둠.
        - `entrypoints/content.ts`: 비공식 API로 못 읽은 영상만 Data API로 조회함.
    - 9b. 화면과 동의 (완료, 커밋 4f83cb8)
        - `entrypoints/options/pages/DataApiRow.tsx`(신규): 토글, 링크 2개, 키 입력란, 오류 문구. 저장 대기 중인 키는 타이머와 blur 중 먼저 온 쪽이 한 번만 저장함.
        - `utils/dataConsent.ts`(신규): Firefox에서만 동의를 요청하고 확인함. 다른 브라우저는 동의한 것으로 봄. background는 조회하기 전마다 동의를 확인하고, 없으면 `no-consent`로 멈춤.
        - `utils/useDataApiError.ts`(신규): 멈춤 상태를 읽어 화면에 오류를 표시함.
        - `components/TextInput.tsx`(비활성 모양), `assets/theme.css`(`text-hyperlink` 토큰), `wxt.config.ts`(최소 버전과 `data_collection_permissions`).
    - 9c. 검증·문서 (완료): 사용자가 실제 API 키와 실제 브라우저로 확인함. 확인 중 찾은 오류 깜빡임을 고침. 결과는 [검증 현황](verification.md) 9단계 절 참고.
10. 동기화 (완료·사용자 승인됨, 2026-12-24, 커밋 `2d8f35f` "feat: add settings sync")
    - 결정(사용자, 2026-12-24): 동기화 대상은 `keywords`, `revealOnHover`, `unofficialApiEnabled`. 기기별 제외 항목은 `enabled`, `dataApiEnabled`, `logLevel`, `dataApiKey`, `dataApiStatus`, `stats`. 최초 동기화 시 양쪽에 키워드가 있으면 병합(중복 키워드와 단일 설정은 원격 우선), 용량 초과 등 오류 시 background 콘솔에 `console.error` 기록 후 `storage.local` 유지.
    - `utils/sync.ts`(신규): `storage.sync` 저장 구조(`sync:prefs` 메타데이터 + 키워드 1개당 `kw:<id>` 1개)와 `storage.local` 기기별 초기화 플래그(`syncInitialized: boolean`)를 정의하고, 파싱·직렬화·순서 복원·최초 병합·diff 계산 순수 함수 및 `initSync`, `pushLocalToSync`, `pullSyncToLocal`을 구현함. 모든 `browser.storage.sync` 접근 오류는 `try/catch`로 잡아 `console.error("Failed to sync settings", error)`를 기록하고 `storage.local`은 건드리지 않고 반환함.
    - `entrypoints/background.ts`: 동기화 전용 `syncQueue`와 `enqueueSync`를 추가하고, `browser.storage.onChanged` 리스너를 동기 등록해 `local`의 `settings` 변경 시 `pushLocalToSync`, `sync`의 `sync:prefs`/`kw:*` 변경 시 `pullSyncToLocal`을 직렬화해 실행하며, 시작 시 `enqueueSync(initSync)`를 호출함.
    - 테스트: `utils/sync.test.ts`(신규, 순수 함수 단위 테스트 및 인메모리 저장소 목 비동기 시나리오 6종), `e2e/sync.spec.ts`(신규, UI 조작 ↔ `chrome.storage.sync` ↔ `chrome.storage.local` 반영 및 로컬 전용 설정 제외·유지 검증 2건).
11. 마무리 (완료, 2026-12-24): 미사용 템플릿 파일 4개(`assets/react.svg`, `public/wxt.svg`, `entrypoints/popup/App.css`, `e2e/example.spec.ts`) 삭제 완료(사용자 직접 삭제), 최종 자동 검사(`tsc --noEmit`, `vitest` 211/211, `wxt build`, `wxt build -b firefox`, Chromium E2E 54/54 전건 통과) 및 인수인계 문서(`HANDOFF.md`, `docs/handoff/plan.md`, `docs/handoff/verification.md`) 갱신.

## 구현 시 참고

- entrypoints: background.ts(누적 기록), content.ts(유튜브 카드 판정·가림), popup/(팝업), options/(설정 페이지). 모두 구현됨
- zustand persist는 비동기이므로 읽기/쓰기 전에 hydration을 기다린다. rehydrate는 저장소에 쓰지 않는다(버전 마이그레이션 때 제외)
- pnpm add는 샌드박스에서 저장소 잠금 파일 쓰기에 실패했다(사용자가 직접 실행해 설치함)
- eslint.config.ts의 .output 제외는 사용자가 추가했다
- AGENTS.md: 브라우저는 Firefox, 패키지 매니저 pnpm, WXT 자동 임포트
