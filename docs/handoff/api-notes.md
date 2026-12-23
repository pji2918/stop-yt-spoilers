# Data API 조사 결과

## 확인한 사실 (2026-12-23)

- 출처: https://developers.google.com/youtube/data/determine_quota_cost
    - `videos.list`와 `channels.list`는 호출당 1유닛이다.
    - 기본 한도는 하루 10,000유닛이다(`search.list`와 `videos.insert`는 따로 하루 100회씩). 태평양 시간 자정에 초기화된다.
- API 키 만드는 순서는 https://developers.google.com/youtube/registering_an_application 에 있다. YouTube Data API v3를 켜고, Credentials 페이지에서 Create credentials > API key를 고른다.
- 문서에서 확인: 잘못된 요청도 최소 1유닛을 씀. `videos.list`는 한 번에 ID를 최대 50개 받음. `part` 개수에 따라 비용이 달라지는지는 문서에 없음. 응답에는 채널 ID만 있고 @핸들이 없음. Google은 API 키를 URL보다 `x-goog-api-key` 헤더로 보내기를 권함.
- 가짜 키로 측정: 잘못된 키는 HTTP 400이고 `error.details[].reason`이 `API_KEY_INVALID`임. 키가 없으면 403 `ACCESS_DENIED`임. `moz-extension://` 출처의 CORS 사전 요청은 `x-goog-api-key` 헤더까지 허용됨. 그래서 `host_permissions`가 필요 없음.
- Firefox 데이터 전송 동의: manifest의 `data_collection_permissions`에 `required: ["none"]`, `optional: ["websiteContent"]`를 둠. `browser.permissions.request({ data_collection: ["websiteContent"] })`는 사용자 클릭을 처리하는 중에만 부를 수 있고, 허용하면 true, 아니면 false를 돌려줌. 동의 여부는 `browser.permissions.contains()`로 확인함. 사용자는 `about:addons`에서 철회할 수 있음. 데스크톱 Firefox 140부터 지원함. 영상 ID를 Google에 보내는 것이 이 동의 대상인지는 문서에 분명히 나오지 않아, 보수적으로 동의를 받음. 철회할 때 `permissions.onRemoved`가 불리는지는 확인하지 못함.
