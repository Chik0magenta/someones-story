import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameContext';
import { formatDate, useReducedMotion } from '../../app/hooks';
import { isStoryComplete } from '../../engine/progression';
import { displayNameFor } from '../../engine/scenario';
import { evaluateChapter, type BlankResult } from '../../engine/validation';
import type { Blank, Chapter } from '../../types/scenario';
import { ImageAsset } from '../ImageAsset/ImageAsset';
import { StoryParagraphs } from './StoryText';

const STATUS_ICON: Record<BlankResult['status'], string> = {
  correct: '✓',
  empty: '…',
  near: '?',
  wrong: '?',
  needsEvidence: '📎',
  evidenceMismatch: '📎',
};

export function ChapterPage({ chapter }: { chapter: Chapter }) {
  const { scenario, state, dispatch, audio, say } = useGame();
  const reduced = useReducedMotion();
  const complete = chapter.blanks.every((b) => state.solved[b.id]);
  const firstOpen = chapter.blanks.find((b) => !state.solved[b.id]) ?? chapter.blanks[0];
  const [focusId, setFocusId] = useState<string>(firstOpen.id);
  const [shake, setShake] = useState<string[]>([]);
  const [justStamped, setJustStamped] = useState(false);
  const [lastCheck, setLastCheck] = useState<number>(0);
  const [lastGain, setLastGain] = useState(0);
  const focused = chapter.blanks.find((b) => b.id === focusId) ?? firstOpen;

  useEffect(() => {
    setFocusId((cur) => (chapter.blanks.some((b) => b.id === cur) ? cur : firstOpen.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  const check = () => {
    const ev = evaluateChapter(chapter, state.answers, state.attachments, state.solved, scenario.source.dialogue.feedback);
    dispatch({ type: 'APPLY_EVALUATION', evaluation: ev });
    setLastCheck(Date.now());
    setLastGain(ev.newlySolved.length);
    const failed = Object.entries(ev.results)
      .filter(([, r]) => r.status !== 'correct')
      .map(([id]) => id);
    if (failed.length && !reduced) {
      setShake(failed);
      window.setTimeout(() => setShake([]), 500);
    }
    if (ev.chapterComplete && !complete) {
      audio.playSfx('sfx_stamp');
      window.setTimeout(() => audio.playSfx('sfx_complete'), 260);
      setJustStamped(true);
      if (chapter.completeLines?.length) say({ key: `complete:${chapter.id}`, lines: chapter.completeLines });
      // 모든 챕터가 끝났는지 (방금 푼 빈칸 포함해서 계산)
      const solvedAfter = { ...state.solved, ...Object.fromEntries(ev.newlySolved.map((id) => [id, true])) };
      if (isStoryComplete(scenario, { ...state, solved: solvedAfter })) {
        say({ key: 'allComplete', lines: scenario.source.dialogue.events.allComplete ?? [] });
        window.setTimeout(() => dispatch({ type: 'SET_DIARY_PAGE', page: 'final' }), reduced ? 0 : 1400);
      }
    } else if (ev.newlySolved.length) {
      audio.playSfx('sfx_correct');
      const next = chapter.blanks.find((b) => !ev.newlySolved.includes(b.id) && !state.solved[b.id]);
      if (next) setFocusId(next.id);
    } else {
      audio.playSfx('sfx_retry');
    }
  };

  const messages = chapter.blanks
    .map((b) => ({ blank: b, result: state.results[b.id] }))
    .filter((x) => x.result && x.result.status !== 'correct' && !state.solved[x.blank.id]);

  return (
    <div className="diary-page chapter-page">
      <header className="chapter-page__head">
        <p className="chapter-page__no">Chapter {String(chapter.number).padStart(2, '0')}.</p>
        <h2 className="chapter-page__title">{chapter.title}</h2>
        {chapter.period && <p className="chapter-page__period">{chapter.period}</p>}
      </header>

      <div className="chapter-page__illust">
        {chapter.illustration && <ImageAsset id={chapter.illustration} variant="compact" />}
        {complete && (
          <div className={`stamp ${justStamped ? 'stamp--new' : ''}`} role="img" aria-label="이 챕터의 이야기가 완성되었습니다">
            <span>완성</span>
          </div>
        )}
        <span className="tape tape--tl" aria-hidden="true" />
        <span className="tape tape--tr" aria-hidden="true" />
      </div>

      <div className="story" aria-label="이야기">
        <StoryParagraphs
          chapter={chapter}
          renderSlot={(id) => {
            const blank = scenario.blanks.get(id)!;
            return (
              <BlankField
                blank={blank}
                active={focusId === id}
                shaking={shake.includes(id)}
                onFocus={() => setFocusId(id)}
                onEnter={check}
              />
            );
          }}
        />
      </div>

      {/* 근거가 필요한 칸은 어느 빈칸을 보고 있든 항상 자기 카드를 갖는다 (엉뚱한 칸에 붙는 일 방지) */}
      {chapter.blanks
        .filter((b) => b.requireEvidence && !state.solved[b.id])
        .map((b) => (
          <EvidenceCard blank={b} key={b.id} />
        ))}

      {!complete && <MemoCard blank={focused} key={focused.id} />}

      {messages.length > 0 && (
        <div className="feedback-note" role="status" aria-live="polite" key={lastCheck}>
          <p className="feedback-note__title">{lastGain > 0 ? scenario.source.dialogue.feedback.partial : scenario.source.dialogue.feedback.retry}</p>
          <ul>
            {messages.map(({ blank, result }) => (
              <li key={blank.id}>
                <span className="feedback-note__icon" aria-hidden="true">
                  {STATUS_ICON[result!.status]}
                </span>
                <button type="button" className="inline-link" onClick={() => setFocusId(blank.id)}>
                  {blank.label}
                </button>
                <span> — {result!.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer className="chapter-page__foot">
        {complete ? (
          <p className="chapter-page__done">
            <span aria-hidden="true">✓</span> 이 페이지의 이야기가 완성되었어요.
          </p>
        ) : (
          <button type="button" className="btn btn--primary" onClick={check}>
            이야기 맞춰 보기
          </button>
        )}
      </footer>
    </div>
  );
}

function BlankField({ blank, active, shaking, onFocus, onEnter }: { blank: Blank; active: boolean; shaking: boolean; onFocus: () => void; onEnter: () => void }) {
  const { state, dispatch } = useGame();
  const solved = !!state.solved[blank.id];
  const result = state.results[blank.id];
  const value = state.answers[blank.id] ?? '';
  const ref = useRef<HTMLInputElement>(null);

  if (solved) {
    return (
      <span className="blank blank--solved" data-blank={blank.id}>
        <span className="blank__ink">{blank.display}</span>
        <span className="sr-only">(완성된 조각: {blank.label})</span>
      </span>
    );
  }

  const status = result?.status;
  const size = Math.max(6, Math.min(16, [...(value || blank.placeholder || '')].length + 2));
  return (
    <span className={`blank ${active ? 'is-active' : ''} ${status ? 'blank--' + status : ''} ${shaking ? 'is-shaking' : ''}`} data-blank={blank.id}>
      <input
        ref={ref}
        className="blank__input"
        value={value}
        size={size}
        placeholder={blank.placeholder}
        onFocus={onFocus}
        onChange={(e) => dispatch({ type: 'SET_ANSWER', blankId: blank.id, value: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onEnter();
          }
        }}
        aria-label={blank.label}
        aria-invalid={status === 'wrong' || status === 'near' ? true : undefined}
        aria-describedby={`memo-${blank.id}`}
        autoComplete="off"
        spellCheck={false}
      />
      {status && status !== 'correct' && (
        <span className="blank__status" aria-hidden="true">
          {STATUS_ICON[status]}
        </span>
      )}
    </span>
  );
}

/** 근거 기록이 필요한 빈칸 전용 카드 */
function EvidenceCard({ blank }: { blank: Blank }) {
  const { scenario, state, dispatch, audio } = useGame();
  const attached = state.attachments[blank.id] ?? '';
  const status = state.results[blank.id]?.status;
  const scraps = state.scraps.map((id) => scenario.records.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
  const needsAttention = status === 'needsEvidence' || status === 'evidenceMismatch';

  return (
    <section className={`evidence ${needsAttention ? 'evidence--attention' : ''}`} aria-label={`근거 기록: ${blank.label}`}>
      <p className="evidence__label">
        {blank.label} <span className="memo__badge">📎 근거 기록 필요</span>
      </p>
      <label className="memo__attach">
        <span>{attached ? '✓ 붙인 기록' : '기록 붙이기'}</span>
        <select
          aria-label={`${blank.label}에 붙일 근거 기록`}
          value={attached}
          onChange={(e) => {
            dispatch({ type: 'ATTACH', blankId: blank.id, recordId: e.target.value || null });
            if (e.target.value) audio.playSfx('sfx_scrap');
          }}
          disabled={scraps.length === 0}
        >
          <option value="">{scraps.length === 0 ? '스크랩한 기록이 없어요' : '— 붙일 기록 선택 —'}</option>
          {scraps.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} · {displayNameFor(scenario, r.authorId, r.siteId)}
              {r.date ? ` · ${formatDate(r.date)}` : ''}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

/** 빈칸 옆 포스트잇: 판정 안내와 힌트 */
function MemoCard({ blank }: { blank: Blank }) {
  const { state, dispatch, audio } = useGame();
  const revealed = state.hintsRevealed[blank.id] ?? 0;
  const result = state.results[blank.id];

  return (
    <aside className="memo" id={`memo-${blank.id}`} aria-label={`메모: ${blank.label}`}>
      <p className="memo__label">
        <span className="memo__pin" aria-hidden="true" />
        {blank.label}
      </p>
      {result && result.status !== 'correct' && result.message && <p className="memo__result">{result.message}</p>}

      {revealed > 0 && (
        <ol className="memo__hints">
          {blank.hints.slice(0, revealed).map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ol>
      )}
      <div className="memo__actions">
        {revealed < blank.hints.length && (
          <button
            type="button"
            className="btn btn--tiny"
            onClick={() => {
              audio.playSfx('sfx_hint');
              dispatch({ type: 'REVEAL_HINT', blankId: blank.id, max: blank.hints.length });
            }}
          >
            <span aria-hidden="true">💡</span> 힌트 {revealed + 1}/{blank.hints.length}
          </button>
        )}
      </div>
    </aside>
  );
}
