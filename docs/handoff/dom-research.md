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
