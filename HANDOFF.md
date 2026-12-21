# HANDOFF (2026-12-21)

## 현재 상태

- 설명 검사·Data API 계획 보강 반영됨(2026-12-21). `utils/match.ts`에 `description` 필드와 설명 검사까지 구현함.
- 4단계(content script, 일반 영상 카드) 구현 완료, 사용자 승인 후 커밋함(6f7e92b "feat: add card hiding"). 설명 검사 변경은 커밋 53b6b6f.
- 5단계(쇼츠 카드) 구현 완료. 아직 커밋 안 함. 정적 검증(compile/lint/test/build)만 통과. 실제 브라우저 검증은 7단계(설정 페이지) 구현 이후 일괄 예정.
- 6단계(차단 개수)부터 미구현. 다음은 6단계다.
- 디자인 확정.
- 검증(2026-12-21, 5단계 구현 후 마지막 실행): pnpm compile 통과, pnpm lint 통과, pnpm test 32/32 통과, pnpm build:firefox 통과. 실제 유튜브 DOM·CSS 검증은 7단계 이후 일괄 예정(아래 "4단계 검증 현황과 알려진 문제", "5단계 검증 현황" 참고).
- Figma: https://www.figma.com/design/nS7jh69ZtEPoIEWSRSdqdl/stop-yt-spoilers (fileKey nS7jh69ZtEPoIEWSRSdqdl, Page 1 = 0:1)

## 구현 계획

각 단계가 끝나면 멈추고 사용자 승인을 받는다. 다음은 6단계다.

- 1~5단계 완료: 유튜브 DOM 조사, 데이터 기반(zustand, vitest, utils/{types,storage,settings}.ts, storage 권한), 매칭 utils/match.ts + 테스트(제목·해시태그·설명 검사, 설명은 `VideoInfo.description`으로 받음). 4단계 구현물: entrypoints/content.ts, assets/content.css, utils/extract.ts, utils/oembed.ts. 5단계 구현물: utils/extract.ts, entrypoints/content.ts (assets/content.css는 수정 안 함).

4. content script (일반 영상 카드): entrypoints/content.ts 대상 `*://*.youtube.com/*`, MutationObserver + 카드 재사용 시(href 변화) 재판정. 가림은 카드의 `data-syspoiler="all|thumbnail"` 속성 + CSS(중앙 visibility_off 아이콘 포함). 전체 끄기·마우스를 올려서 보기는 `<html>`의 `data-syspoiler-off`/`data-syspoiler-hover` 속성. 검색 카드(`ytd-video-renderer`)의 `.metadata-snippet-text`를 `VideoInfo.description`으로 전달. 시청 추천 채널 핸들은 content에서 ky로 `/oembed` 조회(영상 ID별 메모리 캐시, 확인 전까지 가림). 광고(`스폰서`)·믹스 재생목록 카드는 처리하지 않음(사용자 결정). 가림 카드 미리보기 차단: 마우스를 올려서 보기 꺼짐일 때 window capture `mouseenter`에서 stopImmediatePropagation. 켜짐일 때는 허용하고 JS `mouseover` 추적(`trackReveal`)으로 `data-syspoiler-revealed` 속성을 달아 해제 상태를 유지.
5. 쇼츠 카드 (쇼츠 선반·검색 결과. /shorts/ 재생 화면은 범위 밖). 구현: `ytm-shorts-lockup-view-model-v2`를 `ExtractedCard.kind: "shorts"`(`SHORTS_CARD_TAG`)로 인식, 쇼츠 v2를 품은 `ytd-rich-item-renderer`는 `findCards`에서 제외(홈 쇼츠 선반·채널 쇼츠 탭 이중 처리 방지), 영상 ID는 `/shorts/ID`에서 읽음, 메타 선택자 `.shortsLockupViewModelHostMetadataSubhead` 추가. `readChannel`은 시청 추천만 페이지 URL 폴백에서 제외. oEmbed 조건을 `kind === "standard" || info.channel !== null`로 바꿔 쇼츠도 `fetchChannelHandle`(무수정 재사용)으로 핸들을 조회하고, 확인 전까지 가림.
6. 차단 개수: 현재 탭은 content가 보관해 메시지로 응답, 누적은 background.ts가 단독 기록
7. 설정 페이지: 기존 entrypoints/options 템플릿 교체(탭에서 열기, manifest.type 메타 제거), react-router HashRouter, Tailwind 토큰, components/. 입력 검증(중복 키워드, 핸들 형식)은 여기서 처리
8. 팝업 4상태 (7단계 컴포넌트 재사용)
9. 실험실 (YouTube Data API, 선택 기능): 설정 페이지 `실험실` 탭에 `YouTube Data API 사용` 토글(기본 끔)과 API 키 입력란. background.ts가 googleapis.com의 videos.list(part=snippet,liveStreamingDetails)를 최대 50개씩 배치 호출, channels.list(forHandle)로 화이트리스트 핸들을 채널 ID로 변환·캐시. 설명·태그는 키워드 검사에, 업로드·라이브 시각은 기간 판정에 카드 텍스트보다 우선. 응답 캐시는 storage.local(영상 ID별 7일, 최대 2000개, 구현 전 용량 재검토). 실패·한도 초과 시 기존 방식으로 되돌림. Figma 시안을 먼저 추가하고 확인받음
10. 동기화: background.ts가 local ↔ storage.sync 반영, 키워드 1개당 항목 1개(8KB 제한), 새 기기의 빈 설정이 원격을 덮어쓰지 않게, 용량 초과 시 local 유지. API 키·켜기 상태는 sync 제외
11. 마무리: HANDOFF 갱신, 안 쓰는 템플릿 파일(assets/react.svg, public/wxt.svg, App.css) 삭제 요청

