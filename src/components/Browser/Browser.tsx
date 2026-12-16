import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../app/GameContext';
import { currentUrl } from '../../engine/progression';
import { normalizeForSearch, search } from '../../engine/search';
import { displayUrl, homeUrl, looksLikeUrl, resolveUrl, searchUrl, type Page } from '../../engine/urls';
import { BlogHome, BlogPost } from './sites/Daylog';
import { InstitutionPage } from './sites/Institution';
import { MomentPost, MomentProfile } from './sites/Moment';
import { NotFound, SiteLanding } from './sites/Misc';
import { SearchHome, SearchResults } from './sites/StorySearch';
import type { NavProps } from './RichText';

const SITE_GLYPH: Record<string, string> = { search: '⌕', blog: '✎', sns: '◎', institution: '✿' };

export function Browser() {
  const { scenario, state, dispatch, searchIndex, audio, sayOnce } = useGame();
  const url = currentUrl(state);
  const page = useMemo(() => resolveUrl(scenario, url), [scenario, url]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [address, setAddress] = useState(displayUrl(page.url));
  const [editing, setEditing] = useState(false);

  const navigate = (target: string) => {
    audio.playSfx('sfx_click');
    dispatch({ type: 'NAVIGATE', url: target });
  };
  const searchFor = (query: string) => {
    const q = query.trim();
    if (!q) return;
    dispatch({ type: 'RECORD_SEARCH', query: q });
    navigate(searchUrl(scenario, q));
  };

  // 주소 표시줄 동기화, 스크롤 맨 위로, 방문 기록
  useEffect(() => {
    if (!editing) setAddress(displayUrl(page.url));
    viewportRef.current?.scrollTo({ top: 0 });
    if (page.kind === 'record') dispatch({ type: 'VISIT', recordId: page.record.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.url]);

  const hits = useMemo(() => (page.kind === 'searchResults' ? search(searchIndex, page.query) : []), [page, searchIndex]);

  // 검색 관련 안내 (한 번만)
  useEffect(() => {
    if (page.kind !== 'searchResults') return;
    const dlg = scenario.source.dialogue;
    if (hits.length === 0) sayOnce('firstNoResults', dlg.events.firstNoResults);
    const q = normalizeForSearch(page.query).replace(/\s+/g, '');
    for (const tip of dlg.queryTips) {
      if (normalizeForSearch(tip.query).replace(/\s+/g, '') === q) sayOnce(`queryTip:${tip.query}`, tip.lines);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.url]);

  const submitAddress = () => {
    const v = address.trim();
    setEditing(false);
    if (!v) return;
    if (looksLikeUrl(v)) navigate(v);
    else searchFor(v);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const record = page.kind === 'record' ? page.record : null;
  const scrapped = record ? state.scraps.includes(record.id) : false;
  const toggleScrap = () => {
    if (!record) return;
    dispatch({ type: 'TOGGLE_SCRAP', recordId: record.id });
    if (!scrapped) {
      audio.playSfx('sfx_scrap');
      sayOnce('firstScrap', scenario.source.dialogue.events.firstScrap);
    } else audio.playSfx('sfx_click');
  };

  const site = siteOfPage(scenario, page);
  const tabTitle = page.kind === 'record' ? page.record.title : page.kind === 'searchResults' ? `${page.query} - ${site?.name}` : site?.name ?? '페이지 없음';

  return (
    <section className="browser" aria-label="가상 웹브라우저">
      <div className="browser__tabbar" aria-hidden="true">
        <span className="browser__dots">
          <i />
          <i />
          <i />
        </span>
        <span className={`browser__tab browser__tab--${site?.kind ?? 'none'}`}>
          <span className="browser__tab-glyph">{SITE_GLYPH[site?.kind ?? ''] ?? '·'}</span>
          <span className="browser__tab-title">{tabTitle}</span>
        </span>
      </div>
      <div className="browser__toolbar">
        <button type="button" className="icon-btn" onClick={() => dispatch({ type: 'BACK' })} disabled={state.historyIndex === 0} aria-label="뒤로 가기" title="뒤로 가기">
          ←
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => dispatch({ type: 'FORWARD' })}
          disabled={state.historyIndex >= state.history.length - 1}
          aria-label="앞으로 가기"
          title="앞으로 가기"
        >
          →
        </button>
        <button type="button" className="icon-btn" onClick={() => navigate(homeUrl(scenario))} aria-label="홈" title="홈 (StorySearch)">
          ⌂
        </button>
        <form
          className="browser__address"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            submitAddress();
          }}
        >
          <span className="browser__lock" aria-hidden="true">
            🔒︎
          </span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onFocus={(e) => {
              setEditing(true);
              e.target.select();
            }}
            onBlur={() => {
              setEditing(false);
              setAddress(displayUrl(page.url));
            }}
            aria-label="주소 또는 검색어"
            spellCheck={false}
            autoComplete="off"
          />
        </form>
        {record && (
          <button type="button" className={`scrap-btn ${scrapped ? 'is-on' : ''}`} onClick={toggleScrap} aria-pressed={scrapped}>
            <span aria-hidden="true">{scrapped ? '★' : '☆'}</span> {scrapped ? '스크랩됨' : '스크랩'}
          </button>
        )}
      </div>
      <div className="browser__viewport" ref={viewportRef} tabIndex={-1}>
        <PageView page={page} hits={hits} navigate={navigate} searchFor={searchFor} />
      </div>
    </section>
  );
}

function siteOfPage(scenario: ReturnType<typeof useGame>['scenario'], page: Page) {
  switch (page.kind) {
    case 'record':
      return scenario.sites.get(page.record.siteId);
    case 'searchHome':
    case 'searchResults':
    case 'siteHome':
      return page.site;
    default:
      return undefined;
  }
}

function PageView({ page, hits, navigate, searchFor }: { page: Page; hits: ReturnType<typeof search> } & NavProps) {
  const { scenario } = useGame();
  const nav = { navigate, searchFor };
  switch (page.kind) {
    case 'searchHome':
      return <SearchHome site={page.site} {...nav} />;
    case 'searchResults':
      return <SearchResults site={page.site} query={page.query} hits={hits} {...nav} />;
    case 'siteHome':
      return <SiteLanding site={page.site} {...nav} />;
    case 'notFound':
      return <NotFound url={page.url} {...nav} />;
    case 'record': {
      const r = page.record;
      const site = scenario.sites.get(r.siteId)!;
      if (site.kind === 'blog') return r.kind === 'blogHome' ? <BlogHome record={r} {...nav} /> : <BlogPost record={r} {...nav} />;
      if (site.kind === 'sns') return r.kind === 'profile' ? <MomentProfile record={r} {...nav} /> : <MomentPost record={r} {...nav} />;
      return <InstitutionPage record={r} {...nav} />;
    }
  }
}
