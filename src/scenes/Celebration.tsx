import { useEffect, useRef } from 'react';
import { useGame } from '../app/GameContext';
import { useReducedMotion } from '../app/hooks';
import { CompletedStory } from '../components/Diary/StoryText';
import { ImageAsset } from '../components/ImageAsset/ImageAsset';

/** 다이어리 완성 축하 — 완성된 이야기를 처음부터 끝까지 보여 주고, 제출 버튼을 둡니다. */
export function Celebration() {
  const { scenario, state, dispatch, audio } = useGame();
  const reduced = useReducedMotion();
  const c = scenario.source.ending.celebration;
  const dlg = scenario.source.dialogue;
  const ref = useRef<HTMLDivElement>(null);
  const submitted = state.submitted;
  const guidePortrait = dlg.guide.portraits[c.guideLine.expression ?? 'default'] ?? dlg.guide.portraits.default;

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('h2')?.focus();
  }, []);

  useEffect(() => {
    if (submitted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'CLOSE_CELEBRATION' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, submitted]);

  const submit = () => {
    // 전반부 음악은 '뚝' 끊긴다
    audio.stopBgm(120);
    dispatch({ type: 'SUBMIT' });
  };

  return (
    <div className="celebration" role="dialog" aria-modal="true" aria-label={c.title} ref={ref}>
      {!reduced && !submitted && (
        <div className="petals" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} style={{ ['--i' as string]: i, left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.45}s` }} />
          ))}
        </div>
      )}
      <div className="celebration__book">
        <header className="celebration__head">
          <h2 tabIndex={-1}>{c.title}</h2>
          {c.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p className="celebration__prompt">{c.readPrompt}</p>
        </header>
        <div className="celebration__story">
          <p className="celebration__owner">
            {scenario.source.diary.cover.title} — {scenario.source.diary.cover.ownerName}
          </p>
          {scenario.chapters.map((ch) => (
            <section key={ch.id} className="celebration__chapter">
              <h3>
                <span>Chapter {String(ch.number).padStart(2, '0')}.</span> {ch.title}
                {ch.period && <small>{ch.period}</small>}
              </h3>
              <div className="celebration__illust">{ch.illustration && <ImageAsset id={ch.illustration} variant="compact" />}</div>
              <CompletedStory chapter={ch} display={(id) => scenario.blanks.get(id)?.display ?? ''} />
              <div className="stamp stamp--small" aria-hidden="true">
                <span>완성</span>
              </div>
            </section>
          ))}
        </div>
        <footer className="celebration__foot">
          <div className="celebration__guide">
            <div className="celebration__guide-portrait">
              <ImageAsset id={guidePortrait} variant="portrait" />
            </div>
            <p>
              <strong>{dlg.guide.name}</strong>
              {c.guideLine.text}
            </p>
          </div>
          <div className="celebration__actions">
            <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: 'CLOSE_CELEBRATION' })} disabled={submitted}>
              {c.backLabel}
            </button>
            <button type="button" className="btn btn--primary btn--big" onClick={submit} disabled={submitted}>
              {c.submitLabel}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
