# AGENTS.md

This file provides guidance to AI agents(Claude Code, Codex, Antigravity, etc.) when working with code in this repository.

- 제품 스펙의 원천은 `docs/handoff/`(한국어)임. 진입점은 `HANDOFF.md` 인덱스임. 작업 전 읽는 것을 추천함.

## 환경

브라우저는 별도 지시가 없으면 Firefox를 사용함.

## 디자인

Figma를 읽음.

- Figma 파일 키: `nS7jh69ZtEPoIEWSRSdqdl` (노드 ID는 `docs/handoff/design.md` 참고).

## 코드 컨벤션

- 코드 작성 전 `wxt-docs` 스킬 읽음.
- `.editorconfig` 따름: 들여쓰기 4칸, LF, utf-8, 파일 끝 개행. Prettier도 이 설정을 읽음. 기존 코드는 큰따옴표 사용.
- WXT 자동 임포트 사용: `defineBackground`, `defineContentScript`, `browser`는 import 없이 씀.

## 팁

- 로그인하지 않은 상태에서는 기본적으로 홈 피드가 카드가 없음.
  영상 몇 개를 보면 홈 피드에 카드가 생김.
