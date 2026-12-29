// node --test tests/loading.test.mjs — all network traffic is simulated.
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const compiled = await build({
  entryPoints: ['src/lib/db.ts'], bundle: true, write: false, platform: 'node', format: 'cjs',
  define: { 'import.meta.env': '{}' },
});
const mod = { exports: {} };
const { createRequire } = await import('node:module');
const calls = [];
let legacy = false;
let archived = false;
let fail = false;
const tournaments = [
  { id: 'a', short_link: 'cup', organizer_id: 'owner', status: 'open' },
  { id: 'b', organizer_id: 'other', status: 'closed' },
];
globalThis.fetch = async (url, options) => {
  const { pathname, searchParams } = new URL(url);
  const name = pathname.split('/rest/v1/')[1];
  const q = Object.fromEntries(searchParams);
  calls.push({ name, q, ...(options.method === 'PATCH' ? { patch: JSON.parse(options.body) } : {}) });
  const response = (data, status = 200) => Response.json(data, { status });
  if (name === 'tournaments') return response(tournaments);
  if (name === 'tournament_archive') return response(archived ? [{ tournament_id: 'b', archived_at: '2026-12-29' }, { tournament_id: 'a', archived_at: null }] : []);
  if (name === 'rpc/tournament_summaries') {
    if (legacy) return response({ code: 'PGRST202' }, 404);
    return response({ a: { teams: 9, total: 3, live: 1, pending: 2 }, b: { teams: 4, total: 1, live: 0, pending: 0, archived_at: archived ? '2026-12-29' : null } });
  }
  if (name === 'matches') {
    if (q.status === 'eq.live') return response([{ tournament_id: 'a' }, { tournament_id: 'a' }]);
    if (fail) return response({ message: 'failed' }, 400);
    if (q.select !== '*') return response([
      { tournament_id: 'a', status: 'finished', reg_a: 'r', reg_b: null },
      { tournament_id: 'a', status: 'live', reg_a: 'r', reg_b: 's' },
    ]);
    const start = Number(q.offset || 0);
    return response(Array.from({ length: Math.min(500, 1003 - start) }, (_, i) =>
      ({ id: String(start + i), tournament_id: 'a', status: 'scheduled' })));
  }
  if (name === 'rpc/athlete_display_photos') return response({ 'a0:1': 'avatars/demo.jpg' });
  if (name === 'rpc/public_entries') {
    const { p_tournament } = JSON.parse(options.body);
    return response(['confirmed', 'rejected', 'cancelled', 'pending'].map((status, i) =>
      ({ status, id: p_tournament + i, p1_name: 'test' })));
  }
  if (name === 'tournament_staff' && q.user_id === 'eq.staff') return response([{ tournament_id: 'b' }]);
  if (['categories', 'courts', 'brackets', 'tournament_rules', 'registrations', 'tournament_staff', 'notifications', 'referees'].includes(name)) return response([]);
  throw Error('Unexpected request: ' + name);
};
new Function('module', 'exports', 'require', compiled.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
const { loadAll, loadLive, liveTournamentIds } = mod.exports;
const bracket = await build({
  entryPoints: ['src/utils/bracket.ts'], bundle: true, write: false, platform: 'node', format: 'cjs',
});
const utils = { exports: {} };
new Function('module', 'exports', 'require', bracket.outputFiles[0].text)(utils, utils.exports, createRequire(import.meta.url));
const { tourStage } = utils.exports;

test('catalog uses a single summary RPC and no full match, court or roster queries', async () => {
  calls.length = 0;
  const { data, scope } = await loadAll(null, 'catalog');
  assert.equal(scope, 'catalog');
  assert.equal(data.tournaments[0].summary.teams, 9);
  assert.deepEqual(calls.map((c) => c.name).sort(), ['categories', 'rpc/tournament_summaries', 'tournament_rules', 'tournaments']);
});

test('archived entries keep counts but defer details until opening results', async () => {
  archived = true;
  try {
    calls.length = 0;
    const { data } = await loadAll(null, 'catalog');
    assert.equal(data.tournaments[1].archived_at, '2026-12-29');
    assert.equal(data.tournaments[1].summary.teams, 4);
    for (const c of calls.filter((c) => ['categories', 'tournament_rules'].includes(c.name))) {
      assert.equal(c.q.tournament_id, 'in.(a)');
    }
    calls.length = 0;
    const detail = await loadAll(null, { id: 'b' });
    assert.equal(detail.scope, 'b');
    assert.ok(calls.some((c) => c.name === 'matches' && c.q.tournament_id === 'eq.b'));
    const admin = await loadAll({ id: 'admin', role: 'super_admin' }, 'catalog');
    assert.equal(admin.data.tournaments[0].archive_hold, true);
    assert.equal(admin.data.tournaments[1].archived_at, '2026-12-29');
    assert.equal(admin.data.matches.length, 1003);
  } finally { archived = false; }
});

test('short link loads only selected tournament and pages beyond 1000 matches', async () => {
  calls.length = 0;
  const { data, scope } = await loadAll(null, { slug: 'cup', id: '' });
  assert.equal(scope, 'a');
  assert.equal(data.registrations.find((r) => r.id === 'a0').p1_display_photo, 'avatars/demo.jpg');
  assert.equal(data.registrations.find((r) => r.id === 'a0').p1_photo, null);
  assert.equal(data.matches.length, 1003);
  assert.equal(new Set(data.matches.map((m) => m.id)).size, 1003);
  assert.equal(calls.filter((c) => c.name === 'rpc/public_entries').length, 1);
  for (const { name, q } of calls) {
    if (['matches', 'categories', 'courts', 'brackets', 'tournament_rules'].includes(name)) assert.equal(q.tournament_id, 'eq.a');
  }
});

test('organizer history uses summaries for other events without overriding selected matches', async () => {
  const { data } = await loadAll(null, { id: 'a' });
  const [a, b] = data.tournaments;
  assert.equal(a.summary, undefined);
  assert.equal(tourStage(a, data.matches), 'open');
  assert.equal(tourStage(b, data.matches), 'finished');
});

test('early live discovery requests only live tournament IDs and respects detail scope', async () => {
  calls.length = 0;
  assert.deepEqual(await liveTournamentIds(), ['a']);
  assert.deepEqual(await liveTournamentIds('a'), ['a']);
  assert.equal(calls[0].q.tournament_id, undefined);
  assert.equal(calls[1].q.tournament_id, 'eq.a');
  for (const { name, q } of calls) {
    assert.equal(name, 'matches');
    assert.equal(q.select, 'tournament_id');
    assert.equal(q.status, 'eq.live');
  }
  const t = { id: 'a', status: 'closed', start_date: '2099-01-01', end_date: '2099-01-01' };
  assert.equal(tourStage(t, []), 'closed');
  assert.equal(tourStage(t, [{ tournament_id: 'a', status: 'live' }]), 'live');
  assert.equal(tourStage({ ...t, summary: { live: 1, total: 1, pending: 1 } }, []), 'live');
});

test('owner, staff and admin retain complete editable data', async () => {
  for (const id of ['owner', 'staff', 'super_admin']) {
    calls.length = 0;
    const result = await loadAll({ id, role: id === 'super_admin' ? id : 'player' }, 'catalog');
    assert.equal(result.scope, 'manage');
    assert.equal(result.data.matches.length, 1003);
    assert.ok(!calls.some((c) => c.name === 'rpc/tournament_summaries'));
  }
});

test('refresh preserves other tournaments and fails closed on errors', async () => {
  const old = { tournament_id: 'b', id: 'history' };
  const snapshot = { matches: [old], courts: [old] };
  calls.length = 0;
  const patch = await loadLive(snapshot, ['a'], false);
  assert.ok(calls.every(({ q }) => q.tournament_id === 'in.(a)'));
  assert.ok(patch.matches.includes(old) && patch.courts.includes(old));
  fail = true;
  try { await assert.rejects(loadLive(snapshot, ['a'], false)); } finally { fail = false; }
});

test('fallback before migration excludes BYEs and cancelled/rejected teams', async () => {
  legacy = true;
  const { data } = await loadAll(null, 'catalog');
  assert.deepEqual(data.tournaments[0].summary, { teams: 2, total: 1, live: 1, pending: 1 });
  const patch = await loadLive(data, ['a'], true);
  assert.deepEqual(patch.tournaments[0].summary, data.tournaments[0].summary);
  assert.equal(patch.tournaments[1], data.tournaments[1]);
});

test('editing the shuttle preserves schedule settings, posters and other tournament fields', async () => {
  const { data } = await loadAll({ id: 'owner', role: 'player' }, 'all');
  const t = { ...data.tournaments[0], name: 'Test Cup', match_minutes: 45, rest_minutes: 0, posters: ['cup.jpg'] };
  const prev = { ...data, tournaments: [t] };
  const next = { ...data, tournaments: [{ ...t, shuttle: 'Victor' }] };
  calls.length = 0;
  await mod.exports.pushDiff(prev, next, 'owner', new Set([t.id]));
  assert.deepEqual(calls.filter((c) => c.patch).map((c) => c.patch), [{ shuttle: 'Victor' }]);
});
