# AGENTS.md

This file provides guidance to AI agents(Claude Code, Codex, Antigravity, etc.) when working with code in this repository.

- 제품 스펙의 원천은 `HANDOFF.md`(한국어)임. 작업 전 읽는 것을 추천함.

## 환경

브라우저는 별도 지시가 없으면 Firefox를 사용함.

## 디자인

Figma를 읽음.

- Figma 파일 키: `nS7jh69ZtEPoIEWSRSdqdl` (노드 ID는 HANDOFF.md 참고).

## 코드 컨벤션

- `.editorconfig` 따름: 들여쓰기 4칸, LF, utf-8, 파일 끝 개행. Prettier도 이 설정을 읽음. 기존 코드는 큰따옴표 사용.
- WXT 자동 임포트 사용: `defineBackground`, `defineContentScript`, `browser`는 import 없이 씀.
- WXT API는 `wxt-docs` 스킬로 설치된 버전에 맞춰 확인함.
