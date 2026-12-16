import { useGame } from '../../../app/GameContext';
import { displayUrl, homeUrl } from '../../../engine/urls';
import type { Website } from '../../../types/scenario';
import { ImageAsset } from '../../ImageAsset/ImageAsset';
import type { NavProps } from '../RichText';

/** 블로그·SNS 사이트의 첫 화면 (모든 글을 한 번에 보여 주지 않음) */
export function SiteLanding({ site, navigate, searchFor }: { site: Website } & NavProps) {
  const { scenario } = useGame();
  const featured = (site.featuredAccounts ?? [])
    .map((h) => [...scenario.accounts.values()].find((a) => a.account.handle === h && a.account.siteId === site.id))
    .filter((a): a is NonNullable<typeof a> => !!a);
  return (
    <div className={`site site--${site.kind} landing landing--${site.kind}`}>
      <h1 className="landing__logo">{site.name}</h1>
      {site.tagline && <p className="landing__tagline">{site.tagline}</p>}
      {featured.length > 0 && (
        <section className="landing__section">
          <h2>오늘의 추천 블로그</h2>
          <ul className="landing__cards">
            {featured.map(({ account }) => (
              <li key={account.handle}>
                <button type="button" className="landing__card" onClick={() => navigate(`${site.domain}/${account.handle}`)}>
                  {account.avatar && <ImageAsset id={account.avatar} variant="avatar" />}
                  <span>
                    <strong>{account.blogTitle ?? account.displayName}</strong>
                    <small>{account.bio}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {site.featuredTags && site.featuredTags.length > 0 && (
        <section className="landing__section">
          <h2>지금 많이 찾는 태그</h2>
          <ul className="landing__tags">
            {site.featuredTags.map((t) => (
              <li key={t}>
                <button type="button" className="chip" onClick={() => searchFor('#' + t)}>
                  #{t}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="landing__hint">원하는 기록은 StorySearch에서 검색해 보세요.</p>
    </div>
  );
}

export function NotFound({ url, navigate }: { url: string } & NavProps) {
  const { scenario } = useGame();
  return (
    <div className="site not-found">
      <p className="not-found__code" aria-hidden="true">
        404
      </p>
      <h1>페이지를 찾을 수 없어요</h1>
      <p className="not-found__url">{displayUrl(url)}</p>
      <p>이 작은 인터넷에는 없는 주소예요. 주소를 다시 확인하거나 검색해 보세요.</p>
      <button type="button" className="btn btn--soft" onClick={() => navigate(homeUrl(scenario))}>
        StorySearch로 가기
      </button>
    </div>
  );
}
