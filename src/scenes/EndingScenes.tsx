import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../app/GameContext';
import { formatDate, useReducedMotion } from '../app/hooks';
import { ImageAsset } from '../components/ImageAsset/ImageAsset';
import { Messenger } from '../components/Messenger/Messenger';
import { fillTemplate, parseTemplate } from '../engine/richText';
import { categoryOf, displayNameFor } from '../engine/scenario';
import { computeEndingStats } from '../engine/stats';

export function MessengerScene() {
  const { dispatch } = useGame();
  const [leaving, setLeaving] = useState(false);
  const reduced = useReducedMotion();
  return (
    <div className={`scene ending-scene messenger-scene ${leaving ? 'is-leaving' : ''}`}>
      <Messenger
        onFinished={() => {
          if (leaving) return;
          setLeaving(true);
          window.setTimeout(() => dispatch({ type: 'SET_SCENE', scene: 'campaign' }), reduced ? 100 : 1400);
        }}
      />
    </div>
  );
}

export function CampaignScene() {
  const { scenario, dispatch, audio } = useGame();
  const reduced = useReducedMotion();
  const c = scenario.source.ending.campaign;
  const [shown, setShown] = useState(1);
  const allShown = shown >= c.lines.length;
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (allShown) {
      nextRef.current?.focus();
      return;
    }
    const id = window.setTimeout(() => setShown((n) => n + 1), reduced ? 900 : c.lineDelayMs);
    return () => window.clearTimeout(id);
  }, [shown, allShown, c.lineDelayMs, reduced]);

  return (
    <div
      className="scene ending-scene campaign-scene"
      onClick={() => !allShown && setShown((n) => n + 1)}
      onKeyDown={(e) => {
        if (!allShown && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          setShown((n) => n + 1);
        }
      }}
    >
      {c.background && <ImageAsset id={c.background} variant="background" className="scene__bg campaign-scene__bg" />}
      <div className="campaign-scene__text" aria-live="polite">
        {c.lines.slice(0, shown).map((l, i) => (
          <p key={i} className={`campaign-line ${i === c.lines.length - 1 ? 'campaign-line--last' : ''}`}>
            {l}
          </p>
        ))}
      </div>
      <div className="campaign-scene__foot">
        {allShown ? (
          <button
            ref={nextRef}
            type="button"
            className="btn btn--dark"
            onClick={(e) => {
              e.stopPropagation();
              audio.stopAmbient(1500);
              dispatch({ type: 'SET_SCENE', scene: 'explanation' });
            }}
          >
            {c.nextLabel} →
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--dark btn--quiet"
            onClick={(e) => {
              e.stopPropagation();
              setShown((n) => n + 1);
            }}
          >
            다음 ›
          </button>
        )}
      </div>
    </div>
  );
}

