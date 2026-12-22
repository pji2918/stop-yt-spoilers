# 검증 현황

## 8단계 및 일괄 브라우저 검증 (2026-12-22)

4~7c 단계의 밀린 브라우저 검증을 8단계(팝업)와 함께 2026-12-22에 진행함. 사용자가 실제 유튜브에서 `pnpm dev:firefox`로 확인함.

**자동 검사 (2026-12-22, 마지막 코드 수정 후)**

- fmt:check, lint, compile, build, build:firefox 통과.
- 단위 테스트 58/58 통과.
- E2E(Chromium) 29/29 통과. 새 E2E는 다음과 같음.
    - `e2e/popup.spec.ts`: 팝업 상태·집계·끄기 갱신·설정 열기.
    - `e2e/options.spec.ts`: 키워드·기간·채널·칩·표시 설정·Toggle 여백·정보.
    - `e2e/content.spec.ts`: 추천 제목, 기간 7일, 채널명 끝 숫자, RD 링크 일반 영상, 묶음 믹스 제외, 설명 해시태그, 요약 감지·블러.
    - 공용 헬퍼는 `e2e/fixtures.ts`의 `addKeyword`, `videoCard`, `routeYoutube`.
- 한계: 유튜브에 실제로 접속하지 않고 고정 HTML로 응답하므로 유튜브 DOM이 바뀌는 것은 잡지 못함.
- 실행: `pnpm build` 후 `pnpm exec playwright test --project=chromium`. Chromium 기동은 샌드박스 해제가 필요함(기존 서술 유지).

**사용자 Firefox 수동 확인 (2026-12-22, 실제 유튜브, `pnpm dev:firefox`)**

통과(1차 또는 수정 후 재확인):

- 팝업: 유튜브 탭의 현재 탭·누적 숫자, 다른 사이트 탭 문구, 설정 열기 후 팝업 닫힘.
- 가림: 채널 동영상 탭(정렬 변경 포함), 쇼츠 카드, 가려진 카드의 미리보기 재생 차단. 검색·홈·재생 화면 추천 목록은 제목 기준으로 통과.
- 마우스를 올려서 보기: 올리면 풀리고 떼면 다시 가려짐.
- 화이트리스트: 검색, 추천 목록, 쇼츠에서 풀림.
- 기간 7일(수정 후 재확인), 전체 끄기 시 가림 해제와 현재 탭 0(실시간 갱신은 수정 후 재확인), 끈 동안 누적 정지.
- 채널 칩: hover 배경, Esc 취소 후 다음 수정의 blur 저장.

수정 후 재확인에서 사용자가 실패로 적은 것은 해시태그 감지뿐임. 나머지(기간, 팝업 갱신 등)는 따로 언급이 없어 통과로 처리하고 사용자 승인을 받음.

7b·7c 화면의 세부 조작(키워드 추가, 행 펼침, 기간 입력, 채널 추가·삭제, 삭제 확인 등)은 개별 기록 없이 같은 방식으로 통과 처리됨. 이 항목들은 `e2e/options.spec.ts`가 자동으로도 검사함.

**실패: 해시태그 감지 (후속 작업 F)**

- 해시태그가 설명에만 있는 영상은 검색의 일부 쇼츠, 홈의 일부 카드, 재생 화면 추천 목록에서 안 가려짐.
- 조사 결과와 후속 방향은 [구현 계획](plan.md) 후속 작업 F와 [유튜브 DOM 조사](dom-research.md) 2026-12-22 절 참고.

**해결된 버그 (2026-12-22 확인)**

- 마우스 올려서 보기에서 썸네일에 1초 이상 올려도 설명란 블러가 깜빡이지 않음. 이전 "알려진 버그(미해결)"의 해결 확인.
    - 원인: 호버 약 100ms 뒤 유튜브 미리보기가 카드 밖 `#video-preview`에 떠서, 포인터가 오버레이로 넘어가면 카드가 `:hover`를 잃고 CSS가 블러를 다시 걸었음.
    - 수정: `trackReveal`(window capture `mouseover`)로 카드·`#video-preview` 위에 있는 동안 `data-syspoiler-revealed`를 유지하고, CSS 해제 조건을 `[data-syspoiler][data-syspoiler-revealed]`로 바꿈.

**알려진 한계 (재확인 안 함)**

- 설정이 바뀌면 호버 중이던 카드의 공개 상태가 풀려 다음 mouseover까지 블러가 다시 걸릴 수 있음.
- 포인터가 창 밖으로 나가면 마지막 카드가 공개 상태로 남을 수 있음.

**미확인 (2026-12-22 기준)**

