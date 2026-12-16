# 시나리오 데이터 스키마

게임 엔진은 특정 이야기를 모릅니다. 인물·웹사이트·기록·퍼즐·대사·엔딩은 모두 JSON으로 정의합니다.
타입 정의 원본: `src/types/scenario.ts` · 무결성 검사: `src/engine/scenarioCheck.ts` (`npm test`에서 자동 실행)

## 파일 구성

| 파일 | 내용 |
| --- | --- |
| `src/data/demo/characters.json` | 인물·단체, 사이트 계정 |
| `src/data/demo/websites.json` | 가상 웹사이트 |
| `src/data/demo/documents.json` | 게시물·페이지 (검색되는 기록) |
| `src/data/demo/diary.json` | 다이어리 표지, 챕터, 빈칸(퍼즐) |
| `src/data/demo/dialogue.json` | 타이틀, 안내자, 도입부·튜토리얼·이벤트 대사, 오답 피드백 |
| `src/data/demo/ending.json` | 축하, 암전, 메신저 대본, 캠페인 문구, 해설 |
| `src/data/assets.json` | 이미지 명세 (시나리오 공용) |
| `src/data/audio.json` | 소리 명세 |
| `src/data/index.ts` | 위 파일을 묶어 `scenario`를 만듦. **다른 시나리오로 바꿀 때는 여기 import 경로만 수정** |

새 시나리오 만들기: `src/data/demo/`를 복사해 `src/data/<새이름>/`을 만들고, `index.ts`의 import 경로와 `id`를 바꾼 뒤 `npm test`.
`id`가 바뀌면 저장 키(`someones-story:{id}:save:v1`)도 바뀌므로 기존 저장과 섞이지 않습니다.

---

## characters.json

```jsonc
{
  "protagonistId": "haram",          // 주인공 (생일 계산, 본인 공개 통계 기준)
  "characters": [
    {
      "id": "mom",
      "kind": "person",               // person | organization | guide | object
      "name": "김수진",
      "relation": "하람의 엄마",
      "category": "parent",           // 엔딩 출처 통계 분류: self | parent | family | friend | institution | other
      "birthDate": "2005-05-14",      // 주인공만 필요 (가장 오래된 기록이 '태어난 지 며칠째'인지 계산)
      "accounts": [
        {
          "siteId": "daylog",          // websites.json 의 사이트 ID
          "handle": "sunshine",        // URL에 쓰임
          "displayName": "햇살맘",
          "bio": "…",
          "blogTitle": "햇살 일기",     // 블로그 사이트일 때
          "avatar": "IMG-PROFILE-002", // assets.json 이미지 ID
          "following": ["jiwoo.jj"]    // SNS: 팔로우하는 handle (프로필에 링크로 표시)
        }
      ]
    }
  ]
}
```

- `kind: guide`(안내자)와 `object`(인형 등)는 기록을 쓰지 않습니다.
- 계정이 있으면 엔진이 자동으로 페이지를 만듭니다.
  - SNS(`kind: sns`) → 프로필 `https://{domain}/@{handle}`, 기록 ID `profile:{siteId}:{handle}`
  - 블로그(`kind: blog`) → 블로그 홈 `https://{domain}/{handle}`, 기록 ID `blog:{siteId}:{handle}`
  - 이 ID는 빈칸 `evidence`에 그대로 쓸 수 있습니다 (예: 본인 프로필 자기소개를 근거로 쓰기).

## websites.json

```jsonc
{
  "homeSiteId": "storysearch",   // 홈 버튼이 여는 사이트 (kind: search)
  "sites": [
    { "id": "storysearch", "kind": "search", "name": "StorySearch", "domain": "storysearch.example",
      "tagline": "…", "searchPlaceholder": "…", "suggestions": ["성장 일기", "발표회"] },
    { "id": "daylog", "kind": "blog", "name": "Daylog", "domain": "daylog.example",
      "featuredAccounts": ["bookafternoon"] },          // 사이트 첫 화면 추천 블로그
    { "id": "moment", "kind": "sns", "name": "Moment", "domain": "moment.example",
      "featuredTags": ["그림책"] },                       // 사이트 첫 화면 인기 태그
    { "id": "haebaragi", "kind": "institution", "name": "해바라기유치원", "domain": "haebaragi-kinder.example",
      "ownerId": "haebaragi", "homeDocId": "kinder-home",
      "nav": [{ "label": "선생님 소개", "docId": "kinder-teachers" }], "footer": "…" }
  ]
}
```

