# 검증 현황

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
- Firefox DOM 조사로 쇼츠 선반·검색 쇼츠·채널 쇼츠 탭 선택자 확인(DOM 조사 결과 문서 참고).
- oEmbed: `/shorts/ID`와 `watch?v=<쇼츠ID>` 모두 200, `author_url`에 핸들 있음.

**7단계 이후 일괄 검증 예정**

- 쇼츠 카드의 가림 CSS와 중앙 아이콘 위치 실제 적용. `assets/content.css`는 수정하지 않았고, 기존 `h3`·`yt-thumbnail-view-model` 규칙이 쇼츠에도 적용될 것으로 추정만 함.
- 쇼츠 카드의 `mouseenter` 미리보기 차단.
- 구독 화면 쇼츠 선반(로그인 DOM 필요).
- `/watch` 없이 `/shorts/` 링크만 있는 일반 카드가 있으면 쇼츠로 분류되는지.
- 키워드 판정 end-to-end.
- 홈·채널 쇼츠 탭은 업로드 시점이 없어 기간 설정 키워드가 "확인 불가 → 가림"으로 처리됨. 이 동작이 의도와 맞는지도 그때 확인.

## 6단계 검증 현황

**확인된 것 (2026-12-21, 6단계 구현 후, 커밋 전)**

- pnpm compile, pnpm lint 통과. pnpm test 38/38 통과(mergeVideoIds 6개 테스트 포함). pnpm build:firefox 통과. 정적 검증만 완료했고 실제 브라우저 동작은 아직 확인하지 않음.

**7단계 이후 일괄 검증 예정**

- background `stats` 키에 영상 ID가 실제로 누적되는지. 확장 디버그 콘솔에서 `(await browser.storage.local.get("stats")).stats`로 확인.
- `browser.tabs.sendMessage(tabId, { type: "stats/tab-count" })`로 현재 탭 개수가 응답되는지.
- hydration 직후 첫 스캔 전에 개수를 물으면 0 또는 덜 반영된 값이 나올 수 있음(알려진 한계).
- 전송 실패한 ID는 다시 확정되면 재전송됨. background가 중복 제거.
- 시청 추천·쇼츠에서 oEmbed 확정 후에만 누적되는지.
- 전역 끄기 상태에서 누적이 멈추고 개수가 0인지.

**알려진 어긋남**

- 현재 탭 개수는 임시 가림(oEmbed 대기 중)을 포함하고, 누적은 확정된 가림만 포함한다. 그래서 두 값이 잠깐 어긋날 수 있다.

## 7c 검증 현황

**확인된 것 (2026-12-21, 7c 구현 후, 커밋 전)**

- pnpm compile, lint, fmt:check, build 통과. pnpm test 54/54 통과. 정적 검증만 완료했고 실제 브라우저 동작은 아직 확인하지 않음.
- Toggle을 absolute 배치에서 flexbox로 바꾼 후속 수정(사용자 제안) 뒤에도 위 정적 검증을 재통과했다.

**승인됨, 브라우저 검증은 7단계 이후 일괄**

- 표시 설정: "마우스를 올려서 보기" 토글 전환, 새로고침 후 값 유지.
- 유튜브 탭: 토글을 바꾸면 `<html>`의 `data-syspoiler-hover`에 반영되어 마우스를 올려서 보기 동작이 바뀌는지, hover 해제가 맞게 되는지.
- 정보: 버전 표기가 manifest 버전과 일치하는지, GitHub 링크(https://github.com/pji2918/stop-yt-spoilers)가 새 탭으로 열리는지.
- 정보 레이아웃: 행 높이 56px, 하단 안내 행 가운데 정렬이 시안(4:85)과 맞는지.
- GitHub 링크의 `text-inherit` 색이 제대로 렌더링되는지.
- Toggle: 켜짐·꺼짐·비활성 4상태에서 노브 정렬이 좌우·상하 2px로 대칭인지(flexbox 수정 후).
