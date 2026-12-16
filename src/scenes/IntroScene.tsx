import { useGame } from '../app/GameContext';
import { ImageAsset } from '../components/ImageAsset/ImageAsset';
import { DialogueBox } from '../components/VisualNovel/DialogueBox';

export function IntroScene() {
  const { scenario, state, dispatch } = useGame();
  const dlg = scenario.source.dialogue;
  const lines = dlg.intro;
  const index = Math.min(state.introIndex, lines.length - 1);
  const line = lines[index];
  const isLast = index >= lines.length - 1;
  const upToNow = lines.slice(0, index + 1);
  const guideAppeared = upToNow.some((l) => l.speaker === 'guide');
  // 표정은 가장 최근에 지정된 것을 유지
  const expression = [...upToNow].reverse().find((l) => l.speaker === 'guide' && l.expression)?.expression ?? 'default';
  const portraitId = guideAppeared ? dlg.guide.portraits[expression] ?? dlg.guide.portraits.default : undefined;

  return (
    <div className="scene intro-scene">
      {dlg.introBackground && <ImageAsset id={dlg.introBackground} variant="background" className="scene__bg" />}
      <div className="intro-scene__veil" aria-hidden="true" />
      {portraitId && (
        <div className="intro-scene__portrait" key={portraitId}>
          <ImageAsset id={portraitId} variant="portrait" />
        </div>
      )}
      <div className="intro-scene__dialogue">
        <DialogueBox
          key={index}
          line={line}
          isLast={isLast}
          onAdvance={() => (isLast ? dispatch({ type: 'FINISH_INTRO' }) : dispatch({ type: 'INTRO_NEXT' }))}
          onSkip={() => dispatch({ type: 'FINISH_INTRO' })}
        />
      </div>
    </div>
  );
}
