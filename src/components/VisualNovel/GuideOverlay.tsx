import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameContext';
import { DialogueBox } from './DialogueBox';

/**
 * 게임 화면 하단의 안내 대화창. 필요할 때만 나타나고, 다 읽으면 사라집니다.
 */
export function GuideOverlay() {
  const { guide, dismissGuide } = useGame();
  const [index, setIndex] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  // 사용자가 안내창을 조작 중이면 다음 줄에도 포커스를 유지 (키보드로 계속 넘길 수 있게)
  const keepFocus = useRef(false);

  useEffect(() => setIndex(0), [guide]);

  const close = () => {
    keepFocus.current = false;
    dismissGuide();
  };

  useEffect(() => {
    if (!guide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        keepFocus.current = false;
        dismissGuide();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guide, dismissGuide]);

  if (!guide) return null;
  const line = guide.lines[Math.min(index, guide.lines.length - 1)];
  const isLast = index >= guide.lines.length - 1;

  return (
    <div className="guide-overlay" role="dialog" aria-label="안내" aria-live="polite" ref={boxRef}>
      <DialogueBox
        key={`${guide.key}-${index}`}
        line={line}
        isLast={isLast}
        variant="overlay"
        showPortrait
        autoFocus={keepFocus.current}
        onAdvance={() => {
          keepFocus.current = !!boxRef.current?.contains(document.activeElement);
          if (isLast) close();
          else setIndex((i) => i + 1);
        }}
        onSkip={guide.lines.length > 1 && !isLast ? close : undefined}
        skipLabel="닫기"
      />
    </div>
  );
}
