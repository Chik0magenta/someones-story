/**
 * 시나리오 데이터 타입.
 * src/data/demo/*.json 이 이 타입을 따릅니다. 자세한 작성법은 docs/SCENARIO_SCHEMA.md 참고.
 */

/** 기록을 공개한 주체의 분류 (엔딩 해설의 출처 통계에 사용) */
export type PublisherCategory = 'self' | 'parent' | 'family' | 'friend' | 'institution' | 'other';

export type CharacterKind = 'person' | 'organization' | 'guide' | 'object';

export interface Account {
  siteId: string;
  handle: string;
  displayName: string;
  bio?: string;
  /** 블로그(kind: blog) 계정의 블로그 제목 */
  blogTitle?: string;
  avatar?: string;
  /** SNS 계정이 팔로우하는 다른 계정의 handle */
  following?: string[];
}

export interface Character {
  id: string;
  kind: CharacterKind;
  name: string;
  relation: string;
  category?: PublisherCategory;
  birthDate?: string;
  profile?: string;
  accounts?: Account[];
}

export interface CharactersData {
  protagonistId: string;
  characters: Character[];
}

export type SiteKind = 'search' | 'blog' | 'sns' | 'institution';

export interface NavItem {
  label: string;
  docId: string;
}

export interface Website {
  id: string;
  kind: SiteKind;
  name: string;
  domain: string;
  tagline?: string;
  searchPlaceholder?: string;
  suggestions?: string[];
  featuredAccounts?: string[];
  featuredTags?: string[];
  ownerId?: string;
  homeDocId?: string;
  nav?: NavItem[];
  footer?: string;
}

export interface WebsitesData {
  homeSiteId: string;
  sites: Website[];
}

export interface DocImage {
  assetId: string;
  caption?: string;
}

export interface DocComment {
  authorId?: string;
  name?: string;
  text: string;
  date?: string;
}

export type DocType = 'post' | 'page';

export interface ScenarioDocument {
  id: string;
  siteId: string;
  authorId: string;
  type: DocType;
  /** 사이트 도메인 뒤의 경로. 예: /sunshine/post/1 */
  path: string;
  title: string;
  publishedAt?: string;
  updatedAt?: string;
  byline?: string;
  category?: string;
  /**
   * 본문 문단. 다음 표기를 지원합니다.
   * - [[문서ID|표시 글자]] : 내부 링크
   * - @handle : SNS 계정 링크
   * - #태그 : 태그 검색 링크
   */
  body: string[];
  images?: DocImage[];
  tags?: string[];
  keywords?: string[];
  comments?: DocComment[];
  likes?: number;
  /** false 이면 검색 결과에 나오지 않고 링크로만 도달할 수 있습니다. 기본값 true */
  indexed?: boolean;
}

export interface DocumentsData {
  documents: ScenarioDocument[];
}

export type AnswerType = 'text' | 'date';

export interface NearMiss {
  answers: string[];
  message: string;
}

export interface Blank {
  id: string;
  label: string;
  placeholder?: string;
  type: AnswerType;
  /** type: date 일 때 정답 날짜 (YYYY-MM-DD). 연도를 적지 않은 입력은 월·일만 비교합니다. */
  date?: string;
  /** 허용 정답 목록 (공백·대소문자·괄호 등은 정규화 후 비교) */
  answers: string[];
  /** 정답 처리 후 다이어리와 엔딩에 표시되는 표기 */
  display: string;
  /** 앞뒤에 붙어도 무시할 말 (예: 선생님, 학과명) */
  ignoreAffixes?: string[];
  /** true 이면 정답과 함께 근거 기록(evidence 중 하나)을 첨부해야 완성됩니다. */
  requireEvidence?: boolean;
  /** 정답을 뒷받침하는 기록 ID. 문서 ID 또는 profile:{siteId}:{handle}, blog:{siteId}:{handle} */
  evidence: string[];
  hints: string[];
  nearMisses?: NearMiss[];
  /** 개발자용 풀이 메모 (게임에는 표시되지 않음) */
  solution?: string;
}