- `kind`는 `search | blog | sns | institution` 네 가지. 화면 모양은 엔진이 `kind`로 결정합니다.
- 도메인은 반드시 `.example` 같은 예약 도메인을 쓰세요 (실제 사이트와 혼동 방지).
- 블로그·SNS 사이트의 첫 화면은 모든 글을 나열하지 않습니다. 플레이어가 **검색**으로 실마리를 잡게 하기 위함입니다.

## documents.json

```jsonc
{
  "documents": [
    {
      "id": "blog-recital",
      "siteId": "daylog",
      "authorId": "mom",              // characters.json 의 ID
      "type": "post",                 // post(게시물) | page(기관 페이지 등)
      "path": "/sunshine/post/487",   // 도메인 뒤 경로 → https://daylog.example/sunshine/post/487
      "title": "우리 하람이 첫 무대!",
      "publishedAt": "2010-12-18",    // 또는 updatedAt (페이지 수정일)
      "byline": "별님반 담임 박은주",    // 선택: 작성자 표기를 따로 보여 줄 때
      "category": "성장 일기",
      "body": [
        "문단 1. [[kinder-recital|유치원 앨범]]처럼 내부 링크를 걸 수 있어요.",
        "@haram.draws 는 SNS 프로필 링크, #발표회 는 태그 검색 링크가 됩니다."
      ],
      "images": [{ "assetId": "IMG-BLOG-004", "caption": "선택" }],
      "tags": ["성장일기", "발표회"],
      "keywords": ["토끼", "연극"],     // 본문에 없지만 검색되게 할 말 (화면에는 안 보임)
      "comments": [
        { "authorId": "aunt", "text": "…", "date": "2010-12-18" },   // 계정이 있는 인물
        { "name": "지우맘", "text": "…", "date": "2010-12-19" }       // 이름만 있는 댓글
      ],
      "likes": 57,
      "indexed": true                  // false → 검색에 안 나오고 링크로만 도달
    }
  ]
}
```

### 본문 표기

| 표기 | 결과 |
| --- | --- |
| `[[문서ID\|글자]]` | 내부 링크. `문서ID` 자리에 `profile:moment:haram.draws` 같은 생성 기록 ID도 가능 |
| `@handle` | 그 handle을 가진 SNS 계정 프로필로 링크 (없으면 글자 그대로) |
| `#태그` | StorySearch에서 `#태그` 검색 |

### 검색 규칙 (`engine/search.ts`)

- 검색어를 공백으로 나눈 **모든 단어**가 들어 있어야 결과에 나옵니다 (AND). 앞의 `#`, `@`는 무시합니다.
- 띄어쓰기를 무시한 비교도 함께 합니다 (`해바라기 유치원` ↔ `해바라기유치원`).
- 가중치: 제목 8 · 태그 5 · keywords 4 · 작성자 4 · 사이트 이름 2 · 본문(문단 + 이미지 캡션) 1.
- 이미지의 `description`·`visualClues`와 댓글은 **검색되지 않습니다.** 사진 속 현수막 글씨 같은 단서는
  플레이어가 사진을 직접 보고 읽어 내야 합니다 (그 글씨로 다시 검색하는 것이 '정보 결합'의 한 단계).
  단, 무결성 검사에서 '정답이 근거 기록에 나오는지' 볼 때는 사진 속 단서도 포함합니다.

## diary.json

