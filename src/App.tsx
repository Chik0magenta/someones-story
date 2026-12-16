import { useEffect } from 'react';
import { GameProvider, useGame } from './app/GameContext';
import { CampaignScene, ExplanationScene, MessengerScene } from './scenes/EndingScenes';
import { GameScene } from './scenes/GameScene';
import { IntroScene } from './scenes/IntroScene';
import { TitleScene } from './scenes/TitleScene';
import { TransitionOverlay } from './scenes/TransitionOverlay';

const WARM_SCENES = new Set(['title', 'intro', 'game']);

function Scenes() {
  const { state, audio } = useGame();
  const scene = state.scene;

  // 첫 사용자 입력에서 오디오 잠금 해제 (브라우저 자동재생 제한 대응)
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [audio]);

  // 장면별 음악: 전반부는 따뜻한 BGM, 제출 이후에는 정적
  useEffect(() => {
    if (WARM_SCENES.has(scene) && !(scene === 'title' && state.submitted && state.resumeScene === 'explanation')) {
      audio.stopAmbient(600);
      audio.playBgm('bgm_main');
    } else {
      audio.stopBgm(scene === 'transition' ? 120 : 600);
      if (scene === 'messenger' || scene === 'campaign') audio.playAmbient('amb_room');
      else audio.stopAmbient(1500);
    }
  }, [scene, audio, state.submitted, state.resumeScene]);

  // 장면 전환 시 문서 제목과 테마
  useEffect(() => {
    document.documentElement.dataset.theme = WARM_SCENES.has(scene) ? 'warm' : 'cold';
  }, [scene]);

  switch (scene) {
    case 'title':
      return <TitleScene />;
    case 'intro':
      return <IntroScene />;
    case 'game':
      return <GameScene />;
    case 'transition':
      return (
        <>
          <GameScene />
          <TransitionOverlay />
        </>
      );
    case 'messenger':
      return <MessengerScene />;
    case 'campaign':
      return <CampaignScene />;
    case 'explanation':
      return <ExplanationScene />;
  }
}

export default function App() {
  return (
    <GameProvider>
      <Scenes />
    </GameProvider>
  );
}