## 기능 요구사항

- 차단 대상은 키워드
- 키워드별로 다음을 설정한다
    - 가릴 대상: `전체` / `섬네일만` (기본값 `전체`)
    - 채널 화이트리스트
    - 업로드 기간(상대 기간)
- `전체`: 섬네일과 제목을 블러 처리. 채널명·조회수·업로드일·영상 길이는 그대로 표시한다 (채널명은 가리지 않는다는 사용자 결정 포함).
- `섬네일만`: 섬네일만 블러 처리. 제목은 그대로 표시한다.
- 블러된 섬네일 중앙에 흰색 48px `visibility_off` 아이콘을 표시한다.
- 전역 설정 `마우스를 올려서 보기` (기본 끔): 켜면 가려진 카드에 마우스를 올리는 동안만 블러와 아이콘을 제거한다. 별도 버튼은 없다.
- 업로드 기간: 숫자 + 단위(일/주/개월) "이내". 비우면 전체 기간.
- 전체 켜기/끄기 (신규 기능, 팝업 헤더 토글). 기존 요구사항에는 없었다.
- 차단된 영상 개수 표시 (팝업): 현재 탭 기준 개수 + 누적 개수 (누적은 영상 ID로 중복 제거, 초기화 없음).
- 실험실 (신규 기능): Data API 사용 토글 + API 키 입력, 기본 끔, 기기별(sync 제외)

## 디자인

### 규칙 (사용자 결정)

- 그레디언트 완전 배제, 흰 배경 + 검은 전경의 플랫 디자인
- 보조 글자·구분선은 회색 허용
- 빨간색은 에러에만 허용 (입력 오류 테두리와 오류 문구)
- 삭제 확인 버튼은 검정 유지
- 모서리는 직각
- 서랍은 화면 왼쪽, 접기 가능. 탭: 차단 목록, 표시 설정, 실험실, 정보
- UI 언어 한국어, 글꼴은 브라우저 기본 sans-serif (Figma에서는 Noto Sans KR로 대체)
- UI 안내 문구는 존댓말("~니다")을 쓴다
- 시안의 숫자·섬네일·채널·영상은 샘플 데이터다.
- 시안은 실제 유튜브와 유사한 라이트 모드(둥근 모서리)로 그린다. 직각·평면 규칙은 확장 프로그램 UI에만 적용한다.

### 토큰과 컴포넌트

- 색 변수와 텍스트 스타일 값은 Figma에서 읽는다. error 색과 Title 스타일은 입력 오류 프레임 13:280의 변수에서 확인된다.
- 컴포넌트는 Components 섹션 4:12에 있다 (Tab, Button, Input, Channel Chip, Keyword Row, 아이콘, Toggle 23:323, Video Card 25:391).
    - Keyword Row 기본 요약값은 "전체 기간".
    - Toggle은 직각이고 disabled는 muted 색. 변형 노드: On=False/True/Disabled-False 29:1058, Disabled-True 29:1056.
    - icon/visibility 23:314는 탭용. icon/visibility_off 23:317은 섬네일 중앙의 흰색 48px 아이콘.
- 호버·포커스는 상태 프레임 13:367(2848×852, specimen)에만 그렸고 컴포넌트 variant는 바꾸지 않았다.

