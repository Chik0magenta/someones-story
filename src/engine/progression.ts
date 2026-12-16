/**
 * 게임 진행 상태와 리듀서. 순수 함수이며 브라우저 밖(테스트)에서도 그대로 동작합니다.
 * 진행 상태는 브라우저의 localStorage 에만 저장되고, 어디로도 전송되지 않습니다.
 */
import type { Scenario } from './scenario';
import type { BlankResult, ChapterEvaluation } from './validation';
import { homeUrl, normalizeUrl } from './urls';

export type SceneId = 'title' | 'intro' | 'game' | 'transition' | 'messenger' | 'campaign' | 'explanation';

export const STATE_VERSION = 1;

export interface GameState {
  version: number;
  scenarioId: string;
  scene: SceneId;
  introIndex: number;
  tutorialDone: boolean;
  history: string[];
  historyIndex: number;
  /** 열어 본 기록 ID */
  visited: string[];
  /** 스크랩한 기록 ID (스크랩 순서) */
  scraps: string[];
  answers: Record<string, string>;
  attachments: Record<string, string>;
  solved: Record<string, boolean>;
  results: Record<string, BlankResult>;
  hintsRevealed: Record<string, number>;
  completedChapters: string[];
  /** 'cover' | 챕터 ID | 'scrapbook' | 'final' */
  diaryPage: string;
  /** 한 번만 보여 줄 안내를 이미 보여 줬는지 */
  seenEvents: string[];
  searches: string[];
  celebrationOpen: boolean;
  submitted: boolean;
  /** 시연용으로 완성한 상태. 저장하지 않으며, 타이틀로 돌아가면 원래 저장으로 되돌린다 */
  demo?: boolean;
  /** 타이틀에서 '이어서 하기'를 누르면 돌아갈 장면 */
  resumeScene?: SceneId;
}

export function createInitialState(scenario: Scenario): GameState {
  return {
    version: STATE_VERSION,
    scenarioId: scenario.id,
    scene: 'title',
    introIndex: 0,
    tutorialDone: false,
    history: [homeUrl(scenario)],
    historyIndex: 0,
    visited: [],
    scraps: [],
    answers: {},
    attachments: {},
    solved: {},
    results: {},
    hintsRevealed: {},
    completedChapters: [],
    diaryPage: 'cover',
    seenEvents: [],
    searches: [],
    celebrationOpen: false,
    submitted: false,
  };
}

export type GameAction =
  | { type: 'START_NEW' }
  | { type: 'CONTINUE' }
  | { type: 'SET_SCENE'; scene: SceneId }
  | { type: 'GO_TITLE' }
  | { type: 'INTRO_NEXT' }
  | { type: 'FINISH_INTRO' }
  | { type: 'FINISH_TUTORIAL' }
  | { type: 'NAVIGATE'; url: string }
  | { type: 'BACK' }
  | { type: 'FORWARD' }
  | { type: 'VISIT'; recordId: string }
  | { type: 'RECORD_SEARCH'; query: string }
  | { type: 'TOGGLE_SCRAP'; recordId: string }
  | { type: 'SET_ANSWER'; blankId: string; value: string }
  | { type: 'ATTACH'; blankId: string; recordId: string | null }
  | { type: 'APPLY_EVALUATION'; evaluation: ChapterEvaluation }
  | { type: 'REVEAL_HINT'; blankId: string; max: number }
  | { type: 'SET_DIARY_PAGE'; page: string }
  | { type: 'MARK_EVENT'; key: string }
  | { type: 'OPEN_CELEBRATION' }
  | { type: 'CLOSE_CELEBRATION' }
  | { type: 'SUBMIT' }
  | { type: 'DEMO_COMPLETE' }
  | { type: 'RESET'; to?: GameState };

const uniqPush = (arr: string[], v: string) => (arr.includes(v) ? arr : [...arr, v]);

