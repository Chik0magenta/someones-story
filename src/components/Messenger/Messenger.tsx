import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameContext';
import { useReducedMotion } from '../../app/hooks';
import { fillTemplate } from '../../engine/richText';
import { blankDisplayValues } from '../../engine/scenario';
import { ImageAsset } from '../ImageAsset/ImageAsset';

interface Bubble {
  from: 'me' | 'them';
  text: string;
  status: 'sent' | 'read' | null;
}

const sleep = (ms: number, signal: { cancelled: boolean }) =>
  new Promise<void>((resolve) => {
    const id = window.setTimeout(resolve, ms);
    if (signal.cancelled) {
      window.clearTimeout(id);
      resolve();
    }
  });

/**
 * 어두운 메신저 화면에서 미리 작성된 가상 메시지를 재생합니다.
 * 실제 발송·외부 연동·링크·입력 요구는 없습니다.
 */
export function Messenger({ onFinished }: { onFinished: () => void }) {
  const { scenario, audio } = useGame();
  const reduced = useReducedMotion();
  const m = scenario.source.ending.messenger;
  const values = blankDisplayValues(scenario);
  const script = m.script.map((l) => ({ from: l.from, text: fillTemplate(l.text, values) }));

  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState('');
  const [themTyping, setThemTyping] = useState(false);
  const [done, setDone] = useState(false);
  const skipRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  useEffect(() => {
    const signal = { cancelled: false };
    const wait = (ms: number) => sleep(skipRef.current ? 0 : reduced ? Math.min(ms, 500) : ms, signal);

    (async () => {
      await wait(900);
      for (const line of script) {
        if (signal.cancelled) return;
        if (line.from === 'me') {
          if (!reduced && !skipRef.current) {
            const chars = [...line.text];
            for (let i = 1; i <= chars.length; i++) {
              if (signal.cancelled || skipRef.current) break;
              setDraft(chars.slice(0, i).join(''));
              if (i % 2 === 0) audio.playSfx('sfx_typing');
              await sleep(38, signal);
            }
          }
          setDraft(line.text);
          await wait(450);
          setDraft('');
          audio.playSfx('sfx_send');
          setBubbles((b) => [...b, { from: 'me', text: line.text, status: 'sent' }]);
          await wait(1100);
        } else {
          await wait(900);
          setBubbles((b) => b.map((x) => (x.from === 'me' ? { ...x, status: 'read' } : x)));
          setThemTyping(true);
          await wait(1800);
          setThemTyping(false);
          audio.playSfx('sfx_receive');
          setBubbles((b) => [...b, { from: 'them', text: line.text, status: null }]);
          await wait(1500);
        }
      }
      // 마지막 메시지가 읽히고, 상대가 답장을 쓰기 시작한다
      await wait(1400);
      setBubbles((b) => b.map((x) => (x.from === 'me' ? { ...x, status: 'read' } : x)));
      await wait(900);
      setThemTyping(true);
      setDone(true);
      await sleep(skipRef.current ? 1200 : m.endHoldMs, signal);
      if (!signal.cancelled) finishedRef.current();
    })();

    return () => {
      signal.cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [bubbles, themTyping, reduced]);

  const lastMe = bubbles.map((b, i) => (b.from === 'me' ? i : -1)).filter((i) => i >= 0).pop();
  const lastPreview = bubbles.length ? bubbles[bubbles.length - 1].text : '';

  return (
    <div className="messenger" aria-label={m.appName}>
      <aside className="messenger__side">
        <h2 className="messenger__app">{m.appName}</h2>
        <div className="messenger__me">
          <span className="messenger__me-label">{m.myProfileLabel}</span>
          <div className="messenger__me-card">
            {m.sender.avatar && <ImageAsset id={m.sender.avatar} variant="avatar" className="messenger__avatar" />}
            <span>
              <strong>{m.sender.name}</strong>
              {m.sender.status && <small>{m.sender.status}</small>}
            </span>
          </div>
        </div>
        <ul className="messenger__list">
          <li className="is-current">
            {m.recipient.avatar && <ImageAsset id={m.recipient.avatar} variant="avatar" className="messenger__avatar" />}
            <span>
              <strong>{m.recipient.name}</strong>
              <small>{lastPreview || '새로운 대화'}</small>
            </span>
          </li>
        </ul>
      </aside>

      <section className="messenger__chat" aria-label={`${m.recipient.name}와의 대화`}>
        <header className="messenger__chat-head">
          {m.recipient.avatar && <ImageAsset id={m.recipient.avatar} variant="avatar" className="messenger__avatar" />}
          <strong>{m.recipient.name}</strong>
        </header>
        <div className="messenger__log" ref={listRef} role="log" aria-live="polite">
          <p className="messenger__day">
            {m.dayLabel} {m.timeLabel}
          </p>
          {bubbles.map((b, i) => (
            <div key={i} className={`bubble-row bubble-row--${b.from}`}>
              {b.from === 'them' && m.recipient.avatar && <ImageAsset id={m.recipient.avatar} variant="avatar" className="messenger__avatar messenger__avatar--sm" />}
              <div className={`bubble bubble--${b.from}`}>{b.text}</div>
              {b.from === 'me' && i === lastMe && b.status && (
                <span className="bubble__status">{b.status === 'read' ? m.readLabel : `${m.sentLabel} ✓`}</span>
              )}
            </div>
          ))}
          {themTyping && (
            <div className="bubble-row bubble-row--them">
              <div className="bubble bubble--them bubble--typing" aria-label={`${m.recipient.name} ${m.typingLabel}`}>
                <span />
                <span />
                <span />
              </div>
              <span className="bubble__status">{m.typingLabel}</span>
            </div>
          )}
        </div>
        <div className="messenger__input" aria-hidden="true">
          <span className={draft ? 'has-text' : ''}>{draft || m.inputPlaceholder}</span>
          <span className="messenger__send">➤</span>
        </div>
      </section>

      <div className="messenger__controls">
        {done ? (
          <button type="button" className="btn btn--dark" onClick={() => finishedRef.current()}>
            {m.continueLabel}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--dark btn--quiet"
            onClick={() => {
              skipRef.current = true;
            }}
          >
            {m.skipLabel}
          </button>
        )}
      </div>
    </div>
  );
}
