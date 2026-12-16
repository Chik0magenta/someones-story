import { useGame } from '../../../app/GameContext';
import { formatDate } from '../../../app/hooks';
import type { WebRecord } from '../../../engine/scenario';
import { postsBy } from '../../../engine/scenario';
import { profileUrl } from '../../../engine/urls';
import { ImageAsset } from '../../ImageAsset/ImageAsset';
import { RichText, type NavProps } from '../RichText';
import { Comments } from './common';

function MomentBar({ navigate }: Pick<NavProps, 'navigate'>) {
  const { scenario } = useGame();
  const site = [...scenario.sites.values()].find((s) => s.kind === 'sns');
  return (
    <div className="moment__bar">
      <button type="button" className="moment__logo" onClick={() => site && navigate(site.domain)}>
        Moment
      </button>
    </div>
  );
}

export function MomentPost({ record, ...nav }: { record: WebRecord } & NavProps) {
  const { scenario } = useGame();
  const doc = record.doc!;
  const acc = scenario.characters.get(record.authorId)?.accounts?.find((a) => a.siteId === record.siteId);
  const toProfile = () => acc && nav.navigate(profileUrl(scenario, acc.handle) ?? '');
  return (
    <div className="site site--sns moment">
      <MomentBar navigate={nav.navigate} />
      <article className="moment-post">
        <header className="moment-post__head">
          {acc?.avatar && <ImageAsset id={acc.avatar} variant="avatar" className="moment-post__avatar" />}
          <div>
            <button type="button" className="moment-post__handle" onClick={toProfile}>
              {acc?.handle ?? record.authorId}
            </button>
            <span className="moment-post__date">{formatDate(doc.publishedAt)}</span>
          </div>
        </header>
        {(doc.images ?? []).map((img) => (
          <div key={img.assetId} className="moment-post__image">
            <ImageAsset id={img.assetId} />
          </div>
        ))}
        <div className="moment-post__actions">
          <span>
            <span aria-hidden="true">♥</span> 좋아요 {doc.likes ?? 0}개
          </span>
        </div>
        <div className="moment-post__caption">
          <button type="button" className="moment-post__handle" onClick={toProfile}>
            {acc?.handle}
          </button>{' '}
          {doc.body.map((p, i) => (
            <span key={i} className="moment-post__para">
              <RichText text={p} {...nav} />{' '}
            </span>
          ))}
        </div>
        <Comments comments={doc.comments ?? []} siteId={record.siteId} {...nav} />
      </article>
    </div>
  );
}

export function MomentProfile({ record, ...nav }: { record: WebRecord } & NavProps) {
  const { scenario } = useGame();
  const acc = record.account!;
  const posts = postsBy(scenario, record.siteId, record.authorId);
  return (
    <div className="site site--sns moment">
      <MomentBar navigate={nav.navigate} />
      <section className="moment-profile">
        <header className="moment-profile__head">
          {acc.avatar && <ImageAsset id={acc.avatar} variant="avatar" className="moment-profile__avatar" />}
          <div>
            <h1 className="moment-profile__handle">{acc.handle}</h1>
            <p className="moment-profile__name">{acc.displayName}</p>
            <p className="moment-profile__stats">
              <span>게시물 {posts.length}</span>
              <span>팔로잉 {acc.following?.length ?? 0}</span>
            </p>
            {acc.bio && <p className="moment-profile__bio">{acc.bio}</p>}
          </div>
        </header>
        {acc.following && acc.following.length > 0 && (
          <div className="moment-profile__following">
            <span>팔로잉</span>
            {acc.following.map((h) => {
              const url = profileUrl(scenario, h);
              return url ? (
                <button key={h} type="button" className="chip" onClick={() => nav.navigate(url)}>
                  @{h}
                </button>
              ) : null;
            })}
          </div>
        )}
        <ul className="moment-grid" aria-label="게시물">
          {posts.map((p) => (
            <li key={p.id}>
              <button type="button" className="moment-grid__item" onClick={() => nav.navigate(p.url)} aria-label={`${p.title} (${formatDate(p.date)})`}>
                {p.doc?.images?.[0] ? <ImageAsset id={p.doc.images[0].assetId} variant="thumb" style={{ aspectRatio: '1 / 1' }} /> : <span className="moment-grid__text">{p.title}</span>}
                <span className="moment-grid__label">{p.title}</span>
              </button>
            </li>
          ))}
        </ul>
        {posts.length === 0 && <p className="moment-profile__empty">아직 게시물이 없어요.</p>}
      </section>
    </div>
  );
}
