# 구현 계획

현재 진행 단계: 8단계(팝업, WIP). 코드 구현은 완료됐고 브라우저 검증 전이며 사용자 승인 전이다. 7단계(7a~7c)는 완료됐고, 7c는 사용자 승인됨(2026-12-21)으로 7단계가 종료됐다.

각 단계가 끝나면 멈추고 사용자 승인을 받는다.

## 완료 (1~6단계, 7a~7c)

- 1~5단계 완료: 유튜브 DOM 조사, 데이터 기반(zustand, vitest, utils/{types,storage,settings}.ts, storage 권한), 매칭 utils/match.ts + 테스트(제목·해시태그·설명 검사, 설명은 `VideoInfo.description`으로 받음). 4단계 구현물: entrypoints/content.ts, assets/content.css, utils/extract.ts, utils/oembed.ts. 5단계 구현물: utils/extract.ts, entrypoints/content.ts (assets/content.css는 수정 안 함).

4. content script (일반 영상 카드, 완료, 커밋 6f7e92b): entrypoints/content.ts 대상 `*://*.youtube.com/*`, MutationObserver + 카드 재사용 시(href 변화) 재판정. 가림은 카드의 `data-syspoiler="all|thumbnail"` 속성 + CSS(중앙 visibility_off 아이콘 포함). 전체 끄기·마우스를 올려서 보기는 `<html>`의 `data-syspoiler-off`/`data-syspoiler-hover` 속성. 검색 카드의 설명(`.metadata-snippet-text`)을 `VideoInfo.description`으로 전달. 시청 추천 채널 핸들은 `/oembed` 조회(영상 ID별 메모리 캐시, 확인 전까지 가림). 광고(`스폰서`)·믹스 재생목록 카드는 처리하지 않음(사용자 결정). 가림 카드 미리보기 차단은 window capture `mouseenter`에서 stopImmediatePropagation. 상세 검증 현황과 알려진 버그는 [검증 현황](verification.md) 참고.
5. 쇼츠 카드 (완료, 커밋 상태 확인 필요. 쇼츠 선반·검색 결과. /shorts/ 재생 화면은 범위 밖): `ytm-shorts-lockup-view-model-v2`를 `ExtractedCard.kind: "shorts"`(`SHORTS_CARD_TAG`)로 인식, 쇼츠 v2를 품은 `ytd-rich-item-renderer`는 `findCards`에서 제외(홈 쇼츠 선반·채널 쇼츠 탭 이중 처리 방지), 영상 ID는 `/shorts/ID`에서 읽음, 메타 선택자 `.shortsLockupViewModelHostMetadataSubhead` 추가. `readChannel`은 시청 추천만 페이지 URL 폴백에서 제외. oEmbed 조건을 `kind === "standard" || info.channel !== null`로 바꿔 쇼츠도 `fetchChannelHandle`(무수정 재사용)으로 핸들을 조회하고, 확인 전까지 가림. 검증 미완료 항목은 [검증 현황](verification.md) 참고.
6. 차단 개수 (완료, 커밋 전. 팝업 UI는 8단계): utils/messages.ts(메시지 타입·가드 `stats/record`, `stats/tab-count`), utils/stats.ts(`STATS_KEY="stats"`, 저장 형식 `{ videoIds: string[] }`, 기기별·상한·초기화 없음), utils/stats.test.ts(mergeVideoIds 6개 테스트), entrypoints/background.ts(`onMessage` 동기 등록, Promise 체인으로 직렬화해 기록), entrypoints/content.ts(`stats/tab-count`은 enabled가 꺼지면 0, 아니면 `[data-syspoiler]` 카드의 고유 영상 ID 수 응답. 확정된 가림만 500ms 디바운스로 묶어 `stats/record` 전송, 전역 끄기 상태에서는 전송 안 함). 검증 미완료 항목은 [검증 현황](verification.md) 참고.
   7a. 설정 페이지 기반 (완료, 커밋 4b2db98): 토큰(`assets/theme.css`), 공용 컴포넌트(`components/`), 서랍, HashRouter, 빈 페이지 틀. 옵션 페이지는 탭에서 열림.
   7b. 차단 목록 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 해시는 커밋 후 기입): validation·summary 순수 함수와 vitest, KeywordRow·KeywordSettings·BlocklistPage. 결정: 키워드 중복은 `normalizeText`(대소문자·띄어쓰기 무시)로 비교하고 공백만 입력은 오류 없이 무시, 핸들은 `@`+공백 없는 1자 이상(중복은 대소문자 무시), 기간은 1 이상 정수만 즉시 저장(비우면 null, 숫자 없으면 단위 비활성, 기본 단위 일), 펼침은 항목별 독립·비영속, 목록은 추가 순서. 브라우저 검증은 7단계 이후 일괄. 후속으로 (a) 키워드 행 전체 클릭 펼침 토글(삭제 확인 중 비활성, hover `hover:bg-line/30`, `select-none`, 삭제 버튼 `stopPropagation`), (b) 채널 화이트리스트 칩 이름 클릭 인라인 수정(`ChannelChip`의 `onEdit?`, 상태는 `KeywordSettings`), (c) 새 ESLint 룰 대응(`FormEvent`→`SubmitEvent`, `webkitMaskImage` 폴백 제거, `content.ts`의 `no-misused-promises` disable 주석)을 했다. 사용자가 디자인을 일부 직접 조정(행 패딩 p-5 등)했으며 Figma 시안과 다르다. 자세한 내용은 HANDOFF 참고.
   7c. 표시 설정·정보·실험실 화면 (완료·사용자 승인됨, 2026-12-21, 커밋 해시는 커밋 후 기입): DisplayPage.tsx("마우스를 올려서 보기" 토글, `revealOnHover` 스토어 연결), AboutPage.tsx(이름·버전은 `browser.runtime.getManifest().version`, 설명, GitHub 링크 https://github.com/pji2918/stop-yt-spoilers 새 탭, 라이선스 MIT, Google 무관 안내 행). 결정: 안내 행은 Figma 시안(4:85)대로 포함, 설명 문구는 시안 문구 사용. ExperimentalPage는 제목·설명만 유지(토글·API 키는 9단계). 정적 검증(compile·lint·fmt:check·build, test 54/54) 통과, 브라우저 검증은 미실시. 후속: `components/Toggle.tsx`의 노브를 `absolute`에서 flexbox(버튼 `flex items-center p-0.5`, `checked`에 따라 `justify-end`/`justify-start`, 노브 `size-4`)로 바꿔 4상태 정렬 비대칭(좌 2px/우 4px, 상 2px/하 4px)을 없앴다. 사용자 제안. 전환 애니메이션은 없음. Toggle 수정 후 정적 검증 재통과.

## 미완료 (7~11단계)

7. (7a·7b·7c 완료·사용자 승인됨. 7단계 종료) 설정 페이지: 기존 entrypoints/options 템플릿 교체(탭에서 열기, manifest.type 메타 제거), react-router HashRouter, Tailwind 토큰, components/. 입력 검증(중복 키워드, 핸들 형식)은 여기서 처리
8. 팝업 4상태 (7단계 컴포넌트 재사용, WIP: 코드 구현 완료, 브라우저 검증 미실시, 사용자 승인 전. 퇴근 전 `wip:` 커밋 예정, 커밋 해시는 커밋 후 기입)
    - 구현물: `utils/popupState.ts`(+`utils/popupState.test.ts`, 우선순위 유튜브 아님 > 키워드 0개 > 기본), `utils/useTabCount.ts`(활성 탭 content에 `stats/tab-count` 전송, 응답 실패는 null로 보아 유튜브 아님 처리, tabs 권한 추가 없음), `utils/useTotalCount.ts`(`readTotalCount` + `watchStorage(STATS_KEY)`), `entrypoints/popup/{index.html,style.css,App.tsx}` 교체(헤더 토글, 개수 영역 h-43 고정, 호버 토글 행, 설정 열기는 `openOptionsPage` 후 `window.close`).
    - 결정: 상태 우선순위는 유튜브 아님이 키워드 0개보다 먼저다. 전체 토글은 유튜브 페이지이면서 키워드 0개인 상태(`noKeywords`)에서만 비활성이다. 개수는 팝업을 열 때 1회 조회하고 누적만 실시간 반영한다.
    - 정적 검증(2026-12-21 16:26): compile·lint·test 58/58·build 통과. `fmt:check`는 `utils/useTabCount.ts` 1개 파일에서 실패했다. 사용자가 `pnpm exec prettier --write utils/useTabCount.ts`를 실행한 뒤 재검증해야 한다.
    - 남은 일: 브라우저 확인(4상태 렌더링, 유튜브 탭 현재 탭|누적, 비유튜브 탭 문구, 키워드 0개 토글 비활성, 설정 열기, 설치 전부터 열린 유튜브 탭은 새로고침 전까지 "아님"으로 보임), 사용자 승인. 미사용 템플릿 파일 `entrypoints/popup/App.css`, `public/wxt.svg`, `assets/react.svg`는 11단계에서 사용자가 직접 삭제한다.
9. 실험실 (YouTube Data API, 선택 기능): 설정 페이지 `실험실` 탭에 `YouTube Data API 사용` 토글(기본 끔)과 API 키 입력란. background.ts가 googleapis.com의 videos.list(part=snippet,liveStreamingDetails)를 최대 50개씩 배치 호출, channels.list(forHandle)로 화이트리스트 핸들을 채널 ID로 변환·캐시. 설명·태그는 키워드 검사에, 업로드·라이브 시각은 기간 판정에 카드 텍스트보다 우선. 응답 캐시는 storage.local(영상 ID별 7일, 최대 2000개, 구현 전 용량 재검토). 실패·한도 초과 시 기존 방식으로 되돌림. Figma 시안을 먼저 추가하고 확인받음. 구현 전 확인 사항은 [Data API 사전 확인](api-notes.md) 참고.
10. 동기화: background.ts가 local ↔ storage.sync 반영, 키워드 1개당 항목 1개(8KB 제한), 새 기기의 빈 설정이 원격을 덮어쓰지 않게, 용량 초과 시 local 유지. API 키·켜기 상태는 sync 제외
11. 마무리: HANDOFF 갱신, 안 쓰는 템플릿 파일(assets/react.svg, public/wxt.svg, App.css) 삭제 요청

## 구현 시 참고

- entrypoints: background.ts, content.ts(example.com 템플릿), popup/, options/(이미 있음, popup과 같은 템플릿)
- zustand persist는 비동기이므로 읽기/쓰기 전에 hydration을 기다린다. rehydrate는 저장소에 쓰지 않는다(버전 마이그레이션 때 제외)
- pnpm add는 샌드박스에서 저장소 잠금 파일 쓰기에 실패했다(사용자가 직접 실행해 설치함)
- eslint.config.ts의 .output 제외는 사용자가 추가했다
- AGENTS.md: 브라우저는 Firefox, 패키지 매니저 pnpm, WXT 자동 임포트
