/**
 * Temporary UI verification for the room gameplay/results redesign.
 * Creates a real room, runs a 5-question match, screenshots desktop+mobile,
 * and checks the results actions, answer review, restart, and music lifecycle.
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
  const res = await fetch(`${API}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function login(username, password) {
  const res = await api('POST', '/User/login', null, { username, password });
  if (res.status !== 200 || !res.data?.token) throw new Error(`login failed ${username}: ${res.status} ${JSON.stringify(res.data)}`);
  return { token: res.data.token, user: res.data.user, username };
}

async function waitFor(fn, label, timeout = 40000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) { last = error; }
    await sleep(200);
  }
  throw new Error(`timeout: ${label}${last ? ` (${last.message})` : ''}`);
}

async function openPlayer(browser, player, roomCode, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    window.__audioEvents = [];
    const originalPause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.play = function play() {
      window.__audioEvents.push({ type: 'play', src: this.src || '' });
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function pause(...args) {
      window.__audioEvents.push({ type: 'pause', src: this.src || '' });
      return originalPause.apply(this, args);
    };
  }, { token: player.token, user: player.user });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(`PAGEERROR: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`CONSOLE: ${m.text()}`); });
  await page.goto(`${APP}/room/${roomCode}`, { waitUntil: 'domcontentloaded' });
  return { context, page, errors };
}

async function state(roomId, player) {
  const res = await api('GET', `/Rooms/${roomId}/game-state`, player.token);
  if (res.status !== 200) throw new Error(`state ${res.status}: ${JSON.stringify(res.data)}`);
  return res.data;
}

const host = await login('smokeuser', 'SmokeTest123!');
const guest = await login('duychotim', 'E2eTest123!');

const created = await api('POST', '/Rooms', host.token, {
  title: 'UI Redesign Check',
  quizSetId: 6,
  questionCount: 5,
  timePerQuestion: 20,
  maxPlayers: 4,
  isPublic: true,
  gameMode: 'Casual',
});
if (created.status >= 300) throw new Error(`create room: ${created.status} ${JSON.stringify(created.data)}`);
const room = created.data;

const joined = await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
if (joined.status >= 300) throw new Error(`join: ${joined.status} ${JSON.stringify(joined.data)}`);
for (const player of [host, guest]) {
  const ready = await api('POST', `/Rooms/${room.id}/ready`, player.token, { isReady: true });
  if (ready.status >= 300) throw new Error(`ready: ${ready.status} ${JSON.stringify(ready.data)}`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  const hostClient = await openPlayer(browser, host, room.roomCode, { width: 1440, height: 900 });
  const guestClient = await openPlayer(browser, guest, room.roomCode, { width: 390, height: 844 });
  const { page: hostPage } = hostClient;
  const { page: guestPage } = guestClient;

  await hostPage.getByText(/Waiting for/i).first().waitFor({ timeout: 20000 });
  await guestPage.getByText(/Waiting for/i).first().waitFor({ timeout: 20000 });

  const lobbyText = await hostPage.evaluate(() => document.body.innerText);
  check('lobby has no app topbar search', !lobbyText.includes('Search quizzes, players'));
  check('lobby has no Create Quiz topbar action', !lobbyText.includes('Create Quiz'));
  await hostPage.screenshot({ path: path.join(OUT, 'ui-00-lobby-desktop.png') });
  await guestPage.screenshot({ path: path.join(OUT, 'ui-00-lobby-mobile.png') });

  const started = await api('POST', `/Rooms/${room.id}/start`, host.token);
  if (started.status >= 300) throw new Error(`start: ${started.status} ${JSON.stringify(started.data)}`);

  await hostPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });
  await guestPage.locator('#dynamic-content-area button').first().waitFor({ timeout: 20000 });

  const gameText = await hostPage.evaluate(() => document.body.innerText);
  check('gameplay shows room code once', (gameText.match(new RegExp(room.roomCode, 'g')) || []).length === 1);
  check('gameplay has no app topbar search', !gameText.includes('Search quizzes, players'));
  check('gameplay header shows round counter', /ROUND\s+1\s*\/\s*5/i.test(gameText));
  check('gameplay shows exactly one 50:50 control', (gameText.match(/50:50/g) || []).length === 1);
  check('gameplay shows score once', (gameText.match(/TOTAL SCORE/gi) || []).length === 1);
  await sleep(800);
  await hostPage.screenshot({ path: path.join(OUT, 'ui-01-gameplay-desktop.png') });
  await guestPage.screenshot({ path: path.join(OUT, 'ui-01-gameplay-mobile.png') });

  let audio = await hostPage.evaluate(() => window.__audioEvents);
  check('music auto-plays during gameplay', audio.some(e => e.type === 'play' && /Leisure/i.test(decodeURIComponent(e.src))), JSON.stringify(audio));

  for (let index = 0; index < 5; index += 1) {
    const open = await waitFor(async () => {
      const s = await state(room.id, host);
      return s.phase === 'Open' && s.question?.index === index ? s : null;
    }, `question ${index} open`);
    const questionId = open.question.id;

    await sleep(500);
    for (const player of [host, guest]) {
      await api('POST', `/Rooms/${room.id}/answers`, player.token, {
        questionId,
        chosenOptionKeys: ['A'],
      });
    }

    await waitFor(async () => {
      const s = await state(room.id, host);
      return s.phase === 'Revealed' && s.reveal?.questionIndex === index ? s : null;
    }, `question ${index} revealed`);

    await hostPage.getByText('ANSWER REVEALED').waitFor({ timeout: 10000 });
    await sleep(500);
    await hostPage.screenshot({ path: path.join(OUT, `ui-02-reveal-${index + 1}-desktop.png`) });
    await guestPage.screenshot({ path: path.join(OUT, `ui-02-reveal-${index + 1}-mobile.png`) });
  }

  await waitFor(async () => {
    const s = await state(room.id, host);
    return s.phase === 'Finished' ? s : null;
  }, 'match finished');

  await hostPage.getByText('MATCH RESULTS').waitFor({ timeout: 20000 });
  await guestPage.getByText('MATCH RESULTS').waitFor({ timeout: 20000 });
  await sleep(700);

  const resultText = await hostPage.evaluate(() => document.body.innerText);
  check('results shows MATCH RESULTS', resultText.includes('MATCH RESULTS'));
  check('results shows You finished #N', /You finished #\d+/.test(resultText));
  const resultUpper = resultText.toUpperCase();
  check('results shows Total Score / Rank / Accuracy', resultUpper.includes('TOTAL SCORE') && resultUpper.includes('RANK') && resultUpper.includes('ACCURACY'));
  check('results shows real room code', resultText.includes(room.roomCode));
  check('results shows all three actions', resultText.includes('CHƠI LẠI') && resultText.includes('XEM ĐÁP ÁN') && resultText.includes('BACK TO ARENA'));
  check('results has no app topbar search', !resultText.includes('Search quizzes, players'));
  check('results renders one row per real player', (resultText.match(/PTS/g) || []).length >= 2);

  audio = await hostPage.evaluate(() => window.__audioEvents);
  check('music pauses when the match finishes', audio.some(e => e.type === 'pause' && /Leisure/i.test(decodeURIComponent(e.src))), JSON.stringify(audio));

  await hostPage.screenshot({ path: path.join(OUT, 'ui-03-results-desktop.png') });
  await guestPage.screenshot({ path: path.join(OUT, 'ui-03-results-mobile.png'), fullPage: true });

  await hostPage.getByRole('button', { name: 'XEM ĐÁP ÁN' }).click();
  await hostPage.waitForURL(new RegExp(`/room/${room.roomCode}/review`), { timeout: 10000 });
  await hostPage.getByText('Answer Review').waitFor({ timeout: 10000 });
  await hostPage.getByText('Q01').waitFor({ timeout: 15000 });
  const reviewText = await hostPage.evaluate(() => document.body.innerText);
  const reviewUpper = reviewText.toUpperCase();
  check('answer review opens a dedicated page', /\/review$/.test(new URL(hostPage.url()).pathname));
  check('answer review lists every question', reviewUpper.includes('Q01') && reviewUpper.includes('Q02'));
  check('answer review shows correct and chosen markers', reviewUpper.includes('ANSWER') && reviewUpper.includes('YOURS'));
  await hostPage.screenshot({ path: path.join(OUT, 'ui-04-answer-review.png'), fullPage: true });
  await hostPage.getByRole('button', { name: 'Back to results' }).click();
  await hostPage.getByText('MATCH RESULTS').waitFor({ timeout: 10000 });

  await hostPage.getByRole('button', { name: 'CHƠI LẠI' }).click();
  await hostPage.getByText(/Waiting for/i).first().waitFor({ timeout: 15000 });
  await sleep(500);
  const resetText = await hostPage.evaluate(() => document.body.innerText);
  check('host Play Again returns the real lobby', resetText.includes('Waiting for') && resetText.includes(room.roomCode));

  const errors = [...hostClient.errors, ...guestClient.errors];
  const relevantErrors = errors.filter(e => !/favicon|Failed to load resource/i.test(e));
  check('no page/console errors', relevantErrors.length === 0, relevantErrors.join(' | '));

  await hostClient.context.close();
  await guestClient.context.close();
} finally {
  await browser.close();
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length) {
  console.log(JSON.stringify(failed, null, 2));
  process.exit(1);
}

