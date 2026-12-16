import { expect, test, type Page } from '@playwright/test';
import { SPOILER_TERMS } from '../../src/engine/scenarioCheck';

/**
 * 처음부터 끝까지 한 번 플레이합니다 (프로덕션 빌드, 하위 경로 /someones-story/).
 * 연출 대기 시간을 줄이기 위해 prefers-reduced-motion: reduce 로 실행합니다.
 */
test.use({ reducedMotion: 'reduce' });

const ORIGIN = 'localhost:4174';

async function closeGuides(page: Page) {
  const guide = page.getByRole('dialog', { name: '안내' });
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(250);
    if (!(await guide.isVisible())) return;
    await page.keyboard.press('Escape');
  }
  await expect(guide).toBeHidden();
}

async function noHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw, '가로 스크롤 없음').toBeLessThanOrEqual(cw);
}

async function noSpoilers(page: Page, where: string) {
  const text = await page.evaluate(() => document.body.innerText);
  for (const term of SPOILER_TERMS) expect(text.includes(term), `${where}: '${term}'`).toBe(false);
}

test('타이틀부터 해설까지 한 번에 플레이', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  const external: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if ((u.protocol === 'http:' || u.protocol === 'https:') && u.host !== ORIGIN) external.push(r.url());
  });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  const showBrowser = async () => mobile && (await page.getByRole('button', { name: '인터넷' }).click());
  const showDiary = async () => mobile && (await page.getByRole('button', { name: /^다이어리 \d\/\d/ }).click());
  const go = async (url: string) => {
    await showBrowser();
    const bar = page.getByRole('textbox', { name: '주소 또는 검색어' });
    await bar.fill(url);
    await bar.press('Enter');
  };
  const scrap = async () => {
    await page.getByRole('button', { name: '스크랩', exact: true }).click();
    await expect(page.getByRole('button', { name: '스크랩됨' })).toBeVisible();
    await closeGuides(page);
  };
  const openChapter = async (no: string) => {
    await showDiary();
    await page.getByRole('button', { name: no, exact: true }).click();
  };
  const checkChapter = async () => {
    await page.getByRole('button', { name: '이야기 맞춰 보기' }).click();
  };

  // ---------- 타이틀 ----------
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: "Someone's Story" })).toBeVisible();
  await noSpoilers(page, '타이틀');
  await page.getByRole('button', { name: /이야기 시작/ }).click();

  // ---------- 도입부 (키보드로 두 줄 넘긴 뒤 건너뛰기) ----------
  const line = page.locator('.dialogue__text');
  await expect(line).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '건너뛰기' }).click();

  // ---------- 게임 화면 + 튜토리얼 ----------
  await expect(page.getByRole('region', { name: '가상 웹브라우저' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '안내' })).toBeVisible();
  await closeGuides(page);
  await noHorizontalScroll(page);
  if (mobile) await expect(page.getByRole('region', { name: '다이어리' })).toBeHidden();
  else await expect(page.getByRole('region', { name: '다이어리' })).toBeVisible();

  // ---------- 탐색: 검색 → 결과 → 링크 ----------
  const searchBox = page.getByRole('textbox', { name: '검색어', exact: true });
  await searchBox.fill('하람');
  await searchBox.press('Enter');
  await expect(page.getByText(/‘하람’에 대한 기록 \d+건/)).toBeVisible();
  await closeGuides(page);
  await page.getByRole('button', { name: '하람 (@haram.draws)' }).click();
  await expect(page.getByRole('heading', { name: 'haram.draws' })).toBeVisible();
  await page.getByRole('button', { name: '@jiwoo.jj' }).click(); // 팔로잉 링크
  await expect(page.getByRole('heading', { name: 'jiwoo.jj' })).toBeVisible();
  await page.getByRole('button', { name: '뒤로 가기' }).click();
  await expect(page.getByRole('heading', { name: 'haram.draws' })).toBeVisible();

  await go('daylog.example/sunshine/post/1');
  await expect(page.getByRole('heading', { name: '햇살아, 반가워' })).toBeVisible();
  await scrap();
  await go('haebaragi-kinder.example/album/2010-recital');
  await expect(page.getByRole('heading', { name: '2010 꿈나무 발표회를 마치고' })).toBeVisible();
  await scrap();
  await go('nowhere.example/abc');
  await expect(page.getByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeVisible();
  await noSpoilers(page, '탐색');

  // ---------- 다이어리 1장: 오답 → 근거 필요 → 완성 ----------
  await openChapter('01');
  await page.getByRole('textbox', { name: '하얀 토끼 인형의 이름' }).fill('몽실이');
  const birthday = page.getByRole('textbox', { name: '하람이가 태어난 날' });
  await birthday.fill('5월 13일');
  await checkChapter();
  await expect(page.getByText('그날은 돌잔치를', { exact: false }).first()).toBeVisible(); // 근접 오답 안내
  await closeGuides(page);
  await birthday.fill('2005.5.14');
  await checkChapter();
  await expect(page.locator('.memo__result')).toContainText('기록');
  await page.getByLabel('하람이가 태어난 날에 붙일 근거 기록').selectOption('kinder-recital');
  await checkChapter();
  await expect(page.locator('.memo__result')).toContainText('다른 기록');
  await page.getByLabel('하람이가 태어난 날에 붙일 근거 기록').selectOption('blog-birth');
  await checkChapter();
  await expect(page.getByRole('img', { name: '이 챕터의 이야기가 완성되었습니다' })).toBeVisible();
  await closeGuides(page);

  // 힌트 열기 (2장)
  await openChapter('02');
  await page.getByRole('button', { name: /힌트 1\/2/ }).click();
  await expect(page.locator('.memo__hints li')).toHaveCount(1);
  await page.getByRole('textbox', { name: '다녔던 유치원' }).fill('해바라기 유치원 별님반');
  await page.getByRole('textbox', { name: '별님반 담임 선생님' }).fill('박은주 선생님');
  await page.getByRole('textbox', { name: '별님반 연극의 제목' }).fill('토끼와 거북이');
  await checkChapter();
  await expect(page.getByText('다른 반의 연극', { exact: false }).first()).toBeVisible();
  await closeGuides(page);
  await page.getByRole('textbox', { name: '별님반 연극의 제목' }).fill('달토끼의 소원');
  await checkChapter();
  await expect(page.getByRole('img', { name: '이 챕터의 이야기가 완성되었습니다' })).toBeVisible();
  await closeGuides(page);

  await openChapter('03');
  await page.getByRole('textbox', { name: '지금 다니는 학교' }).fill('솔빛대 시각디자인과');
  await page.getByRole('textbox', { name: '첫 그림책의 제목' }).fill('몽실이의긴여행');
  await checkChapter();
  await closeGuides(page);

  // ---------- 마지막 장 → 완성된 이야기 → 제출 ----------
  await expect(page.getByRole('heading', { name: '이야기의 마지막 장' })).toBeVisible();
  await expect(page.getByLabel('이야기 완성도 7 / 7')).toBeVisible();
  await noSpoilers(page, '완성 직전');
  await page.getByRole('button', { name: '완성된 이야기 펼쳐 보기' }).click();
  const celebration = page.getByRole('dialog', { name: '축하해요!' });
  await expect(celebration).toBeVisible();
  await expect(celebration).toContainText('달토끼의 소원');
  await noSpoilers(page, '축하');
  await page.getByRole('button', { name: '다이어리 건네기' }).click();

  // ---------- 메신저 ----------
  const messenger = page.locator('.messenger');
  await expect(messenger).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'cold');
  await expect(messenger).toContainText('해바라기유치원 별님반 하람이 맞니');
  if (mobile) await page.getByRole('button', { name: '건너뛰기' }).click();
  await expect(messenger).toContainText('부탁 하나만', { timeout: 30_000 });
  await expect(messenger.locator('a[href]')).toHaveCount(0); // 링크 없음
  await noHorizontalScroll(page);

  // ---------- 캠페인 → 해설 ----------
  await expect(page.getByRole('button', { name: /이야기의 출처 살펴보기/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('타인의 이야기를 공유하기 전에')).toBeVisible();
  await page.getByRole('button', { name: /이야기의 출처 살펴보기/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('스피어 피싱');
  await expect(page.getByText('12개의 기록 가운데, 하람이 스스로 공개한 기록은 1개뿐')).toBeVisible();
  await expect(page.getByText('2개의 기록을 스크랩했습니다', { exact: false })).toBeVisible();
  await expect(page.getByText('실제 메시지는 어디에도 전송되지 않았으며', { exact: false })).toBeVisible();
  await noHorizontalScroll(page);

  // ---------- 다시 시작 ----------
  await page.getByRole('button', { name: '처음부터 다시 하기' }).click();
  await expect(page.getByRole('button', { name: /이야기 시작/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'warm');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':save:')))).toEqual([]);

  expect(external, '외부 요청 없음').toEqual([]);
  expect(errors, '콘솔 오류 없음').toEqual([]);
});

