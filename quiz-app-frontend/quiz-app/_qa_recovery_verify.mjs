import fs from 'node:fs';

const API = 'http://localhost:5034';
const ids = JSON.parse(fs.readFileSync('_recovery-ids.json', 'utf8'));

async function api(method, route, token, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${route}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, text };
}

const login = async (u, p) => (await api('POST', '/User/login', null, { username: u, password: p })).data;
const host = await login('smokeuser', 'SmokeTest123!');

const state = await api('GET', `/Rooms/${ids.roomId}/game-state`, host.token);
const room = await api('GET', `/Rooms/${ids.roomId}`, host.token);
const results = await api('GET', `/Rooms/${ids.roomId}/results`, host.token);

const payload = {
  roomId: ids.roomId,
  matchId: ids.matchId,
  gameStateStatus: state.status,
  gameStateCode: state.data?.code ?? null,
  gameStateMessage: state.data?.message ?? null,
  phase: state.data?.phase ?? null,
  match: state.data?.match ?? null,
  me: state.data?.me ?? null,
  leaderboardCount: Array.isArray(state.data?.leaderboard) ? state.data.leaderboard.length : null,
  roomStatus: room.status === 200 ? room.data?.status : room.status,
  resultsStatus: results.status,
  resultsCount: Array.isArray(results.data) ? results.data.length : null,
};
fs.writeFileSync('_recovery-verify.json', JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));
