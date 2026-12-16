import { defineConfig } from '@playwright/test';

/**
 * 프로덕션 빌드(dist/)를 GitHub Pages와 같은 하위 경로(/someones-story/)에서 띄워 처음부터 끝까지 플레이합니다.
 * PC에 설치된 Microsoft Edge를 사용합니다 (브라우저를 따로 내려받지 않음).
 * Edge가 없다면: npx playwright install chromium 후 아래 channel 줄을 지우세요.
 */
const PORT = 4174;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}/someones-story/`,
    channel: 'msedge',
    locale: 'ko-KR',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `npm run build && node tests/e2e/serve-subpath.mjs ${PORT}`,
    url: `http://localhost:${PORT}/someones-story/`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
