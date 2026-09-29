import { chromium } from 'playwright-core';
const EXE = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const results = [];
function log(vp, test, status, detail = '') {
  results.push({ vp, test, status, detail });
  console.log(`[${vp}] ${test}: ${status === 'fail' ? 'FAIL ' : 'OK   '} ${detail}`);
}
async function main() {
  const login = await (await fetch('http://localhost:5000/User/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'smokeuser', password: 'SmokeTest123!' }),
  })).json();
  if (!login.token) { console.log('LOGIN FAILED'); process.exit(1); }
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }, { w: 320, h: 800 }]) {
    const tag = `${vp.w}x${vp.h}`;
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    await ctx.addInitScript(({ token, user }) => {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
    }, { token: login.token, user: login.user });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(`CONSOLE: ${m.text()}`); });
    try {
      await page.goto('http://localhost:5173/analytics', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('text=Your learning journey starts here.', { timeout: 15000 });
      const btn = await page.getByRole('button', { name: /Start Practicing/ }).isVisible();
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const realErrs = errs.filter((e) => e !== 'CONSOLE: Failed to load resource: the server responded with a status of 404 (Not Found)');
      const ok = btn && ov <= 0 && realErrs.length === 0;
      log(tag, 'empty-stable', ok ? 'pass' : 'fail', `cta=${btn} overflow=${ov} errs=${realErrs.length}`);
    } catch (e) {
      log(tag, 'UNHANDLED', 'fail', String(e.message).split('\n')[0]);
    } finally {
      await ctx.close();
    }
  }
  await browser.close();
  const fails = results.filter((r) => r.status === 'fail');
  console.log(`\n=== SUMMARY: ${results.length} checks, ${fails.length} FAIL ===`);
}
main().catch((e) => { console.error(e); process.exit(1); });