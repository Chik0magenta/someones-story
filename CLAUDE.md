# CLAUDE.md — 이 저장소에서 작업할 때

Someone's Story: 정적 웹 추리 게임 (React 19 + TypeScript + Vite). 개요와 실행법은 README.md.

## 명령어

- `npm run dev` / `npm run build` / `npm run preview`
- `npm run typecheck` — `tsc -p tsconfig.json --noEmit` (TS 7, 단일 tsconfig)
- `npm test` — Vitest (`tests/**/*.test.ts`, node 환경). 시나리오 무결성 검사 포함
- `npm run test:e2e` — Playwright, 설치된 Edge 사용 (`channel: 'msedge'`)
- `npm run docs:assets` — `src/data/assets.json`·`audio.json`에서 `docs/ASSET_LIST.md` 재생성

변경 후에는 최소한 `npm run typecheck`와 `npm test`를 돌린다. 화면을 바꿨다면 `npm run test:e2e`도.

## 구조 원칙

- **엔진과 데이터 분리.** `src/engine/`은 특정 시나리오를 모른다. 인물·문서·정답·대사는 모두 `src/data/demo/*.json`.
  엔진 코드에 '하람', '몽실이' 같은 시나리오 값을 하드코딩하지 않는다.
- 엔진 모듈은 React에 의존하지 않는 순수 함수로 유지한다 (테스트 가능하게). `audio.ts`·`synth.ts`만 브라우저 API를 쓴다.
- 상태는 `engine/progression.ts`의 리듀서 하나. 새 상태는 `GameState`에 넣고 `version`과 `loadState` 호환을 확인한다.
- 엔딩 통계(`engine/stats.ts`)는 반드시 데이터에서 계산한다. 숫자를 대사에 박아 넣지 않는다.
- 데이터 타입은 `src/types/scenario.ts`. 필드를 추가하면 `docs/SCENARIO_SCHEMA.md`도 고친다.

## 콘텐츠 규칙 (반드시 지킬 것)

- 엔딩 이전 콘텐츠(문서, 대사, 다이어리, 이미지 설명 등)에 반전을 드러내는 말을 쓰지 않는다.
  금지어 목록은 `engine/scenarioCheck.ts`의 `SPOILER_TERMS`. 테스트가 자동으로 검사한다.
- 게시자(엄마·이모·친구·유치원)를 나쁜 사람처럼 그리지 않는다. 모두 선의로 공유했다.
- 실존 인물·기관·서비스 이름이나 실제 도메인을 쓰지 않는다. 도메인은 `.example`만.
- 실제 메시지 발송, 외부 링크, 금전 요구, 개인정보 입력 요구를 엔딩에 넣지 않는다.
- 공포 연출(글리치, 빨간 경고, 점프 스케어)을 쓰지 않는다. 반전은 '조용한 대비'로 전달한다.
- 분석·추적 스크립트, 외부 폰트·CDN·API 요청을 추가하지 않는다.

## 퍼즐 데이터 규칙

- 모든 빈칸의 정답은 검색·링크로 도달 가능한 기록에서 확인할 수 있어야 한다 (테스트가 BFS로 검사).
- 텍스트 정답의 `display`는 근거 기록 본문·이미지 단서 중 하나에 실제로 나와야 한다.
- 스크랩은 정답을 자동으로 채우지 않는다. 플레이어가 직접 입력한다.
- 오답에 벌점을 주지 않는다. 피드백은 다정하게.

## 에셋

- 이미지는 항상 `<ImageAsset id="IMG-..."/>`로 그린다. 파일이 없으면 플레이스홀더가 나온다.
- 새 이미지가 필요하면 `assets.json`에 명세를 추가하고 `npm run docs:assets`.
- 외부 이미지·음원을 내려받아 넣지 않는다.

## 스타일

- 색상 토큰은 `src/styles/base.css`의 `:root`. 전반부 따뜻한 팔레트, 엔딩은 `html[data-theme='cold']`.
- 위치를 `transform: translateX(-50%)`로 잡은 요소에 `rise-in` 같은 transform 애니메이션을 같이 걸지 않는다
  (애니메이션이 transform을 덮어써서 위치가 틀어진다). `left:0; right:0; margin:auto`를 쓴다.
- `prefers-reduced-motion`을 존중한다. 색만으로 상태를 표시하지 않는다 (아이콘·문구 병행).
