// 화면 캡처 만들기: node tests/screenshots.cjs  → docs/screenshots/01~17(1단계). 19~31은 SHOTS=1 npm test가 만든다.
// CHROME_PATH=브라우저 경로 를 주면 그 브라우저로 띄운다.
// 캡처에는 가짜 데이터만 쓴다(실명·실제 와인 목록 없음).
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { createServer } = await import(path.join(ROOT, 'tools', 'serve.mjs'));
  const server = createServer(ROOT);
  await new Promise((r) => server.listen(8125, r));
  const base = 'http://localhost:8125/tasting-note/';
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

  async function run(device, fn) {
    const ctx = await browser.newContext({ ...devices[device] });
    const page = await ctx.newPage();
    await fn(page);
    await ctx.close();
  }
  const shot = (page, name, full = false) => page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: full });
  const next = (page) => page.getByRole('button', { name: '다음', exact: true }).click();
  const pick = (page, name) => page.getByRole('radio', { name, exact: true }).click();

  await run('Pixel 7', async (page) => {
    await page.goto(base);
    await page.getByRole('button', { name: '시작하기' }).click();
    await page.fill('#nickname', '포도알');
    await shot(page, '01-nickname');
    await page.getByRole('button', { name: '다음' }).click();
    await page.getByRole('button', { name: '나중에 할게요' }).click();

    const samples = [
      { name: '연습용 화이트 B', color: '화이트', hue: '레몬색', aromas: ['레몬', '풀'], grape: '소비뇽 블랑', comment: '상큼해서 여름에 마시고 싶다', rating: 5 },
      { name: '연습용 레드 A', color: '레드', hue: '루비', aromas: ['체리', '바닐라'], grape: '카베르네 소비뇽', comment: '진하고 묵직하다', rating: 4, shots: true },
    ];
    for (const s of samples) {
      await page.goto(base + '#/new');
      await page.fill('#wine-name', s.name); await next(page);
      await pick(page, s.color); await next(page);
      await page.fill('#wine-date', '2027-03-05'); await page.locator('#wine-date').dispatchEvent('change');
      if (s.shots) await shot(page, '03-date-session');
      await next(page);
      await pick(page, '중간'); await next(page);
      await pick(page, s.hue); if (s.shots) await shot(page, '04-appearance'); await next(page);
      await pick(page, '강함'); await next(page);
      for (const a of s.aromas) await page.getByRole('button', { name: a, exact: true }).click();
      if (s.shots) await shot(page, '05-aromas');
      await next(page);
      await pick(page, '드라이'); await next(page);
      await page.getByRole('button', { name: '이게 뭐예요?' }).click();
      await pick(page, '높음');
      if (s.shots) await shot(page, '06-acidity-help');
      await next(page);
      if (s.color === '레드') { await pick(page, '높음'); await next(page); }
      await pick(page, '중간'); await next(page);
      await pick(page, s.color === '레드' ? '묵직함' : '가벼움'); await next(page);
      await pick(page, '중간'); await next(page);
      await pick(page, s.grape); await next(page);
      await page.fill('#food', s.color === '레드' ? '치즈와 먹으니 덜 떫었다' : ''); await next(page);
      await page.fill('#comment', s.comment); await page.getByRole('radio', { name: `별 ${s.rating}개` }).click();
      await page.getByRole('button', { name: '저장하기' }).click();
      await page.getByRole('heading', { name: '저장했어요' }).waitFor();
      if (s.shots) { await page.waitForTimeout(300); await shot(page, '07-saved'); }
    }
    await page.goto(base); await page.waitForTimeout(300); await shot(page, '02-home');
    await page.goto(base + '#/notes/session'); await page.waitForTimeout(300); await shot(page, '08-list-by-session');
    await page.locator('.note-item', { hasText: '연습용 레드 A' }).click(); await page.waitForTimeout(500); await shot(page, '09-detail', true);
    await page.goto(base + '#/varieties'); await page.waitForTimeout(300); await shot(page, '10-varieties');
    await page.goto(base + '#/variety/nebbiolo'); await page.waitForTimeout(300); await shot(page, '11-variety-card', true);
    await page.goto(base + '#/glossary'); await page.waitForTimeout(300); await shot(page, '12-glossary');
    await page.goto(base + '#/settings'); await page.waitForTimeout(1500); await shot(page, '13-settings', true);
    await page.goto(base + '#/backup'); await page.waitForTimeout(300); await shot(page, '14-backup');
    await page.goto(base + '#/settings');
    await page.getByRole('radio', { name: '아주 크게' }).click();
    await page.goto(base + '#/'); await page.waitForTimeout(300); await shot(page, '15-font-xlarge');
  });

  const kakaoCtx = await browser.newContext({ ...devices['Galaxy S9+'], userAgent: devices['Galaxy S9+'].userAgent + ' KAKAOTALK 10.4.5' });
  const kp = await kakaoCtx.newPage();
  await kp.goto(base); await kp.getByRole('heading', { name: /기본 브라우저/ }).waitFor(); await kp.waitForTimeout(500);
  await shot(kp, '16-kakao-guide', true);
  await kakaoCtx.close();

  await run('iPhone 13', async (page) => {
    await page.goto(base);
    await page.getByRole('button', { name: '시작하기' }).click();
    await page.fill('#nickname', '포도알');
    await page.getByRole('button', { name: '다음' }).click();
    await page.getByRole('button', { name: '나중에 할게요' }).click();
    await page.getByRole('button', { name: /새 기록 쓰기/ }).click();
    await page.getByText('아이폰은 꼭 먼저 해 주세요.').waitFor(); await page.waitForTimeout(300);
    await shot(page, '17-iphone-home-screen-first', true);
  });

  await browser.close();
  await new Promise((r) => server.close(r));
  console.log('저장 위치:', OUT);
})();