## 화면별 명세

화면 프레임은 1920×1080 (상태 프레임 제외)이다.

### 1. 설정 페이지

- 프레임: 차단 목록 1:2, 차단 목록 (빈 목록) 13:120, 삭제 확인 13:183, 삭제 확인 (펼친 항목) 19:262, 입력 오류 13:280, 정보 4:85, 차단 목록 (서랍 접힘) 4:86
- 서랍: 펼침 (헤더: 메뉴 아이콘 + "Stop YT Spoilers"), 접힘 (아이콘만). 선택 탭은 검정 반전. 콘텐츠는 좌측 정렬.

#### 차단 목록

- 제목 "차단 목록", 설명 "특정 키워드가 포함된 영상을 가립니다."
- 키워드 입력창 "차단할 키워드 입력" + "추가" 버튼
- 키워드 목록 (행: 키워드, 요약, 삭제, 펼침 화살표)
- 요약 표기 예: "최근 7일 · 예외 채널 2개", "전체 기간", "섬네일만 · 전체 기간 · 예외 채널 1개" (예외 채널이 없으면 해당 부분 생략)
    - "섬네일만 · " 접두어는 가릴 대상이 섬네일만일 때만 붙는다

#### 펼친 항목

- "가릴 대상" / [전체|섬네일만] (세그먼트 버튼, 항목 맨 위, 기본 `전체`)
- "업로드 기간" / "최근 이 기간 안에 업로드된 영상만 가립니다. 비워 두면 기간 상관 없이 모든 영상을 가립니다." / [7] [일|주|개월] 이내
- "채널 화이트리스트" / "아래 채널의 영상은 제외합니다." / 칩(@LCK, @LeagueofLegends-Korea) / 입력창 "@핸들" + "채널 추가"

#### 빈 목록

- "차단한 키워드가 없습니다." / "위 입력창에 키워드를 입력해서 시작하세요."

#### 삭제 확인

- 별도 팝업 없이 키워드 행 아래에 인라인으로 표시한다. 문구 "이 키워드를 삭제하시겠습니까?" / [취소] [삭제].
- 이때 행의 삭제 버튼과 펼침 화살표는 숨긴다. 펼친 항목이면 행과 설정 사이에 들어간다.

#### 입력 오류

- 입력창 테두리 2px 빨강 + 아래에 빨간 오류 문구.
- "이미 추가한 키워드입니다." / "@로 시작하는 핸들을 입력해 주세요."

#### 실험실

- 제목 "실험실", 설명 "아직 실험 중인 기능입니다."
- 토글 "YouTube Data API 사용"
- API 키 입력란 (비밀번호형), 오류 한 줄 표시
- Figma 시안 미작성 — 사용자 확인 후 구현

#### 정보

- 이름 Stop YT Spoilers / 버전 0.0.0 / 설명 "키워드로 유튜브 스포일러 영상을 가립니다." / GitHub "저장소 열기 ↗" / 라이선스 "MIT"

### 2. 표시 설정

- 페이지 `표시 설정` 23:389, 프레임 설정 / 표시 설정 23:390
- 제목 "표시 설정" / 설명 "표시 방식을 설정합니다."
- 항목 "마우스를 올려서 보기" / 설명 "가려진 영상에 마우스를 올리면 잠시 가림을 해제할 수 있습니다." / 새 토글 스위치 (기본 끔)

### 3. 팝업 (360×480, Popup Entrypoint)

- 페이지 `팝업` 27:1039. 전 프레임 360×480 고정.
- 프레임: 팝업 / 기본 28:1040, 꺼짐 30:361, 유튜브 아닌 탭 30:383, 키워드 0개 30:406
- 요소 (키워드 추가·목록 없음): 헤더 "Stop YT Spoilers" + 전체 켜기/끄기 토글, 차단된 영상 개수 영역, 마우스를 올려서 보기 토글, 설정 열기 버튼 (하단, 전체 폭 주 버튼)
- 개수 영역은 높이 고정 (4개 프레임 공통). 토글 행이 상태에 따라 움직이지 않는다. 제목 "차단된 영상"과 통계(현재 탭 | 누적)는 가운데 정렬.
- 모든 프레임: 설정 열기는 주(Primary) 버튼.

프레임별 상태:

