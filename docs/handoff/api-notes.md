# Data API 사전 확인

9단계 구현 전에만 읽음.

## 구현 전 확인할 사실

- videos.list가 part 개수와 무관하게 호출당 1유닛인지 (비용표에는 1유닛이라고만 나옴)
- 1회 최대 50개 ID
- channels.list의 forHandle 지원
- storage.local 용량 (2000개 캐시)
- 위 항목은 모두 문서로 확인하지 않음

## 확인한 사실 (2026-12-23)

- 출처: https://developers.google.com/youtube/data/determine_quota_cost
    - `videos.list`와 `channels.list`는 호출당 1유닛이다.
    - 기본 한도는 하루 10,000유닛이다(`search.list`와 `videos.insert`는 따로 하루 100회씩). 태평양 시간 자정에 초기화된다.
- API 키 만드는 순서는 https://developers.google.com/youtube/registering_an_application 에 있다. YouTube Data API v3를 켜고, Credentials 페이지에서 Create credentials > API key를 고른다.
