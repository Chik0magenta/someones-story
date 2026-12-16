# Someone's Story — Playable Prototype v0.1

흩어진 인터넷 기록을 모아 한 사람의 다이어리를 완성하는 웹 추리 게임입니다.
개인정보 보호 인식 제고 캠페인용 프로토타입이며, 정적 사이트(GitHub Pages)로 배포합니다.

> 이 README는 **플레이어에게 결말을 숨기지 않습니다.** 개발·운영용 문서입니다.
> 처음 플레이할 사람에게는 게임 주소만 전달해 주세요.

## 한눈에 보기

| 항목 | 내용 |
| --- | --- |
| 플레이 시간 | 5~10분 (튜토리얼·엔딩 포함) |
| 구성 | 타이틀 → VN 도입부 → 조작 안내 → 가상 브라우저 탐색 + 다이어리 → 제출 → 엔딩(메신저·캠페인·해설) |
| 가상 웹사이트 | 4개 (StorySearch 검색, Daylog 블로그, Moment SNS, 해바라기유치원 홈페이지) |
| 기록 | 문서 18개 + 자동 생성 프로필·블로그 홈 |
| 퍼즐 | 3챕터, 빈칸 7개 (자유 입력) |
| 기술 | React 19 + TypeScript + Vite, JSON 시나리오, Web Audio |
| 서버 | 없음. 로그인·추적·외부 전송 없음. 진행 상황은 브라우저 `localStorage`에만 저장 |

## 실행 방법

Node.js 20 이상이 필요합니다 (개발 환경은 Node 22에서 확인).

```bash
npm install
npm run dev          # 개발 서버 (http://localhost:5173)
npm run build        # 타입 검사 + 프로덕션 빌드 → dist/
npm run preview      # 빌드 결과 미리 보기 (http://localhost:4173)
```

### 시연할 때

게임 화면 위쪽의 진행도 표시(✎ 0/7)를 연달아 5번 누르면 **시연용 · 엔딩으로 바로 가기** 버튼이 나타납니다.
저장된 진행은 바뀌지 않습니다.

### 테스트

```bash
npm test             # 단위 테스트 + 시나리오 데이터 검증 (Vitest)
npm run check:scenario   # 시나리오 데이터 검증만
npm run test:e2e     # 처음부터 끝까지 플레이하는 브라우저 테스트 (Playwright)
```

E2E 테스트는 PC에 설치된 **Microsoft Edge**(`channel: 'msedge'`)를 사용하므로 브라우저를 따로 내려받지 않습니다.
E2E 테스트는 먼저 `npm run build`를 한 뒤, `dist/`를 GitHub Pages처럼 하위 경로(`http://localhost:4174/someones-story/`)에서
띄워(`tests/e2e/serve-subpath.mjs`) 데스크톱(1280×800)과 모바일(375×812) 화면으로 각각 플레이합니다.
Edge가 없는 환경에서는 `npx playwright install chromium` 후 `playwright.config.ts`의 `channel`을 지우세요.

## 배포 (GitHub Pages)

1. 이 폴더를 GitHub 저장소로 올립니다 (`main` 브랜치).
2. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 바꿉니다.
3. `main`에 푸시하면 `.github/workflows/deploy.yml`이 테스트 → 빌드 → 배포를 실행합니다.

`vite.config.ts`의 `base: './'`(상대 경로) 덕분에 `https://<user>.github.io/<repo>/` 같은 하위 경로에서도
별도 설정 없이 동작합니다. 에셋 URL은 모두 `import.meta.env.BASE_URL` 기준으로 만듭니다.

## 이미지·소리 넣기

이미지 34장은 모두 들어 있고(WebP), 음원은 아직 없어 합성음으로 동작합니다.

- **이미지**: 없으면 같은 비율의 플레이스홀더에 ID·설명·해상도·퍼즐 단서가 표시됩니다.
  `public/assets/images/...` 에 `assets.json`의 경로대로 파일을 넣으면 자동으로 교체됩니다.
- **소리**: 없으면 효과음은 Web Audio 합성음, 배경음악은 임시 오르골 합성음으로 대체됩니다
  (사운드 설정에서 끌 수 있음). 엔딩의 방 안 소음(`amb_room`)은 합성하지 않습니다.

필요한 파일 목록과 제작 가이드: [`docs/ASSET_LIST.md`](docs/ASSET_LIST.md)
(`npm run docs:assets`로 JSON에서 다시 생성)

## 폴더 구조

```
├─ index.html
├─ public/assets/            실제 이미지·소리 파일을 넣는 곳 (이미지 34장, 소리는 아직 없음)
├─ src/
│  ├─ data/                  시나리오 데이터 (JSON)
│  │  ├─ assets.json         이미지 명세 34개
│  │  ├─ audio.json          소리 명세 13개
│  │  └─ demo/               인물·사이트·문서·다이어리·대사·엔딩
│  ├─ engine/                화면과 무관한 순수 로직 (검색, 정답 판정, 진행 상태, 통계, 오디오)
│  ├─ app/                   React 컨텍스트와 훅
│  ├─ components/            Browser / Diary / Messenger / VisualNovel / ImageAsset / Common
│  ├─ scenes/                타이틀·도입·게임·엔딩 장면
│  ├─ styles/                CSS (토큰, 장면별 스타일)
│  └─ types/                 시나리오 타입 정의
├─ tests/                    Vitest 단위 테스트, e2e/ Playwright
├─ scripts/gen-asset-list.mjs
└─ docs/                     기획·스키마·시나리오·결정 기록
```

## 문서

| 문서 | 내용 |
| --- | --- |
| [docs/GDD.md](docs/GDD.md) | 게임 디자인 요약 (GDD v0.4 + 프로토타입 명세 반영) |
| [docs/SCENARIO.md](docs/SCENARIO.md) | **스포일러** — 데모 시나리오 전체, 정답과 풀이 경로 |
| [docs/SCENARIO_SCHEMA.md](docs/SCENARIO_SCHEMA.md) | JSON 데이터 작성법 (새 시나리오 만들기) |
| [docs/ASSET_LIST.md](docs/ASSET_LIST.md) | 이미지·소리 제작 목록 |
| [docs/DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md) | 설계 결정과 이유 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 다음 단계 |
| [CLAUDE.md](CLAUDE.md) | 코드 작업 시 지켜야 할 규칙 |

## 개인정보와 안전

- 등장하는 인물·기관·웹사이트·기록은 모두 허구입니다. `.example` 도메인만 사용합니다.
- 게임은 외부 서버로 어떤 데이터도 보내지 않습니다. 분석 스크립트·외부 폰트·외부 API가 없습니다.
- 저장되는 것은 게임 진행 상황과 사운드 설정뿐이며, 브라우저의 `localStorage`에만 남습니다.
  게임 안의 **메뉴 → 기록을 지우고 처음부터 다시** 또는 엔딩의 **처음부터 다시 하기**로 지울 수 있습니다.
- 엔딩의 메시지는 미리 작성된 고정 대사를 게임 화면 안에서 재생할 뿐, 실제로 전송되지 않습니다.
- GitHub Pages 같은 호스팅 서비스는 자체 접속 로그를 남길 수 있습니다. 이는 게임의 데이터 수집과 별개입니다.