- 꺼짐: 전체 토글만 꺼진 상태로 변경한다. 나머지 요소는 그대로.
- 유튜브 아닌 탭: 개수 영역에 가운데 정렬 "유튜브 페이지가 아닙니다."만 표시 (제목·현재 탭·누적 없음). 전체 토글은 켜진 상태로 활성.
- 키워드 0개: 개수 영역에 가운데 "차단한 키워드가 없습니다." / "설정에서 키워드를 추가해 주세요." 전체 토글은 비활성(Disabled), 마우스를 올려서 보기 토글은 활성.

### 4. 유튜브 피드

- 페이지 `유튜브피드` 18:322. 프레임: 유튜브 / 홈 25:392, 유튜브 / 홈 (전체 가림) 25:649, 유튜브 / 홈 (섬네일만 가림) 25:921, 상태 / 가림 카드 hover 25:1193
- 시안은 원본 / 전체 가림 / 섬네일만 가림 3가지와, 가림 카드 hover 비교를 보여준다.

## 확정 결정 (사용자)

- 적용 화면: 홈·검색·시청 추천·구독·채널 + 쇼츠
- 업로드 기간 파싱: 한국어·영어 UI
- 저장: Zustand persist + browser.storage.local (웹 localStorage는 content script에서 youtube.com 것이라 쓰지 않는다). 설정·통계 저장
- 동기화: 키워드·표시 설정을 storage.sync에 항상 자동 반영, 마지막 변경 우선. 통계·전체 토글은 기기별. 동기화 UI 없음
- 매칭: 제목 부분 문자열, 대소문자·띄어쓰기 무시, 카드에 보이는 해시태그와 설명도 검사(설명란 전체는 제외. 단 Data API 사용 시 설명 전체 검사). 설명은 키워드별 옵션 없이 항상 검사
- Data API 호출 위치: background
- Data API 응답 전에는 카드를 그대로 표시하고, 응답 후 일치하면 가림 (잠깐 노출되는 한계)
- API 키·켜기 상태는 local 전용 (sync 제외)
- Data API 실패 시 기존 방식으로 복귀하고, 실험실 탭에 오류 한 줄 표시
- Data API 켜짐 시 화이트리스트는 채널 ID 비교 (oEmbed 미사용)
- 키워드 일치 + 업로드일·채널 확인 불가 → 가림
- 시청 추천의 화이트리스트: 키워드가 일치하고 화이트리스트가 있는 영상만 `/oembed?url=...`로 @핸들 조회. 확인 전까지 가려 둔다. 공동 업로드는 대표 채널만 나온다
- 테스트: Vitest (순수 로직)

## 유튜브 DOM 조사 결과 (2026-12-19, 비로그인 Firefox)

| 화면           | 카드 요소                                              | 채널 핸들                | 업로드 시점 |
| -------------- | ------------------------------------------------------ | ------------------------ | ----------- |
| 검색           | ytd-video-renderer                                     | 있음                     | 있음        |
| 검색 속 쇼츠   | ytm-shorts-lockup-view-model-v2                        | 없음                     | 있음        |
| 시청 추천      | yt-lockup-view-model                                   | 없음 (20/20, 채널명만)   | 있음        |
| 채널 동영상 탭 | ytd-rich-item-renderer > lockup                        | 없음 (페이지 URL에 있음) | 있음        |
| 채널 쇼츠 탭   | ytd-rich-item-renderer > 쇼츠 lockup                   | 없음 (URL)               | 없음        |
| 채널 홈        | lockup, 쇼츠 lockup, ytd-channel-video-player-renderer | 일부만                   | 일부        |
| 홈 쇼츠 선반   | ytd-rich-section-renderer > ytd-rich-shelf-renderer > ytd-rich-item-renderer > ytm-shorts-lockup-view-model-v2 | 없음 (링크는 `/shorts/ID`뿐) | 없음 (조회수만) |