export function gameReducer(scenario: Scenario) {
  return function reduce(state: GameState, action: GameAction): GameState {
    switch (action.type) {
      case 'START_NEW':
        return { ...createInitialState(scenario), scene: 'intro' };
      case 'CONTINUE':
        return { ...state, scene: resumeScene(state), resumeScene: undefined };
      case 'SET_SCENE':
        return { ...state, scene: action.scene };
      case 'GO_TITLE':
        return state.scene === 'title' ? state : { ...state, resumeScene: state.scene, scene: 'title', celebrationOpen: false };
      case 'INTRO_NEXT':
        return { ...state, introIndex: state.introIndex + 1 };
      case 'FINISH_INTRO':
        return { ...state, scene: 'game' };
      case 'FINISH_TUTORIAL':
        return { ...state, tutorialDone: true };
      case 'NAVIGATE': {
        const url = normalizeUrl(action.url);
        if (state.history[state.historyIndex] === url) return state;
        const history = [...state.history.slice(0, state.historyIndex + 1), url];
        return { ...state, history, historyIndex: history.length - 1 };
      }
      case 'BACK':
        return state.historyIndex > 0 ? { ...state, historyIndex: state.historyIndex - 1 } : state;
      case 'FORWARD':
        return state.historyIndex < state.history.length - 1 ? { ...state, historyIndex: state.historyIndex + 1 } : state;
      case 'VISIT':
        return state.visited.includes(action.recordId) ? state : { ...state, visited: [...state.visited, action.recordId] };
      case 'RECORD_SEARCH': {
        const q = action.query.trim();
        if (!q || state.searches[state.searches.length - 1] === q) return state;
        return { ...state, searches: [...state.searches, q].slice(-50) };
      }
      case 'TOGGLE_SCRAP': {
        if (state.scraps.includes(action.recordId)) {
          const attachments = Object.fromEntries(
            Object.entries(state.attachments).filter(([blankId, rec]) => rec !== action.recordId || state.solved[blankId]),
          );
          return { ...state, scraps: state.scraps.filter((s) => s !== action.recordId), attachments };
        }
        return { ...state, scraps: [...state.scraps, action.recordId] };
      }
      case 'SET_ANSWER': {
        if (state.solved[action.blankId]) return state;
        const results = { ...state.results };
        delete results[action.blankId];
        return { ...state, answers: { ...state.answers, [action.blankId]: action.value }, results };
      }
      case 'ATTACH': {
        if (state.solved[action.blankId]) return state;
        const attachments = { ...state.attachments };
        if (action.recordId) attachments[action.blankId] = action.recordId;
        else delete attachments[action.blankId];
        const results = { ...state.results };
        delete results[action.blankId];
        return { ...state, attachments, results };
      }
      case 'APPLY_EVALUATION': {
        const ev = action.evaluation;
        const solved = { ...state.solved };
        for (const id of ev.newlySolved) solved[id] = true;
        const completedChapters = ev.chapterComplete ? uniqPush(state.completedChapters, ev.chapterId) : state.completedChapters;
        return { ...state, solved, results: { ...state.results, ...ev.results }, completedChapters };
      }
      case 'REVEAL_HINT': {
        const cur = state.hintsRevealed[action.blankId] ?? 0;
        if (cur >= action.max) return state;
        return { ...state, hintsRevealed: { ...state.hintsRevealed, [action.blankId]: cur + 1 } };
      }
      case 'SET_DIARY_PAGE':
        return { ...state, diaryPage: action.page };
      case 'MARK_EVENT':
        return { ...state, seenEvents: uniqPush(state.seenEvents, action.key) };
      case 'OPEN_CELEBRATION':
        return isStoryComplete(scenario, state) ? { ...state, celebrationOpen: true } : state;
      case 'CLOSE_CELEBRATION':
        return { ...state, celebrationOpen: false };
      case 'SUBMIT':
        if (!isStoryComplete(scenario, state)) return state;
        return { ...state, submitted: true, scene: 'transition' };
      case 'DEMO_COMPLETE':
        // 남은 빈칸을 채우고 완성 화면을 연다. 탐색·스크랩 수는 실제 플레이 값을 그대로 둔다
        return {
          ...state,
          demo: true,
          tutorialDone: true,
          answers: Object.fromEntries([...scenario.blanks.values()].map((b) => [b.id, b.display])),
          solved: Object.fromEntries([...scenario.blanks.keys()].map((id) => [id, true])),
          results: {},
          completedChapters: scenario.chapters.map((c) => c.id),
          diaryPage: 'final',
          celebrationOpen: true,
        };
      case 'RESET':
        return action.to ?? createInitialState(scenario);
    }
  };
}

/** 저장된 게임을 이어할 때 돌아갈 장면 */
function resumeScene(state: GameState): SceneId {
  const s = state.resumeScene;
  if (!s || s === 'title') return state.submitted ? 'explanation' : 'intro';
  if (s === 'transition') return 'messenger';
  return s;
}

export function currentUrl(state: GameState): string {
  return state.history[state.historyIndex];
}

export function isChapterComplete(scenario: Scenario, state: GameState, chapterId: string): boolean {
  const ch = scenario.chapters.find((c) => c.id === chapterId);
  return !!ch && ch.blanks.every((b) => state.solved[b.id]);
}

export function isStoryComplete(scenario: Scenario, state: GameState): boolean {
  return scenario.chapters.every((c) => c.blanks.every((b) => state.solved[b.id]));
}

export function progress(scenario: Scenario, state: GameState): { solved: number; total: number } {
  const total = scenario.blanks.size;
  const solved = [...scenario.blanks.keys()].filter((id) => state.solved[id]).length;
  return { solved, total };
}

export function hasMeaningfulProgress(state: GameState): boolean {
  return state.scene !== 'title' || state.introIndex > 0 || state.visited.length > 0 || state.tutorialDone;
}

/* ---------- 저장 / 불러오기 (localStorage) ---------- */

const storageKey = (scenarioId: string) => `someones-story:${scenarioId}:save:v${STATE_VERSION}`;

export function loadState(scenario: Scenario, storage: Storage | undefined = safeStorage()): GameState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey(scenario.id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (parsed.version !== STATE_VERSION || parsed.scenarioId !== scenario.id) return null;
    const base = createInitialState(scenario);
    const merged: GameState = { ...base, ...parsed } as GameState;
    // 알 수 없는 ID는 버림 (시나리오가 바뀐 경우 대비)
    merged.scraps = merged.scraps.filter((id) => scenario.records.has(id));
    merged.visited = merged.visited.filter((id) => scenario.records.has(id));
    merged.solved = Object.fromEntries(Object.entries(merged.solved).filter(([id]) => scenario.blanks.has(id)));
    if (!merged.history.length) {
      merged.history = base.history;
      merged.historyIndex = 0;
    }
    merged.historyIndex = Math.min(Math.max(0, merged.historyIndex), merged.history.length - 1);
    merged.celebrationOpen = false;
    merged.resumeScene = merged.scene;
    merged.scene = 'title';
    return merged;
  } catch {
    return null;
  }
}

export function saveState(state: GameState, storage: Storage | undefined = safeStorage()): void {
  if (!storage || state.demo) return;
  try {
    storage.setItem(storageKey(state.scenarioId), JSON.stringify(state));
  } catch {
    /* 저장 공간 부족 등은 무시 — 게임 진행에는 영향 없음 */
  }
}

export function clearSavedState(scenarioId: string, storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.removeItem(storageKey(scenarioId));
  } catch {
    /* 무시 */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}
