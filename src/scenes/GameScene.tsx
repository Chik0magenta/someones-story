import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/GameContext';
import { useIsMobile } from '../app/hooks';
import { Browser } from '../components/Browser/Browser';
import { Modal } from '../components/Common/Modal';
import { SoundSettingsPanel } from '../components/Common/SoundSettings';
import { Diary } from '../components/Diary/Diary';
import { GuideOverlay } from '../components/VisualNovel/GuideOverlay';
import { progress } from '../engine/progression';
import { Celebration } from './Celebration';

export function GameScene() {
  const { scenario, state, dispatch, say, audio, resetGame, startDemo } = useGame();
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<'browser' | 'diary'>('browser');
  const [modal, setModal] = useState<'sound' | 'restart' | null>(null);
  const { solved, total } = progress(scenario, state);
  const dlg = scenario.source.dialogue;

  // 첫 진입 시 조작 안내
  useEffect(() => {
    if (!state.tutorialDone) say({ key: 'tutorial', lines: dlg.tutorial, onDone: () => dispatch({ type: 'FINISH_TUTORIAL' }) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 모든 챕터를 끝내면 모바일에서는 다이어리 탭으로
  useEffect(() => {
    if (state.diaryPage === 'final' && isMobile) setTab('diary');
  }, [state.diaryPage, isMobile]);

  const openRecord = (url: string) => {
    dispatch({ type: 'NAVIGATE', url });
    if (isMobile) setTab('browser');
  };

  // 시연용: 진행도 표시를 연달아 5번 누르면 숨은 버튼이 나타난다 (다시 5번 누르면 숨김)
  const [demoShown, setDemoShown] = useState(false);
  const taps = useRef({ count: 0, at: 0 });
  const tapProgress = () => {
    const now = Date.now();
    taps.current = { count: now - taps.current.at < 1000 ? taps.current.count + 1 : 1, at: now };
    if (taps.current.count < 5) return;
    taps.current.count = 0;
    setDemoShown((v) => !v);
  };

  const transitioning = state.scene === 'transition';

  return (
    <div className={`scene game ${isMobile ? 'game--mobile' : ''}`} data-tab={tab} aria-hidden={transitioning || undefined}>
      <header className="game__header">
        <span className="game__logo">Someone's Story</span>
        <span className="game__progress" onClick={tapProgress} aria-label={`이야기 완성도 ${solved}/${total}`}>
          <span aria-hidden="true">✎</span> {solved}/{total}
        </span>
        <span className="game__spacer" />
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={() => say({ key: `tutorial-replay-${Date.now()}`, lines: dlg.tutorial })}
        >
          도움말
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setModal('sound')} aria-label="사운드 설정">
          ♪ 사운드
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setModal('restart')}>
          메뉴
        </button>
      </header>

      {demoShown && (
        <div className="game__demo">
          <button
            type="button"
            className="btn btn--soft btn--small"
            onClick={() => {
              setDemoShown(false);
              startDemo();
            }}
          >
            시연용 · 엔딩으로 바로 가기 <span aria-hidden="true">→</span>
          </button>
        </div>
      )}

      <div className="game__main">
        <div className="game__browser" hidden={isMobile && tab !== 'browser'}>
          <Browser />
        </div>
        <div className="game__diary" hidden={isMobile && tab !== 'diary'}>
          <Diary onOpenRecord={openRecord} />
        </div>
      </div>

      {isMobile && (
        <nav className="game__tabs" aria-label="화면 전환">
          <button type="button" className={tab === 'browser' ? 'is-current' : ''} aria-pressed={tab === 'browser'} onClick={() => setTab('browser')}>
            <span aria-hidden="true">⌕</span> 인터넷
          </button>
          <button
            type="button"
            className={tab === 'diary' ? 'is-current' : ''}
            aria-pressed={tab === 'diary'}
            onClick={() => {
              audio.playSfx('sfx_page');
              setTab('diary');
            }}
          >
            <span aria-hidden="true">✎</span> 다이어리 {solved}/{total}
            {state.scraps.length > 0 && <span className="game__tabs-badge">스크랩 {state.scraps.length}</span>}
          </button>
        </nav>
      )}

      <GuideOverlay />
      {state.celebrationOpen && <Celebration />}

      {modal === 'sound' && (
        <Modal title="사운드 설정" onClose={() => setModal(null)}>
          <SoundSettingsPanel />
        </Modal>
      )}
      {modal === 'restart' && (
        <Modal title="메뉴" onClose={() => setModal(null)}>
          <p>진행 상황은 이 브라우저에 자동으로 저장돼요.</p>
          <div className="modal__actions modal__actions--column">
            <button
              type="button"
              className="btn btn--soft"
              onClick={() => {
                setModal(null);
                dispatch({ type: 'GO_TITLE' });
              }}
            >
              타이틀 화면으로
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setModal(null);
                resetGame();
              }}
            >
              기록을 지우고 처음부터 다시
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
