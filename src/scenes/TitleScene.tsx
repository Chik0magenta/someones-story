import { useState } from 'react';
import { useGame } from '../app/GameContext';
import { Modal } from '../components/Common/Modal';
import { SoundSettingsPanel } from '../components/Common/SoundSettings';
import { ImageAsset } from '../components/ImageAsset/ImageAsset';

export function TitleScene() {
  const { scenario, state, dispatch, audio, hasSave, resetGame } = useGame();
  const t = scenario.source.dialogue.title;
  const [modal, setModal] = useState<'sound' | 'credits' | 'confirm' | null>(null);
  const canContinue = hasSave && !!state.resumeScene && state.resumeScene !== 'title';

  const start = () => {
    audio.unlock();
    audio.playSfx('sfx_click');
    if (canContinue) resetGame();
    dispatch({ type: 'START_NEW' });
  };
  const cont = () => {
    audio.unlock();
    audio.playSfx('sfx_click');
    dispatch({ type: 'CONTINUE' });
  };

  return (
    <div className="scene title-scene">
      {t.background && <ImageAsset id={t.background} variant="background" className="scene__bg" />}
      <div className="title-scene__veil" aria-hidden="true" />
      <main className="title-scene__card">
        <p className="title-scene__kicker">{t.subtitle}</p>
        <h1 className="title-scene__logo" aria-label={t.gameTitle}>
          {t.gameTitle.split(' ').map((word, w, words) => {
            const offset = words.slice(0, w).join(' ').length + (w ? 1 : 0);
            return (
              <span key={w} className="title-scene__word" aria-hidden="true">
                {[...word].map((ch, i) => (
                  <span key={i} style={{ animationDelay: `${(offset + i) * 0.04}s` }}>
                    {ch}
                  </span>
                ))}
                {w < words.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </h1>
        <div className="title-scene__buttons">
          {canContinue ? (
            <>
              <button type="button" className="btn btn--primary btn--big" onClick={cont} autoFocus>
                {t.continueLabel}
              </button>
              <button type="button" className="btn btn--soft" onClick={() => setModal('confirm')}>
                {t.newGameLabel}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--primary btn--big" onClick={start} autoFocus>
              {t.startLabel} <span aria-hidden="true">→</span>
            </button>
          )}
          <div className="title-scene__sub">
            <button type="button" className="btn btn--ghost" onClick={() => setModal('sound')}>
              ♪ 사운드 설정
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setModal('credits')}>
              크레디트
            </button>
          </div>
        </div>
        <p className="title-scene__notice">{t.notice}</p>
      </main>

      {modal === 'sound' && (
        <Modal title="사운드 설정" onClose={() => setModal(null)}>
          <SoundSettingsPanel />
        </Modal>
      )}
      {modal === 'credits' && (
        <Modal title="크레디트" onClose={() => setModal(null)}>
          <dl className="credits">
            {t.credits.map((c) => (
              <div key={c.role}>
                <dt>{c.role}</dt>
                <dd>{c.name}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
      {modal === 'confirm' && (
        <Modal title="처음부터 다시 시작할까요?" onClose={() => setModal(null)}>
          <p>지금까지 채운 다이어리와 스크랩이 모두 지워져요.</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setModal(null)}>
              취소
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setModal(null);
                start();
              }}
            >
              처음부터 시작
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