test('새로 고침해도 이어서 할 수 있다', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: /이야기 시작/ }).click();
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await closeGuides(page);
  await page.getByRole('textbox', { name: '주소 또는 검색어' }).fill('daylog.example/sunshine/post/112');
  await page.getByRole('textbox', { name: '주소 또는 검색어' }).press('Enter');
  await expect(page.getByRole('heading', { name: '몽실이 없인 못 자요' })).toBeVisible();
  await page.waitForTimeout(400); // 저장 디바운스

  await page.reload();
  await expect(page.getByRole('button', { name: '이어서 하기' })).toBeVisible();
  await page.getByRole('button', { name: '이어서 하기' }).click();
  await expect(page.getByRole('heading', { name: '몽실이 없인 못 자요' })).toBeVisible();
});

test('근거 기록은 한 번에 생일 칸에 붙고, 시연 버튼은 원래 진행을 지우지 않는다', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  await page.goto('./');
  await page.getByRole('button', { name: /이야기 시작/ }).click();
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await closeGuides(page);
  const bar = page.getByRole('textbox', { name: '주소 또는 검색어' });
  await bar.fill('daylog.example/sunshine/post/1');
  await bar.press('Enter');
  await page.getByRole('button', { name: '스크랩', exact: true }).click();
  await closeGuides(page);
  if (mobile) await page.getByRole('button', { name: /^다이어리 \d\/\d/ }).click();

  // 위에서 아래 순서로 입력해 마지막 포커스가 인형 칸이어도 근거는 생일에 붙는다
  await page.getByRole('button', { name: '01', exact: true }).click();
  await page.getByRole('textbox', { name: '하람이가 태어난 날' }).fill('5월 14일');
  await page.getByRole('textbox', { name: '하얀 토끼 인형의 이름' }).fill('몽실이');
  await expect(page.locator('.chapter-page select')).toHaveCount(1);
  await page.getByLabel('하람이가 태어난 날에 붙일 근거 기록').selectOption('blog-birth');
  await page.getByRole('button', { name: '이야기 맞춰 보기' }).click();
  await expect(page.getByRole('img', { name: '이 챕터의 이야기가 완성되었습니다' })).toBeVisible();
  await closeGuides(page);
  await page.getByRole('button', { name: '02', exact: true }).click();
  await expect(page.locator('.chapter-page select')).toHaveCount(0);

  // 시연 버튼
  const demo = page.getByRole('button', { name: /시연용/ });
  await expect(demo).toHaveCount(0);
  const pill = page.locator('.game__progress');
  for (let i = 0; i < 5; i++) await pill.click();
  await noHorizontalScroll(page);
  await demo.click();
  await page.getByRole('button', { name: '다이어리 건네기' }).click();
  await expect(page.locator('.messenger')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await page.getByRole('button', { name: /이야기의 출처 살펴보기/ }).click({ timeout: 30_000 });
  await page.getByRole('button', { name: '처음부터 다시 하기' }).click();

  await page.getByRole('button', { name: '이어서 하기' }).click();
  await expect(page.locator('.game__progress')).toContainText('2/7');
});
