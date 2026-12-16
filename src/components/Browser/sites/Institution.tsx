import { useGame } from '../../../app/GameContext';
import { formatDate } from '../../../app/hooks';
import type { WebRecord } from '../../../engine/scenario';
import { ImageAsset } from '../../ImageAsset/ImageAsset';
import { RichText, type NavProps } from '../RichText';

/** 기관 홈페이지 (예: 유치원). 2010년대 초반 홈페이지 느낌 */
export function InstitutionPage({ record, ...nav }: { record: WebRecord } & NavProps) {
  const { scenario } = useGame();
  const site = scenario.sites.get(record.siteId)!;
  const doc = record.doc!;
  const author = scenario.characters.get(record.authorId);
  const isHome = site.homeDocId === record.id;
  return (
    <div className="site site--institution inst">
      <header className="inst__head">
        <button type="button" className="inst__logo" onClick={() => nav.navigate(site.domain)}>
          <span className="inst__sun" aria-hidden="true" />
          <span>
            <strong>{site.name}</strong>
            {site.tagline && <small>{site.tagline}</small>}
          </span>
        </button>
      </header>
      {site.nav && (
        <nav className="inst__nav" aria-label={`${site.name} 메뉴`}>
          {site.nav.map((n) => {
            const target = scenario.records.get(n.docId);
            const active = n.docId === record.id;
            return (
              <button key={n.docId} type="button" className={active ? 'is-active' : ''} aria-current={active ? 'page' : undefined} onClick={() => target && nav.navigate(target.url)}>
                {n.label}
              </button>
            );
          })}
        </nav>
      )}
      <main className="inst__main">
        {!isHome && (
          <div className="inst__crumb">
            {doc.category ?? '안내'} › {doc.title}
          </div>
        )}
        <h1 className="inst__title">{doc.title}</h1>
        <table className="inst__info">
          <tbody>
            <tr>
              <th scope="row">작성자</th>
              <td>{doc.byline ?? author?.name}</td>
              <th scope="row">{doc.publishedAt ? '작성일' : '수정일'}</th>
              <td>{formatDate(doc.publishedAt ?? doc.updatedAt)}</td>
            </tr>
          </tbody>
        </table>
        <div className="inst__body">
          {(doc.images ?? []).map((img) => (
            <figure key={img.assetId} className="inst__figure">
              <ImageAsset id={img.assetId} />
              {img.caption && <figcaption>{img.caption}</figcaption>}
            </figure>
          ))}
          {doc.body.map((p, i) => (
            <p key={i}>
              <RichText text={p} {...nav} />
            </p>
          ))}
        </div>
      </main>
      {site.footer && <footer className="inst__foot">{site.footer}</footer>}
    </div>
  );
}