export function ExplanationScene() {
  const { scenario, state, dispatch, resetGame } = useGame();
  const ex = scenario.source.ending.explanation;
  const msg = scenario.source.ending.messenger;
  const stats = useMemo(() => computeEndingStats(scenario, state), [scenario, state]);
  const values = useMemo(() => Object.fromEntries([...scenario.blanks.values()].map((b) => [b.id, b.display])), [scenario]);
  const maxCount = Math.max(1, ...stats.byCategory.map((c) => c.count));
  const headRef = useRef<HTMLHeadingElement>(null);
  const avatarDoc = msg.sender.avatarSourceDocId ? scenario.records.get(msg.sender.avatarSourceDocId) : undefined;

  useEffect(() => {
    headRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className="scene explanation-scene">
      <main className="explain">
        <header className="explain__head">
          <p className="explain__kicker">Someone's Story · 해설</p>
          <h1 ref={headRef} tabIndex={-1}>
            {ex.title}
          </h1>
          {ex.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </header>

        <section className="explain__section">
          <h2>{ex.messageSectionTitle}</h2>
          <div className="explain__replay" aria-label="메시지 다시 보기">
            {msg.script.map((line, i) => (
              <div key={i} className={`bubble-row bubble-row--${line.from}`}>
                <div className={`bubble bubble--${line.from}`}>
                  {parseTemplate(line.text).map((seg, j) =>
                    seg.type === 'text' ? (
                      <Fragment key={j}>{seg.text}</Fragment>
                    ) : (
                      <mark key={j} className="fact-mark">
                        {values[seg.id] ?? ''}
                      </mark>
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>
          <ul className="fact-list">
            {stats.messageFacts.map(({ blank, sources }) => (
              <li key={blank.id} className="fact">
                <p className="fact__value">
                  <mark className="fact-mark">{blank.display}</mark>
                  <span>{blank.label}</span>
                </p>
                <ul className="fact__sources">
                  {sources.map((r) => {
                    const cat = categoryOf(scenario, r.authorId);
                    return (
                      <li key={r.id}>
                        <span className={`cat-badge cat-badge--${cat}`}>{ex.categories[cat]}</span>
                        <span>
                          {displayNameFor(scenario, r.authorId, r.siteId)} · {scenario.sites.get(r.siteId)?.name} · {r.title}
                          {r.date ? ` (${formatDate(r.date)})` : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
            {avatarDoc && (
              <li className="fact">
                <p className="fact__value">
                  <span className="fact__avatar">{msg.sender.avatar && <ImageAsset id={msg.sender.avatar} variant="avatar" />}</span>
                  <span>프로필 사진</span>
                </p>
                <p className="fact__note">{ex.avatarNote}</p>
                <ul className="fact__sources">
                  <li>
                    <span className={`cat-badge cat-badge--${categoryOf(scenario, avatarDoc.authorId)}`}>{ex.categories[categoryOf(scenario, avatarDoc.authorId)]}</span>
                    <span>
                      {scenario.sites.get(avatarDoc.siteId)?.name} · {avatarDoc.title}
                    </span>
                  </li>
                </ul>
              </li>
            )}
          </ul>
        </section>

        <section className="explain__section">
          <h2>{ex.statsTitle}</h2>
          <p className="explain__big">{fillTemplate(ex.selfShareTemplate, { total: stats.total, self: stats.selfCount })}</p>
          <ul className="bars" aria-label="공개한 사람별 기록 수">
            {stats.byCategory
              .filter((c) => c.count > 0)
              .map((c) => (
                <li key={c.category} className={`bar bar--${c.category}`}>
                  <span className="bar__label">{ex.categories[c.category]}</span>
                  <span className="bar__track" aria-hidden="true">
                    <span className="bar__fill" style={{ width: `${(c.count / maxCount) * 100}%` }} />
                  </span>
                  <span className="bar__num">{c.count}개</span>
                  <span className="bar__items">{c.records.map((r) => r.title).join(' · ')}</span>
                </li>
              ))}
          </ul>
          {stats.oldest && (
            <p className="explain__note">
              {fillTemplate(ex.oldestTemplate, {
                year: stats.oldest.year,
                days: stats.oldest.daysAfterBirth ?? '-',
                yearsAgo: stats.oldest.yearsAgo,
              })}
            </p>
          )}
          <p className="explain__note">{fillTemplate(ex.playerTemplate, { visited: stats.visitedCount, scraps: stats.scrapCount })}</p>
          <p className="explain__goodwill">{ex.goodwillNote}</p>
          <p className="explain__caveat">{ex.caveat}</p>
        </section>

        <section className="explain__section">
          <h2>{ex.conceptsTitle}</h2>
          <dl className="concepts">
            {ex.concepts.map((c) => (
              <div key={c.term} className="concept">
                <dt>{c.term}</dt>
                <dd>{c.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="explain__section">
          <h2>{ex.actionsTitle}</h2>
          <ol className="actions">
            {ex.actions.map((a, i) => (
              <li key={a.title} className="action">
                <span className="action__no" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3>{a.title}</h3>
                  <p>{a.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <footer className="explain__foot">
          <p className="explain__disclaimer">{ex.disclaimer}</p>
          <div className="explain__buttons">
            <button type="button" className="btn btn--light" onClick={() => resetGame()}>
              {ex.restartLabel}
            </button>
            <button type="button" className="btn btn--dark" onClick={() => dispatch({ type: 'GO_TITLE' })}>
              {ex.titleLabel}
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