- 구독 화면 쇼츠 선반(로그인 필요).
- 광고 건너뛰기.
- 진짜 `list=RD` 믹스 카드의 DOM. 일반 재생목록 묶음에서만 묶음 썸네일을 확인함.
- 영어 UI의 초·년 단위 표기와 라이브 시청자 수 표기.
- `visibility_off` 아이콘 경로를 Figma 23:317과 대조하지 않음(Material Icons 경로를 기억으로 옮김). 블러 강도(썸네일 16px, 제목·설명 6px)는 임의 지정.
- 정보 화면 레이아웃(행 높이 56px, 하단 안내 행 정렬, 링크 색)의 시안 대조. GitHub 링크가 새 탭으로 열리는지 확인하지 않음.
- Toggle 비활성 2상태의 노브 정렬(켜짐·꺼짐은 E2E로 확인).
- `/watch` 없이 `/shorts/` 링크만 있는 일반 카드의 쇼츠 분류.
- 업로드 시점이 없는 홈·채널 쇼츠의 "확인 불가 → 가림"이 의도와 맞는지.
- 시청 추천 카드의 미리보기 차단(개별 확인 기록 없음).
- hydration 직후 개수가 덜 반영될 수 있는 한계.
- 전송 실패한 ID의 재전송, 시청 추천·쇼츠의 oEmbed 확정 후에만 누적되는지.

## 4단계 검증 현황과 알려진 문제

위 8단계 절에서 키워드 판정 end-to-end, 가림 카드 미리보기 차단, 마우스 올려서 보기 버그 해결을 확인함. 남은 미확인 항목은 위 8단계 절의 "미확인" 목록에 모음.

**콘솔 스니펫 (참고용)**

설정 화면이 생겨 이제 필수가 아님. 설정 주입이 필요할 때만 참고함. 확장 디버그 콘솔에서 실행하며, `pnpm dev:firefox` 후 about:debugging에서 연다. zustand persist 형식 기준으로 작성했으며 실행 확인은 안 함.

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

- pnpm compile, pnpm lint, pnpm test 32/32, pnpm build:firefox 통과. 정적 검증만 완료했고 실제 브라우저 동작은 아직 확인하지 않음(이후 8단계 일괄 검증에서 쇼츠 가림과 미리보기 차단을 확인함).
- Firefox DOM 조사로 쇼츠 선반·검색 쇼츠·채널 쇼츠 탭 선택자 확인(DOM 조사 결과 문서 참고).
- oEmbed: `/shorts/ID`와 `watch?v=<쇼츠ID>` 모두 200, `author_url`에 핸들 있음.

**미확인**

- 구독 화면 쇼츠 선반(로그인 DOM 필요).
- `/watch` 없이 `/shorts/` 링크만 있는 일반 카드가 있으면 쇼츠로 분류되는지.
- 홈·채널 쇼츠 탭은 업로드 시점이 없어 기간 설정 키워드가 "확인 불가 → 가림"으로 처리됨. 이 동작이 의도와 맞는지.

## 6단계 검증 현황

**확인된 것 (2026-12-21, 6단계 구현 후, 커밋 전)**

- pnpm compile, pnpm lint 통과. pnpm test 38/38 통과(mergeVideoIds 6개 테스트 포함). pnpm build:firefox 통과. 정적 검증만 완료했고 실제 브라우저 동작은 아직 확인하지 않음.

**8단계 일괄 검증에서 확인됨**

- 누적은 팝업 누적 숫자로 확인됨. 현재 탭 개수는 팝업 현재 탭 숫자로 확인됨. 전체 끄기 시 현재 탭 0, 끈 동안 누적 정지 확인됨.

**미확인**

- hydration 직후 첫 스캔 전에 개수를 물으면 0 또는 덜 반영된 값이 나올 수 있음(알려진 한계).
- 전송 실패한 ID는 다시 확정되면 재전송됨. background가 중복 제거. 재전송 동작은 확인 안 함.
- 시청 추천·쇼츠에서 oEmbed 확정 후에만 누적되는지.

**알려진 어긋남**

- 현재 탭 개수는 임시 가림(oEmbed 대기 중)을 포함하고, 누적은 확정된 가림만 포함한다. 그래서 두 값이 잠깐 어긋날 수 있다.

## 7c 검증 현황

**확인된 것 (2026-12-21, 7c 구현 후, 커밋 전)**

- pnpm compile, lint, fmt:check, build 통과. pnpm test 54/54 통과. 정적 검증만 완료했음.
- Toggle을 absolute 배치에서 flexbox로 바꾼 후속 수정(사용자 제안) 뒤에도 위 정적 검증을 재통과함.
- 8단계에서 Toggle 버튼의 `px-1`을 뺌. 노브 여백은 좌우 2px, 상하 3px이 의도다(사용자 결정). 옛 "좌우·상하 2px 대칭" 기준은 폐기.

**8단계 일괄 검증 결과 (2026-12-22)**

- 표시 설정: "마우스를 올려서 보기" 토글 전환과 새로고침 후 값 유지는 `e2e/options.spec.ts`로 확인함. 유튜브 탭에서 토글 전환에 따라 마우스 올려서 보기 동작이 바뀌는 것은 사용자가 확인함.
- 정보: 버전 표기와 저장소 링크 표시는 `e2e/options.spec.ts`로 확인함. GitHub 링크의 새 탭 열림, 레이아웃(행 높이 56px, 안내 행 정렬), `text-inherit` 링크 색은 미확인.
- Toggle: 켜짐·꺼짐의 노브 위치(좌우 2px, 상하 3px)는 `e2e/options.spec.ts`로 확인함. 비활성 2상태는 미확인.