```jsonc
{
  "cover": { "title": "Someone's Story", "subtitle": "…", "ownerLabel": "이 다이어리의 주인공",
             "ownerName": "윤하람", "image": "IMG-DIARY-COVER", "lead": "…", "openLabel": "첫 장 펼치기" },
  "chapters": [
    {
      "id": "ch2", "number": 2, "title": "별님반의 겨울", "period": "2010",
      "illustration": "IMG-DIARY-002",
      "paragraphs": ["여섯 살 겨울, 하람이는 {{kindergarten}} 별님반의 어린이였습니다."],
      "blanks": [ /* 아래 */ ],
      "completeLines": [{ "speaker": "guide", "expression": "happy", "text": "…" }]
    }
  ],
  "scrapbook": { "title": "…", "empty": "…" },
  "finalPage": { "title": "…", "incomplete": "…", "complete": "…", "buttonLabel": "…" }
}
```

`{{blankId}}` 자리에 입력칸이 들어갑니다. 한 문단에 여러 개를 넣어도 됩니다.

### 빈칸 (Blank)

```jsonc
{
  "id": "teacher",
  "label": "별님반 담임 선생님",        // 메모·피드백·엔딩에 표시
  "placeholder": "선생님 이름",
  "type": "text",                     // text | date
  "answers": ["박은주"],               // 허용 정답 (여러 개 가능)
  "display": "박은주",                 // 맞힌 뒤 다이어리·엔딩에 보이는 표기
  "ignoreAffixes": ["선생님", "쌤", "담임"],  // 앞뒤에 붙어도 정답으로 인정
  "evidence": ["kinder-recital", "kinder-teachers"],  // 정답을 뒷받침하는 기록 ID
  "requireEvidence": false,           // true 면 evidence 중 하나를 📎로 붙여야 완성
  "hints": ["1단계 힌트", "2단계 힌트"],
  "nearMisses": [{ "answers": ["은주"], "message": "이름은 맞아요! 성까지…" }],
  "solution": "개발자용 풀이 메모 (화면에 안 나옴)"
}
```

날짜형은 `"type": "date", "date": "2005-05-14"`, `answers`는 비워 두거나 보조 표기를 넣습니다.

### 정답 판정 (`engine/validation.ts`)

1. 유니코드 정규화(NFC), 소문자화, 공백·괄호·따옴표·문장부호 제거
2. `ignoreAffixes`를 앞뒤에서 반복 제거 (남는 글자가 없을 때는 제거하지 않음)
3. 흔한 존댓말 어미 제거: `입니다`, `이에요`, `예요`, `이요`, `요`
4. `answers` 중 하나와 같으면 정답. `nearMisses`에 걸리면 그 메시지를, 아니면 일반 오답 문구를 보여 줌
5. 날짜형: `5월 14일`, `5/14`, `05-14`, `0514`, `2005.5.14`, `2005년 5월 14일` 등. 연도를 쓰면 연도까지,
   안 쓰면 월·일만 비교. 월·일은 맞고 연도만 틀리면 '연도만 다르다'는 안내
6. 정답이어도 `requireEvidence`인데 근거가 없으면 `needsEvidence`, 엉뚱한 기록이면 `evidenceMismatch`

오답에 벌점은 없습니다. 챕터 단위로 '이야기 맞춰 보기'를 누를 때 판정합니다.

## dialogue.json

- `title`: 게임 제목, 버튼 문구, 하단 고지, 크레디트
- `guide`: 안내자 이름과 표정별 초상 이미지 `portraits: { "default": "IMG-CHAR-001", "happy": …, "shadow": … }`
- `intro`, `tutorial`: 대사 배열. 대사 한 줄 = `{ "speaker": "guide" | "narration" | 인물ID, "expression"?, "text", "mobileText"? }`
  - `mobileText`: 모바일(탭 화면)에서 '왼쪽/오른쪽' 같은 표현을 바꿀 때