export interface DialogueLine {
  /** 'guide' | 'narration' 또는 등장인물 ID */
  speaker?: string;
  /** 안내자 표정 키 (dialogue.guide.portraits) */
  expression?: string;
  text: string;
  /** 모바일(탭 전환 화면)에서 대신 보여 줄 문장 (예: '왼쪽' → '인터넷 탭') */
  mobileText?: string;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  period?: string;
  illustration?: string;
  /** {{blankId}} 자리에 빈칸이 들어갑니다. */
  paragraphs: string[];
  blanks: Blank[];
  completeLines?: DialogueLine[];
}

export interface DiaryData {
  cover: {
    title: string;
    subtitle?: string;
    ownerLabel: string;
    ownerName: string;
    image?: string;
    lead: string;
    openLabel: string;
  };
  chapters: Chapter[];
  scrapbook: { title: string; empty: string };
  finalPage: { title: string; incomplete: string; complete: string; buttonLabel: string };
}

export interface DialogueData {
  title: {
    gameTitle: string;
    subtitle?: string;
    background?: string;
    startLabel: string;
    continueLabel: string;
    newGameLabel: string;
    notice: string;
    credits: { role: string; name: string }[];
  };
  guide: { name: string; portraits: Record<string, string> };
  introBackground?: string;
  intro: DialogueLine[];
  tutorial: DialogueLine[];
  events: Record<string, DialogueLine[]>;
  queryTips: { query: string; lines: DialogueLine[] }[];
  feedback: {
    wrong: string[];
    empty: string;
    correct: string;
    evidenceRequired: string;
    evidenceMismatch: string;
    dateYearMismatch: string;
    partial: string;
    /** 이번에 새로 맞춘 조각 없이 다시 확인했을 때의 안내 제목 */
    retry: string;
  };
}

export interface MessengerLine {
  from: 'me' | 'them';
  /** {{blankId}} 는 해당 빈칸의 display 값으로 치환됩니다. */
  text: string;
}

export interface EndingData {
  presentDate: string;
  celebration: {
    title: string;
    lines: string[];
    readPrompt: string;
    guideLine: DialogueLine;
    submitLabel: string;
    backLabel: string;
  };
  transition: { fadeMs: number; silenceMs: number };
  messenger: {
    appName: string;
    myProfileLabel: string;
    sender: { name: string; status?: string; avatar?: string; avatarSourceDocId?: string };
    recipient: { characterId?: string; name: string; avatar?: string };
    dayLabel: string;
    timeLabel: string;
    inputPlaceholder: string;
    sentLabel: string;
    readLabel: string;
    typingLabel: string;
    script: MessengerLine[];
    endHoldMs: number;
    skipLabel: string;
    continueLabel: string;
  };
  campaign: { background?: string; lines: string[]; lineDelayMs: number; nextLabel: string };
  explanation: {
    title: string;
    intro: string[];
    messageSectionTitle: string;
    avatarNote: string;
    statsTitle: string;
    selfShareTemplate: string;
    oldestTemplate: string;
    playerTemplate: string;
    categories: Record<PublisherCategory, string>;
    goodwillNote: string;
    caveat: string;
    conceptsTitle: string;
    concepts: { term: string; text: string }[];
    actionsTitle: string;
    actions: { title: string; text: string }[];
    disclaimer: string;
    restartLabel: string;
    titleLabel: string;
  };
}

export interface ImageAssetSpec {
  id: string;
  path: string;
  description: string;
  style: string;
  width: number;
  height: number;
  characterIds: string[];
  age: string | null;
  puzzleRelevant: boolean;
  visualClues: string[];
  status: string;
  usage?: string;
}

export interface AssetsData {
  version: number;
  images: ImageAssetSpec[];
  characterSheets?: { characterId: string; name: string; consistency: string; ages?: Record<string, string> }[];
}

export interface AudioTrackSpec {
  id: string;
  kind: 'bgm' | 'ambient' | 'sfx';
  path: string;
  loop?: boolean;
  volume?: number;
  description: string;
  usage?: string;
}

export interface AudioData {
  version: number;
  tracks: AudioTrackSpec[];
}

/** 시나리오 원본 묶음 */
export interface ScenarioSource {
  id: string;
  characters: CharactersData;
  websites: WebsitesData;
  documents: DocumentsData;
  diary: DiaryData;
  dialogue: DialogueData;
  ending: EndingData;
  assets: AssetsData;
}
