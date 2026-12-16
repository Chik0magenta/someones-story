import { describe, expect, it } from 'vitest';
import { scenario } from '../src/data';
import {
  createInitialState,
  currentUrl,
  gameReducer,
  isStoryComplete,
  loadState,
  progress,
  saveState,
  type GameAction,
  type GameState,
} from '../src/engine/progression';
import { evaluateChapter } from '../src/engine/validation';

const reduce = gameReducer(scenario);
const run = (state: GameState, ...actions: GameAction[]) => actions.reduce(reduce, state);
const feedback = scenario.source.dialogue.feedback;

/** 정답 (플레이어가 입력할 법한 표기) */
const ANSWERS: Record<string, string> = {
  birthday: '2005년 5월 14일',
  doll: '몽실이',
  kindergarten: '해바라기 유치원',
  teacher: '박은주 선생님',
  play: '달토끼의 소원',
  university: '솔빛대',
  picturebook: '몽실이의 긴 여행',
};

function check(state: GameState, chapterIndex: number): GameState {
  const ch = scenario.chapters[chapterIndex];
  const ev = evaluateChapter(ch, state.answers, state.attachments, state.solved, feedback);
  return reduce(state, { type: 'APPLY_EVALUATION', evaluation: ev });
}

class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  clear() {
    this.m.clear();
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe('게임 진행 (리듀서로 처음부터 끝까지)', () => {
  it('타이틀 → 도입 → 탐색 → 다이어리 완성 → 제출', () => {
    let s = createInitialState(scenario);
    expect(s.scene).toBe('title');

    s = run(s, { type: 'START_NEW' });
    expect(s.scene).toBe('intro');
    s = run(s, { type: 'INTRO_NEXT' }, { type: 'INTRO_NEXT' }, { type: 'FINISH_INTRO' });
    expect(s.scene).toBe('game');
    s = run(s, { type: 'FINISH_TUTORIAL' });

    // 탐색: 검색 → 문서 → 뒤로 → 앞으로
    s = run(s, { type: 'RECORD_SEARCH', query: '하람' }, { type: 'NAVIGATE', url: 'storysearch.example/search?q=하람' });
    s = run(s, { type: 'NAVIGATE', url: 'https://daylog.example/sunshine/post/1' }, { type: 'VISIT', recordId: 'blog-birth' });
    expect(currentUrl(s)).toBe('daylog.example/sunshine/post/1');
    s = run(s, { type: 'BACK' });
    expect(currentUrl(s)).toContain('search?q=');
    s = run(s, { type: 'FORWARD' });
    expect(currentUrl(s)).toBe('daylog.example/sunshine/post/1');

    // 같은 주소로 다시 이동해도 기록이 쌓이지 않음
    const len = s.history.length;
    s = run(s, { type: 'NAVIGATE', url: 'daylog.example/sunshine/post/1' });
    expect(s.history.length).toBe(len);

    // 스크랩
    s = run(s, { type: 'TOGGLE_SCRAP', recordId: 'blog-birth' });
    expect(s.scraps).toEqual(['blog-birth']);

    // 미완성 상태에서는 제출·축하가 열리지 않음
    expect(run(s, { type: 'OPEN_CELEBRATION' }).celebrationOpen).toBe(false);
    expect(run(s, { type: 'SUBMIT' }).scene).toBe('game');

    // 다이어리 채우기 (스크랩이 답을 자동으로 채우지 않음)
    expect(s.answers).toEqual({});
    for (const [id, v] of Object.entries(ANSWERS)) s = reduce(s, { type: 'SET_ANSWER', blankId: id, value: v });

    // 1장: 생일은 근거가 필요
    s = check(s, 0);
    expect(s.solved.doll).toBe(true);
    expect(s.solved.birthday).toBeUndefined();
    expect(s.results.birthday.status).toBe('needsEvidence');
    s = run(s, { type: 'ATTACH', blankId: 'birthday', recordId: 'blog-birth' });
    expect(s.results.birthday).toBeUndefined(); // 첨부하면 이전 판정이 지워짐
    s = check(s, 0);
    expect(s.completedChapters).toEqual(['ch1']);

    // 이미 맞춘 빈칸은 바꿀 수 없음
    expect(run(s, { type: 'SET_ANSWER', blankId: 'doll', value: 'x' }).answers.doll).toBe('몽실이');

    s = check(check(s, 1), 2);
    expect(progress(scenario, s)).toEqual({ solved: 7, total: 7 });
    expect(isStoryComplete(scenario, s)).toBe(true);

    s = run(s, { type: 'OPEN_CELEBRATION' });
    expect(s.celebrationOpen).toBe(true);
    s = run(s, { type: 'SUBMIT' });
    expect(s.submitted).toBe(true);
    expect(s.scene).toBe('transition');
    s = run(s, { type: 'SET_SCENE', scene: 'messenger' }, { type: 'SET_SCENE', scene: 'campaign' }, { type: 'SET_SCENE', scene: 'explanation' });
    expect(s.scene).toBe('explanation');

    // 재시작
    s = run(s, { type: 'RESET' });
    expect(s).toEqual(createInitialState(scenario));
  });

  it('스크랩을 떼면 아직 풀지 않은 빈칸의 첨부도 함께 빠진다', () => {
    let s = run(
      createInitialState(scenario),
      { type: 'TOGGLE_SCRAP', recordId: 'blog-birth' },
      { type: 'ATTACH', blankId: 'birthday', recordId: 'blog-birth' },
    );
    expect(s.attachments.birthday).toBe('blog-birth');
    s = run(s, { type: 'TOGGLE_SCRAP', recordId: 'blog-birth' });
    expect(s.scraps).toEqual([]);
    expect(s.attachments.birthday).toBeUndefined();
  });

  it('힌트는 최대 개수까지만 열린다', () => {
    let s = createInitialState(scenario);
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'REVEAL_HINT', blankId: 'doll', max: 2 });
    expect(s.hintsRevealed.doll).toBe(2);
  });
});

