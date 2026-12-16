import { useEffect, useRef } from 'react';
import { useGame } from '../../app/GameContext';
import { formatDate, useReducedMotion } from '../../app/hooks';
import { isStoryComplete, progress } from '../../engine/progression';
import { displayNameFor } from '../../engine/scenario';
import { ImageAsset } from '../ImageAsset/ImageAsset';
import { ChapterPage } from './ChapterPage';

interface Props {
  /** 스크랩북에서 기록을 열 때 (모바일에서는 브라우저 탭으로 전환) */
  onOpenRecord: (url: string) => void;
}

export function Diary({ onOpenRecord }: Props) {
  const { scenario, state, dispatch, audio } = useGame();
  const reduced = useReducedMotion();
  const pages = ['cover', ...scenario.chapters.map((c) => c.id), 'scrapbook', 'final'];
  const idx = Math.max(0, pages.indexOf(state.diaryPage));
  const page = pages[idx];
  const { solved, total } = progress(scenario, state);
  const pageRef = useRef<HTMLDivElement>(null);

  const go = (p: string) => {
    if (p === page) return;
    audio.playSfx('sfx_page');
    dispatch({ type: 'SET_DIARY_PAGE', page: p });
  };

  useEffect(() => {
    pageRef.current?.scrollTo({ top: 0 });
  }, [page]);

  const tabLabel = (p: string) => {
    if (p === 'cover') return '표지';
    if (p === 'scrapbook') return `스크랩 ${state.scraps.length}`;
    if (p === 'final') return '마지막 장';
    const ch = scenario.chapters.find((c) => c.id === p)!;
    return String(ch.number).padStart(2, '0');
  };
  const tabDone = (p: string) => {
    const ch = scenario.chapters.find((c) => c.id === p);
    return ch ? ch.blanks.every((b) => state.solved[b.id]) : false;
  };

  return (
    <section className="diary" aria-label="다이어리">
      <div className="diary__top">
        <nav className="diary__ribbons" aria-label="다이어리 페이지">
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              className={`ribbon ribbon--${p} ${p === page ? 'is-current' : ''} ${tabDone(p) ? 'is-done' : ''}`}
              onClick={() => go(p)}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`${tabLabel(p)}${tabDone(p) ? ' (완성)' : ''}`}
            >
              {tabLabel(p)}
              {tabDone(p) && <span aria-hidden="true"> ✓</span>}
            </button>
          ))}
        </nav>
        <div className="diary__progress" aria-label={`이야기 완성도 ${solved} / ${total}`}>
          <span className="diary__progress-label">이야기 완성도</span>
          <span className="diary__progress-bar" aria-hidden="true">
            <span style={{ width: `${(solved / total) * 100}%` }} />
          </span>
          <span className="diary__progress-num">
            {solved}/{total}
          </span>
        </div>
      </div>

      <div className="diary__book">
        <div className={`diary__page-wrap ${reduced ? '' : 'flip-in'}`} key={page} ref={pageRef}>
          {page === 'cover' && <Cover onOpen={() => go(scenario.chapters[0].id)} />}
          {scenario.chapters.map((c) => (c.id === page ? <ChapterPage key={c.id} chapter={c} /> : null))}
          {page === 'scrapbook' && <Scrapbook onOpenRecord={onOpenRecord} />}
          {page === 'final' && <FinalPage />}
        </div>
      </div>

      <div className="diary__nav">
        <button type="button" className="btn btn--ghost" onClick={() => go(pages[idx - 1])} disabled={idx === 0}>
          ‹ 이전 장
        </button>
        <span className="diary__pageno" aria-hidden="true">
          {idx + 1} / {pages.length}
        </span>
        <button type="button" className="btn btn--ghost" onClick={() => go(pages[idx + 1])} disabled={idx === pages.length - 1}>
          다음 장 ›
        </button>
      </div>
    </section>
  );
}