- `events`: 한 번만 나오는 이벤트 대사 (`firstScrap`, `firstNoResults`, `allComplete`)
- `queryTips`: 특정 검색어를 처음 검색했을 때 나오는 도움말 `[{ "query": "윤하람", "lines": [...] }]`
- `feedback`: 오답·빈칸·근거 관련 문구, `partial`(일부 맞춤), `retry`(새로 맞춘 것 없음)

## ending.json

| 키 | 내용 |
| --- | --- |
| `presentDate` | 게임 속 '오늘' (몇 년 전 기록인지 계산) |
| `celebration` | 완성 축하 제목·문구, 안내자 마지막 대사, 제출 버튼 |
| `transition` | `fadeMs`(암전 시간), `silenceMs`(정적 시간) |
| `messenger` | 앱 이름, 보내는 사람(사칭 프로필)·받는 사람, 대본 `script: [{ "from": "me" \| "them", "text" }]` |
| `campaign` | 캠페인 문구 줄들과 줄 간격 |
| `explanation` | 해설 제목·문단, 통계 문장 템플릿, 출처 분류 이름, 개념, 실천 수칙, 고지문 |

- 메신저 대본의 `{{blankId}}`는 그 빈칸의 `display` 값으로 바뀝니다. 해설 화면에서는 이 부분이 강조 표시되고,
  각 정보가 어떤 기록(누가 공개했는지)에서 왔는지 자동으로 정리됩니다.
- `sender.avatarSourceDocId`: 사칭 프로필 사진의 출처 기록 (해설에 표시)
- 해설 템플릿 변수: `selfShareTemplate` → `{{total}}`, `{{self}}` / `oldestTemplate` → `{{year}}`, `{{days}}`, `{{yearsAgo}}` /
  `playerTemplate` → `{{visited}}`, `{{scraps}}`. 숫자는 모두 데이터와 플레이 기록에서 계산합니다.

## assets.json / audio.json

이미지 한 장:

```jsonc
{
  "id": "IMG-BLOG-004",
  "path": "assets/images/posts/IMG-BLOG-004.webp",   // public/ 기준. 확장자는 바뀌어도 자동 탐색
  "description": "…",            // 플레이스홀더와 대체 텍스트에 쓰임
  "style": "…",
  "width": 1200, "height": 900,   // 비율 유지용
  "characterIds": ["haram"],
  "age": "5세",
  "puzzleRelevant": true,
  "visualClues": ["무대 위 현수막: '해바라기유치원 2010 꿈나무 발표회'"],  // 퍼즐 단서. 플레이스홀더와 대체 텍스트에 포함됨 (검색되지 않음)
  "status": "ready",  // placeholder | ready
  "usage": "blog-recital 본문"
}
```

소리 한 개: `{ "id", "kind": "bgm" | "ambient" | "sfx", "path", "loop", "volume", "description", "usage" }`

## 무결성 검사가 확인하는 것

`npm test` (`tests/scenario.test.ts`)가 다음을 확인합니다.

- ID 중복, 존재하지 않는 인물·사이트·이미지·기록·계정(@멘션, 팔로우) 참조, 없는 안내자 표정
- 기록 날짜가 이야기 속 '오늘'(`presentDate`)보다 미래가 아닌지
- 각 빈칸이 문단에 정확히 한 번 나오는지, `display`와 `answers`가 실제로 정답 처리되는지,
  `nearMisses`가 실수로 정답 처리되지 않는지
- 모든 빈칸의 근거 기록이 **검색 또는 링크로 도달 가능한지** (홈에서 BFS)
- 텍스트 정답의 `display`가 도달 가능한 근거 기록 본문·이미지 단서에 실제로 등장하는지
- 메신저 대본의 `{{blankId}}`가 실제 빈칸인지
- 엔딩 이전 콘텐츠에 반전 금지어(`SPOILER_TERMS`)가 없는지
- 분량 목표 (사이트 3~4개, 기록 12~20개, 챕터 3개, 빈칸 6~8개)
- 본인이 공개한 근거 기록이 전체의 3분의 1 미만인지 (주제 전달용 설계 기준)
- 주인공 출생 이전 날짜의 기록이 없는지
