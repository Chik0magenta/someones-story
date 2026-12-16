import { useEffect } from 'react';
import { useGame } from '../app/GameContext';
import { useReducedMotion } from '../app/hooks';

/**
 * 제출 직후: (음악은 이미 멈춤) 화면이 서서히 어두워지고 → 짧은 정적 → 메신저.
 * 게임 화면 위에 덮여서, 방금까지 보던 다이어리가 그대로 어둠 속으로 사라집니다.
 */
export function TransitionOverlay() {
  const { scenario, dispatch } = useGame();
  const reduced = useReducedMotion();
  const t = scenario.source.ending.transition;
  const fade = reduced ? 600 : t.fadeMs;
  const silence = reduced ? 900 : t.silenceMs;

  useEffect(() => {
    const id = window.setTimeout(() => dispatch({ type: 'SET_SCENE', scene: 'messenger' }), fade + silence);
    return () => window.clearTimeout(id);
  }, [dispatch, fade, silence]);

  return <div className="blackout" style={{ animationDuration: `${fade}ms` }} role="presentation" aria-hidden="true" />;
}