function Cover({ onOpen }: { onOpen: () => void }) {
  const { scenario } = useGame();
  const cover = scenario.source.diary.cover;
  return (
    <div className="diary-page cover-page">
      <p className="cover-page__subtitle">{cover.subtitle}</p>
      <h2 className="cover-page__title">{cover.title}</h2>
      {cover.image && (
        <div className="cover-page__image">
          <ImageAsset id={cover.image} variant="compact" />
        </div>
      )}
      <div className="cover-page__owner">
        <span>{cover.ownerLabel}</span>
        <strong>{cover.ownerName}</strong>
      </div>
      <p className="cover-page__lead">{cover.lead}</p>
      <button type="button" className="btn btn--primary" onClick={onOpen}>
        {cover.openLabel}
      </button>
    </div>
  );
}

function Scrapbook({ onOpenRecord }: Props) {
  const { scenario, state, dispatch, audio } = useGame();
  const sb = scenario.source.diary.scrapbook;
  const recs = state.scraps.map((id) => scenario.records.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
  return (
    <div className="diary-page scrap-page">
      <h2 className="scrap-page__title">{sb.title}</h2>
      {recs.length === 0 ? (
        <p className="scrap-page__empty">{sb.empty}</p>
      ) : (
        <ul className="scrap-grid">
          {recs.map((r, i) => {
            const site = scenario.sites.get(r.siteId)!;
            const img = r.doc?.images?.[0]?.assetId ?? r.account?.avatar;
            return (
              <li key={r.id} className="scrap-card" style={{ ['--tilt' as string]: `${((i % 3) - 1) * 1.2}deg` }}>
                <span className="tape tape--top" aria-hidden="true" />
                {img && <ImageAsset id={img} variant="thumb" className="scrap-card__img" />}
                <span className={`site-badge site-badge--${site.kind}`}>{site.name}</span>
                <strong className="scrap-card__title">{r.title}</strong>
                <span className="scrap-card__meta">
                  {displayNameFor(scenario, r.authorId, r.siteId)}
                  {r.date ? ` · ${formatDate(r.date)}` : ''}
                </span>
                <span className="scrap-card__actions">
                  <button type="button" className="btn btn--tiny" onClick={() => onOpenRecord(r.url)}>
                    열어 보기
                  </button>
                  <button
                    type="button"
                    className="btn btn--tiny btn--ghost"
                    onClick={() => {
                      audio.playSfx('sfx_click');
                      dispatch({ type: 'TOGGLE_SCRAP', recordId: r.id });
                    }}
                    aria-label={`${r.title} 스크랩 떼기`}
                  >
                    떼기
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FinalPage() {
  const { scenario, state, dispatch, audio } = useGame();
  const fp = scenario.source.diary.finalPage;
  const done = isStoryComplete(scenario, state);
  return (
    <div className="diary-page final-page">
      <h2 className="final-page__title">{fp.title}</h2>
      <ul className="final-page__list">
        {scenario.chapters.map((c) => {
          const n = c.blanks.filter((b) => state.solved[b.id]).length;
          const complete = n === c.blanks.length;
          return (
            <li key={c.id} className={complete ? 'is-done' : ''}>
              <span className="final-page__mark" aria-hidden="true">
                {complete ? '✓' : '○'}
              </span>
              <span>
                Chapter {String(c.number).padStart(2, '0')}. {c.title}
              </span>
              <span className="final-page__count">{complete ? '완성' : `${n}/${c.blanks.length}`}</span>
            </li>
          );
        })}
      </ul>
      <p className="final-page__msg">{done ? fp.complete : fp.incomplete}</p>
      <button
        type="button"
        className="btn btn--primary btn--big"
        disabled={!done}
        onClick={() => {
          audio.playSfx('sfx_complete');
          dispatch({ type: 'OPEN_CELEBRATION' });
        }}
      >
        {fp.buttonLabel}
      </button>
      {!done && <p className="final-page__locked">모든 챕터를 완성하면 버튼이 열려요.</p>}
    </div>
  );
}
