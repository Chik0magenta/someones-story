import { useEffect, useRef } from 'react';
import { useGame } from '../../app/GameContext';
import { useIsMobile, useReducedMotion, useTypewriter } from '../../app/hooks';
import type { DialogueLine } from '../../types/scenario';
import { ImageAsset } from '../ImageAsset/ImageAsset';

interface Props {
  line: DialogueLine;
  onAdvance: () => void;
  /** 마지막 줄이면 '닫기' 표시 */
  isLast?: boolean;
  /** 대화창 안에 작은 초상화를 보여 줄지 */
  showPortrait?: boolean;
  onSkip?: () => void;
  skipLabel?: string;
  variant?: 'scene' | 'overlay';
  autoFocus?: boolean;
}

export function speakerName(line: DialogueLine, guideName: string, characterName: (id: string) => string | undefined): string | null {
  if (!line.speaker || line.speaker === 'narration') return null;
  if (line.speaker === 'guide') return guideName;
  return characterName(line.speaker) ?? line.speaker;
}

/** 비주얼 노벨 스타일 대화창. 클릭/Enter/Space로 진행, 타자 효과 중 누르면 즉시 완성 */
export function DialogueBox({ line, onAdvance, isLast, showPortrait, onSkip, skipLabel = '건너뛰기', variant = 'scene', autoFocus = true }: Props) {
  const { scenario, audio } = useGame();
  const reduced = useReducedMotion();
  const isMobile = useIsMobile();
  const text = isMobile && line.mobileText ? line.mobileText : line.text;
  const { shown, done, finish } = useTypewriter(text, 30, !reduced);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dlg = scenario.source.dialogue;
  const name = speakerName(line, dlg.guide.name, (id) => scenario.characters.get(id)?.name);
  const portraitId = line.speaker === 'guide' ? dlg.guide.portraits[line.expression ?? 'default'] ?? dlg.guide.portraits.default : undefined;

  useEffect(() => {
    if (autoFocus) btnRef.current?.focus({ preventScroll: true });
  }, [line, autoFocus]);

  const advance = () => {
    if (!done) {
      finish();
      return;
    }
    audio.playSfx('sfx_click');
    onAdvance();
  };

  return (
    <div className={`dialogue dialogue--${variant} ${name ? '' : 'dialogue--narration'}`}>
      {showPortrait && portraitId && (
        <div className="dialogue__portrait">
          <ImageAsset id={portraitId} variant="portrait" />
        </div>
      )}
      <div className="dialogue__panel">
        {name && <div className="dialogue__name">{name}</div>}
        <button ref={btnRef} type="button" className="dialogue__text" onClick={advance} aria-label={`${name ? name + ': ' : ''}${text} — ${isLast ? '닫기' : '다음'}`}>
          <span aria-hidden="true">{shown}</span>
          <span className="sr-only">{text}</span>
          <span className={`dialogue__next ${done ? 'is-ready' : ''}`} aria-hidden="true">
            {isLast ? '✓' : '▼'}
          </span>
        </button>
        {onSkip && (
          <button type="button" className="dialogue__skip" onClick={onSkip}>
            {skipLabel}
          </button>
        )}
      </div>
    </div>
  );
}
