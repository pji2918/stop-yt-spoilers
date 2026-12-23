# 유튜브 DOM 조사

## 유튜브 DOM 조사 결과 (2026-12-19, 비로그인 Firefox)

| 화면           | 카드 요소                                                                                                      | 채널 핸들                    | 업로드 시점     |
| -------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------- | --------------- |
| 검색           | ytd-video-renderer                                                                                             | 있음                         | 있음            |
| 검색 속 쇼츠   | ytm-shorts-lockup-view-model-v2                                                                                | 없음                         | 있음            |
| 시청 추천      | yt-lockup-view-model                                                                                           | 없음 (20/20, 채널명만)       | 있음            |
| 채널 동영상 탭 | ytd-rich-item-renderer > lockup                                                                                | 없음 (페이지 URL에 있음)     | 있음            |
| 채널 쇼츠 탭   | ytd-rich-item-renderer > 쇼츠 lockup                                                                           | 없음 (URL)                   | 없음            |
| 채널 홈        | lockup, 쇼츠 lockup, ytd-channel-video-player-renderer                                                         | 일부만                       | 일부            |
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

## 2026-12-22 추가 조사

8단계 일괄 브라우저 검증 중 확인한 DOM 사실(Firefox, 비로그인)임.

- 메타데이터 줄 클래스 변경: 업로드 시점 줄의 클래스가 `yt-content-metadata-view-model__metadata-row`에서 `ytContentMetadataViewModelMetadataRow`로 바뀌었다. 태그 이름 `yt-content-metadata-view-model`은 그대로다. 코드는 줄 단위 선택자를 태그보다 먼저 보며, 옛 클래스도 함께 본다.
- 태그 전체 텍스트를 쓰면 줄 사이에 공백이 없어 채널명과 업로드 시점이 붙는다(예: 채널명 "Formula 1"과 "3일 전"이 "13일 전"으로 읽힘). 그래서 태그는 줄 단위 선택자 뒤에 둔다.
- 일반 영상 링크에도 `list=RD<ID>&start_radio=1`이 붙는다. 따라서 `list=RD`만으로는 믹스를 판정할 수 없다.
- 재생목록 묶음 썸네일 `yt-collection-thumbnail-view-model`은 일반 재생목록 카드에서 확인함. 진짜 `list=RD` 믹스 카드의 DOM은 확인하지 못함. 코드는 RD 링크이면서 묶음 썸네일이 있을 때만 믹스로 보고, `/playlist` 링크는 재생목록으로 본다.
- 검색 카드의 요약 영역 선택자: 새 영상 요약 `#description-text`, 펼침 영역 `#expandable-metadata`, 챕터 줄 `.metadata-snippet-text-navigation`. 기존 설명 조각은 `.metadata-snippet-text`다. 설명 읽기는 `.metadata-snippet-text, #description-text`를 모두 보고, 블러는 이 선택자들을 대상으로 한다.

**F 조사 결과 (해시태그·설명 감지, 2026-12-22, Firefox, 검색어 `트릭컬`)**

- 카드 35개(쇼츠 17개) 중 글자에 키워드가 없는 카드는 4개(일반 3, 쇼츠 1)다.
- 4개 모두 카드 HTML과 페이지의 `ytInitialData` 카드 데이터에도 키워드가 없다.
- 4개 모두 영상 페이지(`/watch?v=ID`) 응답의 `shortDescription`에 `#트릭컬`이 있다. 선택자 문제가 아니라 카드에 정보가 없는 것이다.
- `<meta name="keywords">`는 4개 중 1개(쇼츠)에 키워드가 없어 설명을 대신하지 못한다.
- 유튜브 탭 안에서 `/watch?v=ID`를 같은 출처 `fetch`로 읽기는 4/4 성공(상태 200)했다. 응답은 압축 해제 기준 영상당 약 1.3~1.8MB다. `credentials: "omit"`으로 부른 시도는 NetworkError로 실패했고, 원인은 확인하지 않았다.
- 홈·추천 카드에 설명이 없는 것은 위 기존 조사와 같다.

## 2026-12-23 내부 API 조사 (후속 작업 F)

비로그인 Firefox의 유튜브 페이지에서 측정하고, 마지막 항목만 확장 content script에서 확인함.

- 요청: `POST https://www.youtube.com/youtubei/v1/player?prettyPrint=false`. 본문은 `{ context: { client: { clientName: "WEB", clientVersion } }, videoId }`. API 키가 필요 없다.
- `hl`은 보내지 않는다. 지원하지 않는 값(`xx-YY`)을 넣으면 정상 영상도 없는 영상과 같은 응답이 온다. `hl`을 빼도 `ko`, `ko-KR`, `en`과 설명이 같았다(영상 4개).
- `X-Goog-FieldMask` 헤더로 필요한 필드만 받는다. 쓰는 필드는 `videoDetails.videoId`, `videoDetails.shortDescription`, `playabilityStatus.status`, `microformat.playerMicroformatRenderer`의 `publishDate`, `ownerProfileUrl`, `liveBroadcastDetails`다.
- 크기: 마스크를 쓰면 전송량이 영상당 약 0.5KB(설명 길이에 따라 다름), 마스크 없이 약 4KB, `/watch` 페이지는 약 136KB다.
- 정확도: `shortDescription`이 `/watch` 페이지의 값과 12/12 일치했다. `playabilityStatus`는 `UNPLAYABLE`이지만 설명은 정상으로 온다. 회원 전용 영상도 같다.
- 없는 영상과 잘못된 ID는 상태 200에 `playabilityStatus.status`가 `"ERROR"`인 값만 오고 `videoDetails`가 없다.
- 연속 요청: 200/200이 상태 200이다. 동시 6개로 80건에 1.8초, 동시 12개로 80건에 1.0초이고, 1건은 중앙값 약 0.13초다.
- 로그인 쿠키 없이(`credentials: "omit"`) 40/40 성공했다.
- `clientVersion`이 `2.20240101.00.00`이어도 동작했다.
- `ownerProfileUrl`은 대부분 `http://www.youtube.com/@핸들`(퍼센트 인코딩)이지만, 핸들이 없는 `/channel/UC…`도 드물게 있다.
- 진행 중인 라이브는 `liveBroadcastDetails`에 `isLiveNow: true`와 `startTimestamp`만 있고 `endTimestamp`가 없다. 24시간 라이브는 `publishDate`가 몇 년 전일 수 있다.
- 추가 감지 효과: 키워드 3개로 270개 영상을 보니, 제목에 키워드가 없는 영상 중 설명의 해시태그로 24개, 설명 본문으로 1개, 영상 태그로 6개가 더 걸렸다.
- 설명 본문 매칭 규칙 비교: 키워드와 무관한 영상 약 470개에서 잘못 걸린 수가 부분 문자열 규칙에서 단어 단위 규칙으로 바꾸면 `T1` 11→0개, `F1` 5→0개, `EPL` 14→2개로 줄었다. 관련 검색 6종에서 실제 관련 영상은 놓치지 않았다. 해시태그만 검사하면 관련 영상 4개를 놓쳤다.
- 확인하지 못한 것: 로그인 상태, 비공개·예정 영상의 응답. 예정 영상은 찾지 못했다.
- 확장 content script에서 보낸 요청도 Firefox 162와 Chromium 161에서 5/5 성공했고 설명 길이가 모두 맞았다. `credentials`가 `omit`이든 `same-origin`이든 결과가 같다.
