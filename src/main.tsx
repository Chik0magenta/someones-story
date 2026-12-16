import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { scenario } from './data';
import { checkScenario } from './engine/scenarioCheck';
import './styles/base.css';
import './styles/scenes.css';
import './styles/placeholder.css';
import './styles/game.css';
import './styles/browser.css';
import './styles/sites.css';
import './styles/diary.css';
import './styles/ending.css';

// 개발 중에는 시나리오 데이터 오류를 콘솔에 알려 줍니다.
if (import.meta.env.DEV) {
  const report = checkScenario(scenario);
  if (report.errors.length) console.error('[시나리오 검증 오류]', report.errors);
  if (report.warnings.length) console.warn('[시나리오 검증 경고]', report.warnings);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
