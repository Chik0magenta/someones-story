import { useGame } from '../../../app/GameContext';
import { formatDate } from '../../../app/hooks';
import type { WebRecord } from '../../../engine/scenario';
import { postsBy } from '../../../engine/scenario';
import { ImageAsset } from '../../ImageAsset/ImageAsset';
import { RichText, type NavProps } from '../RichText';
import { Comments, Tags } from './common';

function BlogHeader({ record, navigate }: { record: WebRecord } & Pick<NavProps, 'navigate'>) {
  const { scenario } = useGame();
  const site = scenario.sites.get(record.siteId)!;
  const acc = scenario.characters.get(record.authorId)?.accounts?.find((a) => a.siteId === record.siteId);
  if (!acc) return null;
  return (
    <header className="daylog__head">
      <div className="daylog__brand">
        <button type="button" className="daylog__logo" onClick={() => navigate(site.domain)}>
          Daylog
        </button>
      </div>
      <div className="daylog__blog">
        {acc.avatar && <ImageAsset id={acc.avatar} variant="avatar" className="daylog__avatar" />}
        <div>
          <button type="button" className="daylog__blog-title" onClick={() => navigate(`${site.domain}/${acc.handle}`)}>
            {acc.blogTitle ?? acc.displayName}
          </button>
          <p className="daylog__blog-bio">{acc.bio}</p>
        </div>
      </div>
    </header>
  );
}

export function BlogPost({ record, ...nav }: { record: WebRecord } & NavProps) {
  const { scenario } = useGame();
  const doc = record.doc!;
  const author = scenario.characters.get(record.authorId)?.accounts?.find((a) => a.siteId === record.siteId);
  const others = postsBy(scenario, record.siteId, record.authorId).filter((p) => p.id !== record.id);
  const [firstPara, ...restParas] = doc.body;
  return (
    <article className="site site--blog daylog">
      <BlogHeader record={record} navigate={nav.navigate} />
      <div className="daylog__post">
        {doc.category && <p className="daylog__category">{doc.category}</p>}
        <h1 className="daylog__title">{doc.title}</h1>
        <p className="daylog__meta">
          <span>{author?.displayName ?? ''}</span>
          <span>{formatDate(doc.publishedAt ?? doc.updatedAt)}</span>
        </p>
        <div className="daylog__body">
          {firstPara && (
            <p>
              <RichText text={firstPara} {...nav} />
            </p>
          )}
          {(doc.images ?? []).map((img) => (
            <figure key={img.assetId} className="daylog__figure">
              <ImageAsset id={img.assetId} />
              {img.caption && <figcaption>{img.caption}</figcaption>}
            </figure>
          ))}
          {restParas.map((p, i) => (
            <p key={i}>
              <RichText text={p} {...nav} />
            </p>
          ))}
        </div>
        <Tags tags={doc.tags} searchFor={nav.searchFor} />
        <p className="daylog__likes">
          <span aria-hidden="true">♡</span> 공감 {doc.likes ?? 0}
        </p>
        <Comments comments={doc.comments ?? []} siteId={record.siteId} {...nav} />
      </div>
      {others.length > 0 && (
        <aside className="daylog__more" aria-label="이 블로그의 다른 글">
          <h2>이 블로그의 다른 글</h2>
          <ul>
            {others.map((p) => (
              <li key={p.id}>
                <button type="button" className="inline-link" onClick={() => nav.navigate(p.url)}>
                  {p.title}
                </button>
                <span>{formatDate(p.date)}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}

export function BlogHome({ record, ...nav }: { record: WebRecord } & NavProps) {
  const { scenario } = useGame();
  const posts = postsBy(scenario, record.siteId, record.authorId);
  return (
    <article className="site site--blog daylog">
      <BlogHeader record={record} navigate={nav.navigate} />
      <div className="daylog__post">
        <h1 className="daylog__title">전체 글 {posts.length}</h1>
        <ul className="daylog__list">
          {posts.map((p) => (
            <li key={p.id}>
              {p.doc?.images?.[0] && <ImageAsset id={p.doc.images[0].assetId} variant="thumb" className="daylog__thumb" />}
              <div>
                <button type="button" className="daylog__list-title" onClick={() => nav.navigate(p.url)}>
                  {p.title}
                </button>
                <p className="daylog__list-meta">
                  {p.doc?.category && <span>{p.doc.category}</span>}
                  <span>{formatDate(p.date)}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