describe('저장과 이어하기', () => {
  it('저장 → 불러오기 → 이어하기', () => {
    const storage = new MemoryStorage();
    let s = run(createInitialState(scenario), { type: 'START_NEW' }, { type: 'FINISH_INTRO' }, { type: 'TOGGLE_SCRAP', recordId: 'blog-birth' });
    saveState(s, storage);
    const loaded = loadState(scenario, storage)!;
    expect(loaded.scene).toBe('title');
    expect(loaded.resumeScene).toBe('game');
    expect(loaded.scraps).toEqual(['blog-birth']);
    s = reduce(loaded, { type: 'CONTINUE' });
    expect(s.scene).toBe('game');
  });

  it('암전 도중에 닫았다면 메신저부터 다시', () => {
    const storage = new MemoryStorage();
    saveState({ ...createInitialState(scenario), scene: 'transition', submitted: true }, storage);
    expect(reduce(loadState(scenario, storage)!, { type: 'CONTINUE' }).scene).toBe('messenger');
  });

  it('시연용 완성: 엔딩까지 갈 수 있고 원래 저장을 덮지 않는다', () => {
    const storage = new MemoryStorage();
    const played = run(createInitialState(scenario), { type: 'START_NEW' }, { type: 'FINISH_INTRO' }, { type: 'TOGGLE_SCRAP', recordId: 'blog-birth' });
    saveState(played, storage);
    const demo = reduce(played, { type: 'DEMO_COMPLETE' });
    expect(isStoryComplete(scenario, demo)).toBe(true);
    expect(demo.celebrationOpen).toBe(true);
    expect(demo.scraps).toEqual(['blog-birth']);
    const ended = reduce(demo, { type: 'SUBMIT' });
    expect(ended.scene).toBe('transition');
    saveState(ended, storage);
    const back = reduce(ended, { type: 'RESET', to: loadState(scenario, storage)! });
    expect(back.demo).toBeUndefined();
    expect(back.solved).toEqual({});
    expect(back.resumeScene).toBe('game');
  });

  it('타이틀로 나갔다가 이어하기', () => {
    let s = run(createInitialState(scenario), { type: 'START_NEW' }, { type: 'FINISH_INTRO' }, { type: 'GO_TITLE' });
    expect(s.scene).toBe('title');
    expect(s.resumeScene).toBe('game');
    s = reduce(s, { type: 'CONTINUE' });
    expect(s.scene).toBe('game');
  });

  it('버전이 다르거나 깨진 저장은 무시하고, 알 수 없는 ID는 버린다', () => {
    const storage = new MemoryStorage();
    const key = `someones-story:${scenario.id}:save:v1`;
    storage.setItem(key, '{broken');
    expect(loadState(scenario, storage)).toBeNull();
    storage.setItem(key, JSON.stringify({ ...createInitialState(scenario), version: 999 }));
    expect(loadState(scenario, storage)).toBeNull();
    storage.setItem(key, JSON.stringify({ ...createInitialState(scenario), scene: 'game', scraps: ['blog-birth', 'deleted-doc'], solved: { doll: true, ghost: true } }));
    const l = loadState(scenario, storage)!;
    expect(l.scraps).toEqual(['blog-birth']);
    expect(l.solved).toEqual({ doll: true });
  });

  it('저장소를 쓸 수 없어도 오류 없이 넘어간다', () => {
    const broken = new MemoryStorage();
    broken.setItem = () => {
      throw new Error('QuotaExceeded');
    };
    expect(() => saveState(createInitialState(scenario), broken)).not.toThrow();
    expect(loadState(scenario, undefined)).toBeNull();
  });
});