- 카드 설명 유무: 검색 카드 있음(`.metadata-snippet-text`, 100~150자에서 잘림, 해시태그는 링크 없이 텍스트 `#LCK`). 시청 추천·홈·구독(로그인, 사용자 콘솔 확인: 홈 62개, 구독 207개 중 0) 없음
- 홈에 광고(`스폰서`)·믹스 재생목록 카드 존재
- `ytd-rich-item-renderer` 안에 `yt-lockup-view-model` 중첩으로 같은 카드가 두 번 잡히므로 바깥만 처리
- 영상 식별·카드 정보는 `a[href^="/watch"]`, `a[href^="/shorts/"]`, `a[href^="/@"]` 기준
- 채널 탭 정렬 변경 시 30개 카드가 같은 DOM 노드에 링크만 바뀌었다
- -v2 쇼츠 요소 안에 구버전 요소가 중첩되므로 바깥 것만 처리한다
- 채널 핸들 우선순위: 카드 링크 → 채널 동영상/쇼츠 탭 URL → oEmbed
- 한국어 표기: `17시간 전`, `스트리밍 시간: 8개월 전`, `예정일: 26. 12. 21. 20:00`, `21명 대기 중`. 영어: `10h ago`, `56 min ago`, `3w ago`, `2mo ago`, `Streamed 1d ago`
- 확인하지 못한 것: 영어 초·년 단위 표기, 라이브 시청자 수 표기 (4단계에서 사용자 확인 요청)
- 쇼츠 추가 조사(2026-12-21, Firefox): 검색 쇼츠는 `grid-shelf-view-model` 안에 있음. 검색 쇼츠 메타는 "조회수 2만회 · 3일 전"으로 업로드 시점이 있지만, 홈·채널 쇼츠 탭은 "조회수 N회"만 있음. 쇼츠 제목은 섬네일 밖(OutsideMetadata)에 있어 `전체`/`섬네일만` 구분이 그대로 됨. 카드 안 링크는 `/shorts/ID`뿐(`/watch`, `/@` 없음).

## 구현 전 확인할 사실

- videos.list가 part 개수와 무관하게 호출당 1유닛인지
- 일일 기본 한도 1만
- 1회 최대 50개 ID
- channels.list forHandle 지원·비용
- storage.local 용량 (2000개 캐시)
- 위 항목은 모두 문서로 확인하지 않음

## 4단계 검증 현황과 알려진 문제

**알려진 버그 (미해결, 사용자가 나중에 처리하기로 함)**

- 증상: 마우스를 올려서 보기를 켠 채 가림 카드 썸네일에 호버하면 설명란 블러가 잠깐 풀렸다가 다시 걸림.
- 원인(Firefox에서 관찰): 호버 약 100ms 뒤 유튜브 미리보기가 시작되는데, 미리보기 요소는 카드 자손이 아니라 `ytd-app > div#video-preview > ytd-video-preview-loader > ...` 전역 컨테이너에 붙어 썸네일 위에 뜸. 포인터가 오버레이로 넘어가 카드가 `:hover`를 잃어 CSS가 블러를 다시 건다.
    - 확장이 켜진 상태에서 블러가 되돌아가는 순간은 직접 캡처하지 못함(조사 페이지에 키워드가 없어 확장이 속성을 지움).
- 시도한 수정: `trackReveal`(window capture `mouseover`)로 카드·`#video-preview` 위에 있는 동안 `data-syspoiler-revealed`를 유지하고, CSS 해제 조건을 `[data-syspoiler]:hover`에서 `[data-syspoiler][data-syspoiler-revealed]`로 변경. 이 수정 후 증상이 사라졌는지는 확인하지 못함.
    - 가정: 컨테이너 id가 `#video-preview`, 오버레이가 뜰 때 `mouseover`가 발생함.
- 알려진 한계: 설정이 바뀌면 호버 중이던 카드의 공개 상태가 풀려 다음 mouseover까지 블러가 다시 걸릴 수 있음. 포인터가 창 밖으로 나가면 마지막 카드가 공개 상태로 남을 수 있음.

**검증하지 못한 것**

- 키워드 판정 end-to-end: 설정 UI(7단계)가 없고 Firefox MCP로 임시 설치한 확장의 UUID가 제한돼 `storage.local`에 설정을 주입할 수 없었음. 아래 콘솔 스니펫으로 사용자 확인 필요.
- 가림 카드의 미리보기 차단(`mouseenter` 차단)이 확장 코드로 실제 동작하는지. 임시 페이지 리스너로는 `mouseenter` 하나만 막아도 검색·홈에서 미리보기가 안 뜨는 것을 확인함. 시청 추천 카드(`yt-lockup-view-model`)는 확인 못 함.
- 홈·시청 추천·채널 페이지의 선택자, oEmbed 경로, 카드 재사용(채널 정렬 변경), 광고·믹스 건너뛰기.
- `visibility_off` 아이콘 경로를 Figma 23:317과 대조하지 않음(Material Icons 경로를 기억으로 옮김). 블러 강도는 썸네일 16px, 제목·설명 6px로 임의 지정함.
- 영어 UI의 초·년 단위, 라이브 시청자 수 표기.
- 위 미검증 항목과 아래 콘솔 스니펫 확인은 7단계(설정 페이지) 구현 이후 일괄 검증 예정.

