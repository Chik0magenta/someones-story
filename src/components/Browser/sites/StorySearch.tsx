import { useEffect, useState } from 'react';
import { useGame } from '../../../app/GameContext';
import { formatDate } from '../../../app/hooks';
import { displayNameFor } from '../../../engine/scenario';
import type { SearchHit } from '../../../engine/search';
import { displayUrl } from '../../../engine/urls';
import type { Website } from '../../../types/scenario';
import type { NavProps } from '../RichText';

function Logo({ small }: { small?: boolean }) {
  return (
    <span className={`ss-logo ${small ? 'ss-logo--small' : ''}`} aria-label="StorySearch">
      <span>S</span>
      <span>t</span>
      <span>o</span>
      <span>r</span>
      <span>y</span>
      <span>Search</span>
    </span>
  );
}

function SearchBox({ initial = '', placeholder, onSearch, autoFocus }: { initial?: string; placeholder?: string; onSearch: (q: string) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  useEffect(() => setQ(initial), [initial]);
  return (
    <form
      className="ss-box"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(q);
      }}
    >
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="검색어" autoFocus={autoFocus} spellCheck={false} />
      <button type="submit" className="ss-box__btn">
        검색
      </button>
    </form>
  );
}

export function SearchHome({ site, searchFor }: { site: Website } & NavProps) {
  return (
    <div className="site site--search ss-home">
      <Logo />
      <p className="ss-tagline">{site.tagline}</p>
      <SearchBox placeholder={site.searchPlaceholder} onSearch={searchFor} />
      {site.suggestions && site.suggestions.length > 0 && (
        <div className="ss-suggest">
          <span>이런 이야기는 어때요?</span>
          <ul>
            {site.suggestions.map((s) => (
              <li key={s}>
                <button type="button" className="chip" onClick={() => searchFor(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SearchResults({ site, query, hits, navigate, searchFor }: { site: Website; query: string; hits: SearchHit[] } & NavProps) {
  const { scenario } = useGame();
  return (
    <div className="site site--search ss-results">
      <div className="ss-results__head">
        <Logo small />
        <SearchBox initial={query} placeholder={site.searchPlaceholder} onSearch={searchFor} />
      </div>
      <p className="ss-count" role="status">
        ‘{query}’에 대한 기록 {hits.length}건
      </p>
      {hits.length === 0 ? (
        <div className="ss-empty">
          <p>찾는 기록이 없어요.</p>
          <p>이름의 일부, 장소, 행사 이름처럼 더 짧은 말로 찾아보세요.</p>
        </div>
      ) : (
        <ol className="ss-list">
          {hits.map(({ record, snippet }) => {
            const s = scenario.sites.get(record.siteId)!;
            const kindLabel = record.kind === 'profile' ? '프로필' : record.kind === 'blogHome' ? '블로그' : s.kind === 'sns' ? '게시물' : s.kind === 'institution' ? '홈페이지' : '블로그 글';
            return (
              <li key={record.id} className={`ss-item ss-item--${s.kind}`}>
                <div className="ss-item__site">
                  <span className={`site-badge site-badge--${s.kind}`}>{s.name}</span>
                  <span className="ss-item__url">{displayUrl(record.url)}</span>
                </div>
                <button type="button" className="ss-item__title" onClick={() => navigate(record.url)}>
                  {record.title}
                </button>
                <div className="ss-item__meta">
                  <span>{kindLabel}</span>
                  {record.date && <span>{formatDate(record.date)}</span>}
                  <span>{displayNameFor(scenario, record.authorId, record.siteId)}</span>
                </div>
                <p className="ss-item__snippet">
                  {snippet.map((p, i) => (p.match ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
