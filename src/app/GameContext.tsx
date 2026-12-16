import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { scenario, audioManifest } from '../data';
import { AudioManager } from '../engine/audio';
import {
  clearSavedState,
  createInitialState,
  gameReducer,
  loadState,
  saveState,
  type GameAction,
  type GameState,
} from '../engine/progression';
import type { Scenario } from '../engine/scenario';
import { buildSearchIndex, type SearchIndex } from '../engine/search';
import type { DialogueLine } from '../types/scenario';

export const audio = new AudioManager(audioManifest);
const searchIndex = buildSearchIndex(scenario);

export interface GuideRequest {
  key: string;
  lines: DialogueLine[];
  onDone?: () => void;
}

interface GameContextValue {
  scenario: Scenario;
  searchIndex: SearchIndex;
  audio: AudioManager;
  state: GameState;
  dispatch: (a: GameAction) => void;
  /** 안내자 대화창에 대사를 띄웁니다 (차례대로 재생) */
  say: (req: GuideRequest) => void;
  guide: GuideRequest | null;
  dismissGuide: () => void;
  /** 한 번만 보여 줄 안내. 이미 본 key면 무시 */
  sayOnce: (key: string, lines: DialogueLine[] | undefined) => void;
  resetGame: () => void;
  hasSave: boolean;
}

const Ctx = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const reducer = useMemo(() => gameReducer(scenario), []);
  const [saved] = useState(() => loadState(scenario));
  const [state, dispatch] = useReducer(reducer, undefined, () => saved ?? createInitialState(scenario));
  const [queue, setQueue] = useState<GuideRequest[]>([]);
  const [hasSave, setHasSave] = useState(() => !!saved);
  const stateRef = useRef(state);
  stateRef.current = state;

  // 진행 상태 저장 (타이틀에서는 저장하지 않음 — 이어하기 정보를 덮지 않도록)
  useEffect(() => {
    if (state.scene === 'title') return;
    const id = window.setTimeout(() => {
      saveState(state);
      setHasSave(true);
    }, 250);
    return () => window.clearTimeout(id);
  }, [state]);

  const say = useCallback((req: GuideRequest) => {
    setQueue((q) => (q.some((r) => r.key === req.key) ? q : [...q, req]));
  }, []);

  const sayOnce = useCallback(
    (key: string, lines: DialogueLine[] | undefined) => {
      if (!lines?.length || stateRef.current.seenEvents.includes(key)) return;
      dispatch({ type: 'MARK_EVENT', key });
      say({ key, lines });
    },
    [say],
  );

  const queueRef = useRef(queue);
  queueRef.current = queue;
  const dismissGuide = useCallback(() => {
    const first = queueRef.current[0];
    if (!first) return;
    queueRef.current = queueRef.current.slice(1);
    setQueue((q) => (q[0] === first ? q.slice(1) : q));
    first.onDone?.();
  }, []);

  const resetGame = useCallback(() => {
    clearSavedState(scenario.id);
    setHasSave(false);
    setQueue([]);
    dispatch({ type: 'RESET' });
  }, []);

  const value: GameContextValue = {
    scenario,
    searchIndex,
    audio,
    state,
    dispatch,
    say,
    guide: queue[0] ?? null,
    dismissGuide,
    sayOnce,
    resetGame,
    hasSave,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame(): GameContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGame must be used inside GameProvider');
  return v;
}
