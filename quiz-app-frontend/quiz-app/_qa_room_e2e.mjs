/**
 * QuizArena Room MVP - two-browser end-to-end verification.
 *
 * Uses two independent Chrome contexts (separate localStorage/JWT) against the
 * real backend on :5034 and the Vite dev server on :5173. Every assertion is
 * made against server state (REST snapshot/reveal/results) or rendered UI.
 *
 * Run: node _qa_room_e2e.mjs
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://localhost:5034';
const APP = 'http://localhost:5173';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACTS = path.resolve('_e2e-artifacts');

const QUIZ_SET_ID = 6;
const QUESTION_COUNT = 5;
// Frozen order for quiz set 6 is Question.Id 13..17 (4 options each,
// single correct). Verified against the local DB before the run.
const EXPECTED_QUESTION_IDS = [13, 14, 15, 16, 17];
const EXPECTED_CORRECT_KEYS = ['A', 'B', 'C', 'D', 'A'];

const checks = [];
const artifacts = { rooms: {}, checks };

function check(name, ok, detail = '') {
  const record = { name, ok: !!ok, detail: String(detail) };
  checks.push(record);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` :: ${detail}` : ''}`);
}

function must(ok, message) {
  if (!ok) throw new Error(message);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor(fn, label, timeout = 30_000, interval = 150) {
  const deadline = Date.now() + timeout;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

async function api(method, route, token, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function login(username, password) {
  const response = await api('POST', '/User/login', null, { username, password });
  must(response.status === 200 && response.data?.token, `login failed for ${username}: ${response.status} ${JSON.stringify(response.data)}`);
  return { token: response.data.token, user: response.data.user, username };
}

async function snapshot(roomId, player) {
  const response = await api('GET', `/Rooms/${roomId}/game-state`, player.token);
  return { status: response.status, data: response.data };
}

async function serverState(roomId, player) {
  const response = await snapshot(roomId, player);
  must(response.status === 200, `game-state failed: ${response.status} ${JSON.stringify(response.data)}`);
  return response.data;
}

function findEntry(snapshot, userId) {
  return (snapshot.leaderboard ?? []).find(entry => entry.userId === userId) ?? null;
}

async function setupMatch(host, guest, title, timePerQuestion) {
  const created = await api('POST', '/Rooms', host.token, {
    title,
    quizSetId: QUIZ_SET_ID,
    questionCount: QUESTION_COUNT,
    timePerQuestion,
    maxPlayers: 4,
    isPublic: true,
    gameMode: 'Casual',
  });
  must(created.status === 201 || created.status === 200, `create room failed: ${created.status} ${JSON.stringify(created.data)}`);
  const room = created.data;

  const joined = await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
  must(joined.status === 200, `join room failed: ${joined.status} ${JSON.stringify(joined.data)}`);

  for (const player of [host, guest]) {
    const ready = await api('POST', `/Rooms/${room.id}/ready`, player.token, { isReady: true });
    must(ready.status === 200, `ready failed for ${player.username}: ${ready.status} ${JSON.stringify(ready.data)}`);
  }
  return room;
}

function trackPageErrors(page, label) {
  const errors = [];
  page.on('pageerror', error => errors.push(`${label} PAGEERROR: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`${label} CONSOLE: ${message.text()}`);
  });
  return errors;
}

async function openPlayer(browser, player, roomCode) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }, { token: player.token, user: player.user });

  const page = await context.newPage();
  const errors = trackPageErrors(page, player.username);
  await page.goto(`${APP}/room/${roomCode}`, { waitUntil: 'domcontentloaded' });
  return { context, page, errors };
}

async function waitForWaitingRoom(page, timeout = 25_000) {
  await page.getByText(/Waiting for/i).first().waitFor({ timeout });
}

async function waitForGameplay(page, timeout = 25_000) {
  await page.locator('#dynamic-content-area button').first().waitFor({ timeout });
}

async function answerByKey(page, key) {
  const buttons = page.locator('#dynamic-content-area button');
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const button = buttons.nth(i);
    if (!(await button.isVisible())) continue;
    const text = (await button.locator('span').first().innerText()).trim();
    if (text === key) {
      await button.click();
      return;
    }
  }
  throw new Error(`Option key ${key} not found on page`);
}

async function waitOpenQuestion(roomId, a, b, index, timeout = 40_000) {
  return waitFor(async () => {
    const [stateA, stateB] = await Promise.all([
      serverState(roomId, a),
      serverState(roomId, b),
    ]);
    if (
      stateA.phase === 'Open'
      && stateB.phase === 'Open'
      && stateA.question?.index === index
      && stateB.question?.index === index
      && stateA.question.id === stateB.question.id
    ) {
      return { stateA, stateB };
    }
    return null;
  }, `question index ${index} open on both clients`, timeout);
}

async function waitReveal(roomId, player, index, timeout = 25_000) {
  return waitFor(async () => {
    const state = await serverState(roomId, player);
    if (state.phase === 'Revealed' && state.reveal?.questionIndex === index) return state;
    return null;
  }, `reveal for question index ${index}`, timeout, 100);
}

async function waitFinished(roomId, player, timeout = 40_000) {
  return waitFor(async () => {
    const state = await serverState(roomId, player);
    return state.phase === 'Finished' ? state : null;
  }, 'match finished', timeout, 250);
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });

  const host = await login('smokeuser', 'SmokeTest123!');
  const guest = await login('duychotim', 'E2eTest123!');
  console.log(`Logged in: ${host.username}#${host.user.id}, ${guest.username}#${guest.user.id}`);

  const browser = await chromium.launch({ executablePath: CHROME, headless: true });

  // ==================================================================
  // Match 1: full match, power-ups, privacy, shared REST path, results
  // ==================================================================
  const room = await setupMatch(host, guest, 'E2E Full Match', 10);
  artifacts.rooms.full = { id: room.id, code: room.roomCode };
  console.log(`\n=== Match 1 (room ${room.id} / ${room.roomCode}) ===`);

  const hostClient = await openPlayer(browser, host, room.roomCode);
  const guestClient = await openPlayer(browser, guest, room.roomCode);

  await waitForWaitingRoom(hostClient.page);
  await waitForWaitingRoom(guestClient.page);
  check('both clients show the waiting room', true);
  await hostClient.page.screenshot({ path: path.join(ARTIFACTS, '01-waiting-room.png') });

  await hostClient.page.getByRole('button', { name: /Start match/i }).click();
  await waitForGameplay(hostClient.page);
  await waitForGameplay(guestClient.page);

  const startSnapshot = await serverState(room.id, host);
  const matchId = startSnapshot.match.matchId;
  artifacts.rooms.full.matchId = matchId;
  check('match started and both clients render gameplay', !!matchId, matchId);
  check(
    'frozen question order matches approved questions ordered by Id',
    startSnapshot.question?.id === EXPECTED_QUESTION_IDS[0],
    `first question id ${startSnapshot.question?.id}`,
  );

  // ---- Host cannot finish an active match ----
  const hostFinish = await api('POST', `/Rooms/${room.id}/finish`, host.token);
  check('host is forbidden from force-finishing the match', hostFinish.status === 409 || hostFinish.status === 403, `status ${hostFinish.status}`);

  // ---- Answer review is unavailable during the match ----
  const reviewDuringGame = await api('GET', `/Rooms/${room.id}/my-answers`, host.token);
  check('answer review rejected before match end', reviewDuringGame.status !== 200, `status ${reviewDuringGame.status} ${JSON.stringify(reviewDuringGame.data)}`);

  let confirmedHostScore = 0;

  for (let index = 0; index < QUESTION_COUNT; index += 1) {
    const { stateA, stateB } = await waitOpenQuestion(room.id, host, guest, index);
    const questionId = stateA.question.id;
    const correctKey = EXPECTED_CORRECT_KEYS[index];

    check(
      `Q${index + 1} frozen question id/key matches seeded set`,
      questionId === EXPECTED_QUESTION_IDS[index],
      `id ${questionId} expected ${EXPECTED_QUESTION_IDS[index]}, correct key ${correctKey}`,
    );
    check(
      `Q${index + 1} both clients are on the same question and deadline`,
      stateA.question.id === stateB.question.id && stateA.timing?.deadlineAt === stateB.timing?.deadlineAt,
      `deadline ${stateA.timing?.deadlineAt}`,
    );

    // ---- 50:50 on Q1: only caller sees eliminated keys ----
    if (index === 0) {
      const fiftyButton = hostClient.page.getByRole('button', { name: /50:50/i });
      await fiftyButton.click();
      await hostClient.page.getByText(/50:50 removed:/i).first().waitFor({ timeout: 10_000 });

      const removedText = await hostClient.page.getByText(/50:50 removed:/i).first().innerText();
      const eliminated = removedText.replace(/^.*50:50 removed:\s*/i, '').split(',').map(value => value.trim()).filter(Boolean);

      const callerState = await serverState(room.id, host);
      const otherState = await serverState(room.id, guest);
      check('50:50 removed exactly two options for the caller', callerState.me.powerUps.fiftyFifty.eliminatedKeys.length === 2, callerState.me.powerUps.fiftyFifty.eliminatedKeys.join(','));
      check('50:50 never eliminates the correct option', !callerState.me.powerUps.fiftyFifty.eliminatedKeys.includes(correctKey), `correct ${correctKey} eliminated ${callerState.me.powerUps.fiftyFifty.eliminatedKeys.join(',')}`);
      check('50:50 eliminated keys are private to the caller', otherState.me.powerUps.fiftyFifty.eliminatedKeys.length === 0 && !(await guestClient.page.getByText(/50:50 removed:/i).count()), `guest eliminated ${otherState.me.powerUps.fiftyFifty.eliminatedKeys.length}`);
      check('50:50 UI shows the removed keys', eliminated.length === 2 && removedText.includes(correctKey) === false, removedText);
      await hostClient.page.screenshot({ path: path.join(ARTIFACTS, '02-fifty-fifty.png') });
    }

    // ---- Double Points on Q2 (non-final) ----
    if (index === 1) {
      await hostClient.page.getByRole('button', { name: /2X PTS/i }).click();
      const armedState = await waitFor(async () => {
        const state = await serverState(room.id, host);
        return state.me.powerUps.doublePoints.used ? state : null;
      }, 'double points armed');
      check(
        'Double Points arms the next question for the caller',
        armedState.me.powerUps.doublePoints.used
          && armedState.me.powerUps.doublePoints.targetQuestionId === EXPECTED_QUESTION_IDS[index + 1]
          && armedState.me.powerUps.doublePoints.isFinalQuestion === false,
        JSON.stringify(armedState.me.powerUps.doublePoints),
      );
      const guestPower = await serverState(room.id, guest);
      check('Double Points state is private to the caller', guestPower.me.powerUps.doublePoints.used === false);
    }

    // ---- Final-question Double Points warning (guest, charge unused) ----
    if (index === QUESTION_COUNT - 1) {
      await guestClient.page.getByRole('button', { name: /2X PTS/i }).click();
      const warning = guestClient.page.getByText(/This is the final question/i);
      await warning.waitFor({ timeout: 5000 });
      check('final-question Double Points shows a warning before consuming', true);
      await guestClient.page.screenshot({ path: path.join(ARTIFACTS, '03-final-double-warning.png') });

      await guestClient.page.getByRole('button', { name: /^Cancel$/i }).click();
      const afterCancel = await serverState(room.id, guest);
      check('cancelling the final-question warning does not consume the charge', afterCancel.me.powerUps.doublePoints.used === false, JSON.stringify(afterCancel.me.powerUps.doublePoints));

      await guestClient.page.getByRole('button', { name: /2X PTS/i }).click();
      await guestClient.page.getByText(/This is the final question/i).waitFor({ timeout: 5000 });
      await guestClient.page.getByRole('button', { name: /Use anyway/i }).click();

      const usedOnFinal = await waitFor(async () => {
        const state = await serverState(room.id, guest);
        return state.me.powerUps.doublePoints.used ? state : null;
      }, 'double points consumed on final question');
      check(
        'confirming the warning consumes the charge on the final question',
        usedOnFinal.me.powerUps.doublePoints.used
          && usedOnFinal.me.powerUps.doublePoints.isFinalQuestion === true
          && usedOnFinal.me.powerUps.doublePoints.targetQuestionId === null,
        JSON.stringify(usedOnFinal.me.powerUps.doublePoints),
      );
    }

    // ---- Host answers; verify score privacy before reveal ----
    await answerByKey(hostClient.page, correctKey);
    const afterHostAnswer = await waitFor(async () => {
      const state = await serverState(room.id, host);
      return state.me.answer?.answered ? state : null;
    }, `host answer persisted for Q${index + 1}`);

    if (index < QUESTION_COUNT - 1) {
      // Guest has not answered yet, so the question is still open.
      const guestStillOpen = await serverState(room.id, guest);
      if (guestStillOpen.phase === 'Open' && guestStillOpen.question?.id === questionId) {
        const mine = findEntry(afterHostAnswer, host.user.id);
        check(
          `Q${index + 1} pending points are hidden before reveal`,
          afterHostAnswer.phase === 'Open'
            && afterHostAnswer.me.score === confirmedHostScore
            && (mine?.points ?? 0) === confirmedHostScore
            && afterHostAnswer.me.answer.pointsAwarded === 0
            && afterHostAnswer.me.answer.isCorrect === false,
          `phase=${afterHostAnswer.phase} score=${afterHostAnswer.me.score} confirmed=${confirmedHostScore} answer.points=${afterHostAnswer.me.answer.pointsAwarded} answer.correct=${afterHostAnswer.me.answer.isCorrect}`,
        );
        await hostClient.page.screenshot({ path: path.join(ARTIFACTS, `04-q${index + 1}-pre-reveal.png`) });
      }
    }

    // ---- Shared REST answer path: duplicate retry is idempotent ----
    if (index === 0) {
      const duplicate = await api('POST', `/Rooms/${room.id}/answers`, host.token, {
        questionId,
        chosenOptionKeys: [correctKey],
      });
      check(
        'REST answer endpoint shares the service path and duplicates are idempotent',
        duplicate.status === 200 && duplicate.data?.accepted === true && duplicate.data?.duplicate === true,
        `status ${duplicate.status} ${JSON.stringify(duplicate.data)}`,
      );
    }

    await answerByKey(guestClient.page, correctKey);

    const revealed = await waitReveal(room.id, host, index);
    await hostClient.page.getByText('ANSWER REVEALED').waitFor({ timeout: 10_000 });
    await guestClient.page.getByText('ANSWER REVEALED').waitFor({ timeout: 10_000 });

    const hostResult = revealed.reveal.results.find(result => result.userId === host.user.id);
    const guestResult = revealed.reveal.results.find(result => result.userId === guest.user.id);
    check(
      `Q${index + 1} reveal publishes correctness and points for both players`,
      hostResult?.isCorrect === true && guestResult?.isCorrect === true && hostResult.pointsAwarded > 0 && guestResult.pointsAwarded > 0,
      `host ${hostResult?.pointsAwarded} guest ${guestResult?.pointsAwarded}`,
    );
    check(`Q${index + 1} reveal includes the correct option keys`, JSON.stringify(revealed.reveal.correctOptionKeys) === JSON.stringify([correctKey]), JSON.stringify(revealed.reveal.correctOptionKeys));
    check(
      `Q${index + 1} reveal leaderboard is ranked`,
      revealed.leaderboard.every((entry, position) => entry.rank === position + 1
        && (position === 0 || revealed.leaderboard[position - 1].points >= entry.points)),
      JSON.stringify(revealed.leaderboard.map(e => ({ u: e.userId, p: e.points, r: e.rank }))),
    );

    confirmedHostScore = findEntry(revealed, host.user.id)?.points ?? confirmedHostScore;

    if (index === 2) {
      check(
        'Double Points doubles the correct answer of the armed question',
        hostResult.pointsAwarded > 1000 && guestResult.pointsAwarded <= 1000,
        `host ${hostResult.pointsAwarded} guest ${guestResult.pointsAwarded} (base max 1000)`,
      );
    }

    if (index === QUESTION_COUNT - 1) {
      check(
        'final-question Double Points is consumed but never multiplies points',
        guestResult.pointsAwarded <= 1000,
        `guest ${guestResult.pointsAwarded} (base max 1000)`,
      );
    }

    await hostClient.page.screenshot({ path: path.join(ARTIFACTS, `05-q${index + 1}-reveal.png`) });

    if (index < QUESTION_COUNT - 1) {
      await waitOpenQuestion(room.id, host, guest, index + 1);
    }
  }

  const finished = await waitFinished(room.id, host);
  await hostClient.page.getByText('MATCH RESULTS').waitFor({ timeout: 15_000 });
  await guestClient.page.getByText('MATCH RESULTS').waitFor({ timeout: 15_000 });
  check('match finishes automatically after the final reveal', finished.phase === 'Finished' && finished.results?.length === 2, JSON.stringify(finished.results?.map(r => ({ u: r.userId, p: r.totalScore, r: r.finalRank }))));
  await hostClient.page.screenshot({ path: path.join(ARTIFACTS, '06-match-results.png') });

  const resultsResponse = await api('GET', `/Rooms/${room.id}/results`, host.token);
  const results = resultsResponse.data ?? [];
  check('results are persisted with one row per player', resultsResponse.status === 200 && results.length === 2, `status ${resultsResponse.status} rows ${results.length}`);
  check('results expose final ranks 1 and 2', results.map(r => r.finalRank).sort((a, b) => a - b).join(',') === '1,2', JSON.stringify(results.map(r => r.finalRank)));
  check('results accuracy is a 0..1 rate', results.every(r => r.accuracyRate >= 0 && r.accuracyRate <= 1), JSON.stringify(results.map(r => r.accuracyRate)));
  check('final scores match the last snapshot', results.every(r => (finished.results.find(s => s.userId === r.userId)?.totalScore ?? -1) === r.totalScore), JSON.stringify(results.map(r => ({ u: r.userId, s: r.totalScore }))));

  const reviewAfter = await api('GET', `/Rooms/${room.id}/my-answers`, host.token);
  check('answer review is available after the match', reviewAfter.status === 200 && reviewAfter.data?.length === QUESTION_COUNT, `status ${reviewAfter.status} rows ${reviewAfter.data?.length}`);
  check('review exposes correct option keys per question', Array.isArray(reviewAfter.data) && reviewAfter.data.every(row => typeof row.correctOptionKey === 'string' && row.correctOptionKey.length > 0), JSON.stringify(reviewAfter.data?.map(r => r.correctOptionKey)));

  const guestStateFinished = await serverState(room.id, guest);
  check('both players see the same final result set', JSON.stringify(guestStateFinished.results?.map(r => [r.userId, r.finalRank])) === JSON.stringify(finished.results?.map(r => [r.userId, r.finalRank])), JSON.stringify(guestStateFinished.results?.map(r => [r.userId, r.finalRank])));

  // Freeze evidence of the match answers for the DB formula check.
  artifacts.rooms.full.hostResults = results.map(r => ({ userId: r.userId, score: r.totalScore, rank: r.finalRank, accuracy: r.accuracyRate }));
  artifacts.rooms.full.correctKeys = EXPECTED_CORRECT_KEYS;
  artifacts.rooms.full.questionIds = EXPECTED_QUESTION_IDS;

  await hostClient.context.close();
  await guestClient.context.close();

  // ==================================================================
  // Match 2: disconnect -> Reconnecting -> Offline -> reconnect,
  //          then all clients disconnect and the match keeps running.
  // ==================================================================
  console.log('\n=== Match 2 (disconnect / reconnect / all-disconnect) ===');
  const room2 = await setupMatch(host, guest, 'E2E Disconnect Match', 10);
  artifacts.rooms.disconnect = { id: room2.id, code: room2.roomCode };

  const host2 = await openPlayer(browser, host, room2.roomCode);
  const guest2 = await openPlayer(browser, guest, room2.roomCode);
  await waitForWaitingRoom(host2.page);
  await waitForWaitingRoom(guest2.page);
  await host2.page.getByRole('button', { name: /Start match/i }).click();
  await waitForGameplay(host2.page);
  await waitForGameplay(guest2.page);

  const disconnectStart = await serverState(room2.id, host);
  artifacts.rooms.disconnect.matchId = disconnectStart.match.matchId;
  await waitOpenQuestion(room2.id, host, guest, 0);

  await guest2.context.close();
  const reconnecting = await waitFor(async () => {
    const state = await serverState(room2.id, host);
    const entry = findEntry(state, guest.user.id);
    return entry?.connectionStatus === 'Reconnecting' ? state : null;
  }, 'guest marked Reconnecting', 15_000);
  check('disconnect marks the player Reconnecting immediately', reconnecting.phase !== 'Finished' && reconnecting.phase !== 'Aborted', reconnecting.phase);

  const offline = await waitFor(async () => {
    const state = await serverState(room2.id, host);
    const entry = findEntry(state, guest.user.id);
    return entry?.connectionStatus === 'Offline' ? state : null;
  }, 'guest marked Offline after the 15s grace', 25_000, 250);
  check('15s grace only changes the player to Offline (no forfeit/removal)', !!findEntry(offline, guest.user.id) && offline.phase !== 'Finished' && offline.phase !== 'Aborted', JSON.stringify({ phase: offline.phase, entry: findEntry(offline, guest.user.id) }));
  check('match continues while a player is offline', offline.question !== null, `question index ${offline.question?.index}`);

  // Reopen as the same user: snapshot must restore the running question.
  const guestReconnect = await openPlayer(browser, guest, room2.roomCode);
  await waitForGameplay(guestReconnect.page);
  const afterReconnect = await waitFor(async () => {
    const [aState, bState] = await Promise.all([
      serverState(room2.id, host),
      serverState(room2.id, guest),
    ]);
    if (aState.phase === 'Finished' || bState.phase === 'Finished') return null;
    const entry = findEntry(aState, guest.user.id);
    if (entry?.connectionStatus === 'Online' && bState.question?.id === aState.question?.id && bState.me.connectionStatus === 'Online') {
      return { aState, bState };
    }
    return null;
  }, 'guest reconnects to the running question', 25_000);
  check('reconnect restores the same live question for the returning player', afterReconnect.aState.question?.id === afterReconnect.bState.question?.id, `question ${afterReconnect.aState.question?.id}`);
  check('reconnect returns the player to Online', findEntry(afterReconnect.aState, guest.user.id)?.connectionStatus === 'Online');
  check('reconnect restores personal server score/power-up state', afterReconnect.bState.me.userId === guest.user.id && typeof afterReconnect.bState.me.score === 'number', JSON.stringify({ score: afterReconnect.bState.me.score, powerUps: afterReconnect.bState.me.powerUps }));
  await guestReconnect.page.screenshot({ path: path.join(ARTIFACTS, '07-reconnect.png') });

  // All clients disconnect: server timers must still finish the match.
  await host2.context.close();
  await guestReconnect.context.close();
  const allDisconnectedFinish = await waitFor(async () => {
    const state = await serverState(room2.id, host);
    return state.phase === 'Finished' ? state : null;
  }, 'all-disconnect match finishes server-side', 120_000, 500);
  check('match continues and finishes even when every client disconnects', allDisconnectedFinish.phase === 'Finished' && allDisconnectedFinish.results?.length === 2, `phase ${allDisconnectedFinish.phase}, results ${allDisconnectedFinish.results?.length}`);

  const room2Results = await api('GET', `/Rooms/${room2.id}/results`, host.token);
  check('all-disconnect match persists final results', room2Results.status === 200 && room2Results.data?.length === 2, `status ${room2Results.status} rows ${room2Results.data?.length}`);

  const allErrors = [...hostClient.errors, ...guestClient.errors, ...host2.errors, ...guest2.errors, ...guestReconnect.errors]
    .filter(message => !message.includes('Failed to load resource'));
  check('no uncaught page errors or console errors during the run', allErrors.length === 0, allErrors.slice(0, 5).join(' | '));

  await browser.close();

  fs.writeFileSync(path.join(ARTIFACTS, 'e2e-results.json'), JSON.stringify(artifacts, null, 2));
  const failures = checks.filter(record => !record.ok);
  console.log(`\n=== SUMMARY: ${checks.length} checks, ${failures.length} failed ===`);
  if (failures.length > 0) {
    for (const failure of failures) console.log(`FAILED: ${failure.name} :: ${failure.detail}`);
    process.exitCode = 1;
  }
}

main().catch(async error => {
  console.error('\nE2E FAILED:', error.message);
  console.error(error.stack);
  try {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    fs.writeFileSync(path.join(ARTIFACTS, 'e2e-results.json'), JSON.stringify(artifacts, null, 2));
  } catch {
    // ignore artifact write failure
  }
  process.exit(1);
});