사용자 확인용 콘솔 스니펫(확장 디버그 콘솔, `pnpm dev:firefox` 후 about:debugging에서 실행. zustand persist 형식 기준으로 작성했으며 실행 확인은 안 함):

```js
await browser.storage.local.set({
    settings: JSON.stringify({
        state: {
            enabled: true,
            revealOnHover: false,
            keywords: [
                {
                    id: "t1",
                    text: "LCK",
                    target: "all",
                    period: null,
                    channels: [],
                },
            ],
        },
        version: 1,
    }),
});
```

**확인된 것**

- 검색 결과 카드 선택자: 카드 `ytd-video-renderer`, 제목 `#video-title`, 메타 `#metadata-line`, 설명 `.metadata-snippet-text`, 썸네일 `ytd-thumbnail` > `a#thumbnail` > `yt-image` > `img`. 채널 링크 href는 퍼센트 인코딩(`/@%ED%95%91...`)이며 구현이 디코딩함.
- CSS(수동으로 속성을 단 상태): 썸네일 블러, 중앙 아이콘 1개, `all`은 제목·설명도 블러, 채널명·조회수·업로드일·길이는 그대로. `a#thumbnail`까지 선택하면 아이콘이 중복 렌더링돼 `ytd-thumbnail`·`yt-thumbnail-view-model`만 씀.
- 매 스캔에서 키워드가 없으면 카드의 `data-syspoiler`가 지워짐(스캔 파이프라인 작동 확인).

**코드 메모**

- `"data-syspoiler-off"`, `"data-syspoiler-hover"` 리터럴이 `entrypoints/content.ts`의 `blockPreview`·`trackReveal`·`syncRootAttributes`와 `assets/content.css`에 흩어져 있음. 상수화 필요(7단계 전).
- WXT는 `entrypoints/` 바로 아래의 CSS를 별도 엔트리포인트로 인식해 `content.ts`와 이름이 겹치면 빌드가 실패함. 그래서 CSS는 `assets/content.css`에 두고 `import "../assets/content.css"`로 불러옴(manifest의 `content_scripts[].css`에 자동 등록됨을 확인).
- 4단계는 `wxt-docs` 스킬을 읽기 전에 구현해 CSS 위치 오류가 났음. WXT 코드를 쓰기 전에 `wxt-docs`를 먼저 읽을 것.

## 5단계 검증 현황

**확인된 것 (2026-12-21)**

- pnpm compile, pnpm lint, pnpm test 32/32, pnpm build:firefox 통과. 정적 검증만 완료했고 실제 브라우저 동작은 아직 확인하지 않음.
- Firefox DOM 조사로 쇼츠 선반·검색 쇼츠·채널 쇼츠 탭 선택자 확인(위 DOM 조사 결과 참고).
- oEmbed: `/shorts/ID`와 `watch?v=<쇼츠ID>` 모두 200, `author_url`에 핸들 있음.

**7단계 이후 일괄 검증 예정**

- 쇼츠 카드의 가림 CSS와 중앙 아이콘 위치 실제 적용. `assets/content.css`는 수정하지 않았고, 기존 `h3`·`yt-thumbnail-view-model` 규칙이 쇼츠에도 적용될 것으로 추정만 함.
- 쇼츠 카드의 `mouseenter` 미리보기 차단.
- 구독 화면 쇼츠 선반(로그인 DOM 필요).
- `/watch` 없이 `/shorts/` 링크만 있는 일반 카드가 있으면 쇼츠로 분류되는지.
- 키워드 판정 end-to-end.
- 홈·채널 쇼츠 탭은 업로드 시점이 없어 기간 설정 키워드가 "확인 불가 → 가림"으로 처리됨. 이 동작이 의도와 맞는지도 그때 확인.

## 구현 시 참고

- entrypoints: background.ts, content.ts(example.com 템플릿), popup/, options/(이미 있음, popup과 같은 템플릿)
- zustand persist는 비동기이므로 읽기/쓰기 전에 hydration을 기다린다. rehydrate는 저장소에 쓰지 않는다(버전 마이그레이션 때 제외)
- pnpm add는 샌드박스에서 저장소 잠금 파일 쓰기에 실패했다(사용자가 직접 실행해 설치함)
- eslint.config.ts의 .output 제외는 사용자가 추가했다
- AGENTS.md: 브라우저는 Firefox, 패키지 매니저 pnpm, WXT 자동 임포트
