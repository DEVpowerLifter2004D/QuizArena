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
const sleep = ms => new Promise(r => setTimeout(r, ms));
const login = async (u, p) => (await api('POST', '/User/login', null, { username: u, password: p })).data;

const host = await login('smokeuser', 'SmokeTest123!');
const guest = await login('duychotim', 'E2eTest123!');
const room = (await api('POST', '/Rooms', host.token, {
  title: 'Debug Disconnect', quizSetId: 6, questionCount: 5, timePerQuestion: 10,
  maxPlayers: 4, isPublic: true, gameMode: 'Casual',
})).data;
await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
for (const p of [host, guest]) await api('POST', `/Rooms/${room.id}/ready`, p.token, { isReady: true });
console.log('room', room.id, room.roomCode);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
async function open(player) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }, { token: player.token, user: player.user });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') console.log(`[${player.username}] CONSOLE`, m.text()); });
  page.on('pageerror', e => console.log(`[${player.username}] PAGEERROR`, e.message));
  await page.goto(`${APP}/room/${room.roomCode}`, { waitUntil: 'domcontentloaded' });
  return { ctx, page };
}
const hostC = await open(host);
const guestC = await open(guest);
await hostC.page.getByRole('button', { name: /Start match/i }).waitFor({ timeout: 20000 });
await hostC.page.getByRole('button', { name: /Start match/i }).click();
await hostC.page.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });
await guestC.page.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });
console.log('gameplay visible');

const t0 = Date.now();
console.log('closing guest context at', new Date(t0).toISOString());
await guestC.ctx.close();
console.log('guest context closed after', Date.now() - t0, 'ms');

let last = '';
for (let i = 0; i < 250; i += 1) {
  const r = await api('GET', `/Rooms/${room.id}/game-state`, host.token);
  const entry = (r.data?.leaderboard ?? []).find(e => e.userId === guest.user.id);
  const line = `${r.status} ${r.data?.phase} q=${r.data?.question?.index} guest=${entry?.connectionStatus}`;
  if (line !== last) {
    console.log(`+${String(Date.now() - t0).padStart(6)}ms`, line);
    last = line;
  }
  if (Date.now() - t0 > 25_000) break;
  await sleep(100);
}
await browser.close();
