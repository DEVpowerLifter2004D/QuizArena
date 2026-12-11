import fs from 'node:fs';

const API = 'http://localhost:5034';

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
  title: 'E2E Restart Recovery',
  quizSetId: 6,
  questionCount: 5,
  timePerQuestion: 30,
  maxPlayers: 4,
  isPublic: true,
  gameMode: 'Casual',
})).data;

await api('POST', `/Rooms/${room.roomCode}/join`, guest.token);
for (const player of [host, guest]) {
  await api('POST', `/Rooms/${room.id}/ready`, player.token, { isReady: true });
}
const started = await api('POST', `/Rooms/${room.id}/start`, host.token);
if (started.status !== 200) throw new Error(`start failed ${started.status} ${JSON.stringify(started.data)}`);

const state = await api('GET', `/Rooms/${room.id}/game-state`, host.token);
const ids = {
  roomId: room.id,
  roomCode: room.roomCode,
  matchId: state.data?.match?.matchId,
  phase: state.data?.phase,
  questionId: state.data?.question?.id,
  hostToken: host.token,
  guestToken: guest.token,
};
fs.writeFileSync('_recovery-ids.json', JSON.stringify(ids, null, 2));
console.log(JSON.stringify(ids, null, 2));
