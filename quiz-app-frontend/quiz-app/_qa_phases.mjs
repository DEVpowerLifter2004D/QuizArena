/**
 * Temporary QA: verifies the 3-phase post-answer experience
 * (live waiting screen -> podium -> final results) plus lobby host-transfer UI.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';

const API = 'http://localhost:5034';
const APP = 'http://localhost:5173';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.resolve('_e2e-artifacts');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` :: ${detail}` : ''}`);
}

async function api(method, route, token, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${route}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function login(username, password) {
  const res = await api('POST', '/User/login', null, { username, password });
  if (res.status !== 200 || !res.data?.token) throw new Error(`login failed ${username}: ${res.status}`);
  return { token: res.data.token, user: res.data.user, username };
}

async function openPlayer(browser, player, roomCode, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }, { token: player.token, user: player.user });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(`PAGEERROR: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`CONSOLE: ${m.text()}`); });
  page.on('response', r => { if (r.status() === 404) errors.push(`404: ${r.url()}`); });
  await page.goto(`${APP}/room/${roomCode}`, { waitUntil: 'domcontentloaded' });
  return { context, page, errors };
}

const host = await login('smokeuser', 'SmokeTest123!');
const guest = await login('duychotim', 'E2eTest123!');

const created = await api('POST', '/Rooms', host.token, {
  title: 'Phase Flow Check', quizSetId: 6, questionCount: 5, timePerQuestion: 20,
  maxPlayers: 4, isPublic: true, gameMode: 'Casual',
});
if (created.status >= 300) throw new Error(`create room: ${created.status} ${JSON.stringify(created.data)}`);
const room = created.data;
await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
for (const player of [host, guest]) {
  await api('POST', `/Rooms/${room.id}/ready`, player.token, { isReady: true });
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  const hostClient = await openPlayer(browser, host, room.roomCode, { width: 1440, height: 900 });
  const guestClient = await openPlayer(browser, guest, room.roomCode, { width: 1440, height: 900 });
  const { page: hostPage } = hostClient;
  const { page: guestPage } = guestClient;

  await hostPage.getByText(/Waiting for/i).first().waitFor({ timeout: 20000 });
  await guestPage.getByText(/Waiting for/i).first().waitFor({ timeout: 20000 });

  // --- lobby host-transfer UI (host view) ---
  const lobbyText = await hostPage.evaluate(() => document.body.innerText);
  check('lobby host sees transfer-host control', /host|👑/i.test(lobbyText), lobbyText.slice(0, 60).replace(/\n/g, ' '));

  await api('POST', `/Rooms/${room.id}/start`, host.token);

  // --- Q1: host answers first, guest stalls -> live waiting screen ---
  await hostPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });
  await guestPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });
  await hostPage.locator('#dynamic-content-area button').first().click();

  await hostPage.getByText('Waiting for others…').first().waitFor({ timeout: 10000 });
  const waitText = await hostPage.evaluate(() => document.body.innerText);
  check('waiting screen shows x/y answered counter', /1\/2 answered/.test(waitText), waitText.match(/.\/. answered/)?.[0] ?? 'missing');
  check('waiting screen shows live ranking board', /Live ranking board/i.test(waitText));
  check('waiting screen shows chat + emotes', /Chat while waiting/i.test(waitText) && /GG/.test(waitText));
  check('waiting screen marks self answered', /✅ Answered/.test(waitText));
  check('waiting screen shows rival as answering', /⚡ Answering…/.test(waitText));
  await hostPage.screenshot({ path: path.join(OUT, 'ui-05-waiting-desktop.png') });

  // guest answers -> reveal returns the host to the question view
  await guestPage.locator('#dynamic-content-area button').first().click();
  await hostPage.getByText('Waiting for others…').first().waitFor({ state: 'detached', timeout: 15000 });
  check('reveal removes waiting screen', true);

  // --- remaining questions: both answer quickly ---
  for (let round = 2; round <= 5; round += 1) {
    await hostPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 25000 });
    await sleep(400);
    await hostPage.locator('#dynamic-content-area button').first().click();
    await guestPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 25000 });
    await guestPage.locator('#dynamic-content-area button').first().click();
  }

  // --- podium ---
  await hostPage.getByText('Victory Podium').first().waitFor({ timeout: 30000 });
  const podiumText = await hostPage.evaluate(() => document.body.innerText);
  check('podium reveals top 3 with champion crown', /👑/.test(podiumText) && /Champion/i.test(podiumText));
  await sleep(2200);
  await hostPage.screenshot({ path: path.join(OUT, 'ui-06-podium-desktop.png') });

  // --- final results after podium ---
  await hostPage.getByText('Match Results').first().waitFor({ timeout: 20000 });
  const resultsText = await hostPage.evaluate(() => document.body.innerText);
  check('results shows stats summary', /My stats summary/i.test(resultsText));
  check('results shows avg time / streak / correct', /Avg Time\/Q/i.test(resultsText) && /Max Streak/i.test(resultsText) && /Correct/i.test(resultsText));
  check('results shows lobby chat + GG emote buttons', /Lobby chat/i.test(resultsText) && /GG/.test(resultsText));
  check('results shows all three actions', /CHƠI LẠI/.test(resultsText) && /XEM ĐÁP ÁN/.test(resultsText) && /BACK TO ARENA/.test(resultsText));
  await hostPage.screenshot({ path: path.join(OUT, 'ui-07-results-phases-desktop.png') });

  const allErrors = [...hostClient.errors, ...guestClient.errors]
    // Headless Chrome logs favicon.ico as a generic console 404 without a URL.
    .filter(e => !/Failed to load resource/.test(e) || /404:/.test(e));
  check('no page/console errors during phase flow', allErrors.length === 0, [...new Set(allErrors)].slice(0, 8).join(' | '));
} finally {
  await browser.close();
}

const failed = checks.filter(c => !c.ok).length;
console.log(`\n=== PHASE SUMMARY: ${checks.length} checks, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
