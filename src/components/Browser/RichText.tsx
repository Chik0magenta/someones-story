import { Fragment } from 'react';
import { useGame } from '../../app/GameContext';
import { parseRichText } from '../../engine/richText';
import { profileUrl, urlForTarget } from '../../engine/urls';

export interface NavProps {
  navigate: (url: string) => void;
  searchFor: (query: string) => void;
}

/** 본문 한 문단을 링크·멘션·태그가 살아 있는 형태로 렌더링 */
export function RichText({ text, navigate, searchFor }: { text: string } & NavProps) {
  const { scenario } = useGame();
  return (
    <>
      {parseRichText(text).map((t, i) => {
        switch (t.type) {
          case 'text':
            return <Fragment key={i}>{t.text}</Fragment>;
          case 'link':
            return (
              <button key={i} type="button" className="inline-link" onClick={() => navigate(urlForTarget(scenario, t.target))}>
                {t.label}
              </button>
            );
          case 'mention': {
            const url = profileUrl(scenario, t.handle);
            return url ? (
              <button key={i} type="button" className="inline-link inline-link--mention" onClick={() => navigate(url)}>
                @{t.handle}
              </button>
            ) : (
              <Fragment key={i}>@{t.handle}</Fragment>
            );
          }
          case 'tag':
            return (
              <button key={i} type="button" className="inline-link inline-link--tag" onClick={() => searchFor('#' + t.tag)}>
                #{t.tag}
              </button>
            );
        }
      })}
    </>
  );
}
