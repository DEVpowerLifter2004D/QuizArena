import { chromium } from 'playwright-core';

const API = 'http://localhost:5034';
const APP = 'http://127.0.0.1:5173';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function api(method, route, token, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${route}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

const login = async (u, p) => (await api('POST', '/User/login', null, { username: u, password: p })).data;
const host = await login('smokeuser', 'SmokeTest123!');
const guest = await login('duychotim', 'E2eTest123!');
const room = (await api('POST', '/Rooms', host.token, {
  title: 'Debug Start', quizSetId: 5, questionCount: 5, timePerQuestion: 30,
  maxPlayers: 4, isPublic: true, gameMode: 'Casual',
})).data;
await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
await api('POST', `/Rooms/${room.id}/ready`, host.token, { isReady: true });
await api('POST', `/Rooms/${room.id}/ready`, guest.token, { isReady: true });
console.log('room', room.id, room.roomCode);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}, { token: host.token, user: host.user });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
page.on('response', async r => {
  if (r.url().includes('/Rooms/')) console.log('RESP', r.status(), r.url());
});
await page.goto(`${APP}/room/${room.roomCode}`, { waitUntil: 'domcontentloaded' });
await page.getByText(/Waiting for/i).first().waitFor({ timeout: 20000 });
console.log('waiting text ok');
const start = page.getByRole('button', { name: /Start match/i });
console.log('start button count', await start.count(), 'disabled', await start.isDisabled());
await start.click();
await page.waitForTimeout(6000);
console.log('URL', page.url());
console.log('BODY>>>', (await page.locator('body').innerText()).slice(0, 2500));
console.log('options', await page.locator('#dynamic-content-area button').count());
const state = await api('GET', `/Rooms/${room.id}/game-state`, host.token);
console.log('state', state.status, state.data?.phase, state.data?.question?.id);
await page.screenshot({ path: '_debug-start.png' });
await browser.close();
