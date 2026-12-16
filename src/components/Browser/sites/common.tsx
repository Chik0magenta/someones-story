import { useGame } from '../../../app/GameContext';
import { formatDate } from '../../../app/hooks';
import { accountFor, displayNameFor } from '../../../engine/scenario';
import type { DocComment } from '../../../types/scenario';
import { RichText, type NavProps } from '../RichText';

/** 작성자 계정 페이지로 가는 링크 (같은 사이트에 계정이 있을 때) */
export function AuthorLink({ authorId, siteId, navigate, className = '' }: { authorId: string; siteId: string; className?: string } & Pick<NavProps, 'navigate'>) {
  const { scenario } = useGame();
  const name = displayNameFor(scenario, authorId, siteId);
  const acc = accountFor(scenario, siteId, authorId);
  const site = scenario.sites.get(siteId);
  if (!acc || !site) return <span className={className}>{name}</span>;
  const url = site.kind === 'sns' ? `${site.domain}/@${acc.handle}` : `${site.domain}/${acc.handle}`;
  return (
    <button type="button" className={`inline-link ${className}`} onClick={() => navigate(url)}>
      {name}
    </button>
  );
}

export function Comments({ comments, siteId, ...nav }: { comments: DocComment[]; siteId: string } & NavProps) {
  if (!comments.length) return null;
  return (
    <section className="comments" aria-label={`댓글 ${comments.length}개`}>
      <h3 className="comments__title">댓글 {comments.length}</h3>
      <ul>
        {comments.map((c, i) => (
          <li key={i} className="comment">
            <span className="comment__author">{c.authorId ? <AuthorLink authorId={c.authorId} siteId={siteId} navigate={nav.navigate} /> : c.name}</span>
            <span className="comment__text">
              <RichText text={c.text} {...nav} />
            </span>
            {c.date && <span className="comment__date">{formatDate(c.date)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Tags({ tags, searchFor }: { tags?: string[] } & Pick<NavProps, 'searchFor'>) {
  if (!tags?.length) return null;
  return (
    <ul className="tags" aria-label="태그">
      {tags.map((t) => (
        <li key={t}>
          <button type="button" className="tag" onClick={() => searchFor('#' + t)}>
            #{t}
          </button>
        </li>
      ))}
    </ul>
  );
}
