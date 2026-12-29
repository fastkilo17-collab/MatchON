import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const compiled = await build({
  entryPoints: ['src/utils/backup.ts'], bundle: true, write: false, platform: 'node', format: 'cjs',
  define: { 'import.meta.env': '{}' },
});
const mod = { exports: {} };
new Function('module','exports','require',compiled.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url));
const { readBackup, backupBlob, mergeLegacy } = mod.exports;
const doc = {
  tournaments: [{ id: 'a', name: 'ทดสอบ' }], tournament_rules: [], courts: [], referees: [], brackets: [],
  categories: [{ id: 'c', tournament_id: 'a' }], registrations: [{ id: 'r', category_id: 'c', tournament_id: 'a' }],
  matches: [{ id: 'm', tournament_id: 'a', category_id: 'c', reg_a: 'r', sets: [], status: 'finished' }],
};
const file = (data) => {
  const payload = JSON.stringify(data);
  return { app: 'MatchON', version: 2, exported_at: new Date().toISOString(),
    snapshots: [{ payload, digest: createHash('sha256').update(payload).digest('hex') }] };
};
const blob = (bk) => new Blob([JSON.stringify(bk)]);
test('JSON and gzip preview the same event', async () => {
  const bk = file(doc);
  const raw = await readBackup(blob(bk));
  assert.deepEqual(await readBackup(await backupBlob(bk)), raw);
  assert.equal(raw.items[0].teams, 1);
  assert.equal(raw.items[0].matches, 1);
  assert.equal(raw.items[0].name, 'ทดสอบ');
});
test('reject corruption, wrong scope and repeated events', async () => {
  const bk = file(doc);
  bk.snapshots[0].payload += ' ';
  await assert.rejects(readBackup(blob(bk)), /เสียหาย/);
  await assert.rejects(readBackup(blob(file({ ...doc, courts: [{ id: 'c', tournament_id: 'b' }] }))));
  const duplicate = file(doc);
  duplicate.snapshots.push(duplicate.snapshots[0]);
  await assert.rejects(readBackup(blob(duplicate)));
});
test('legacy file cannot replace credentials, add rows or delete other events', async () => {
  const legacy = { ...doc, rules: [], version: 1, app: 'MatchON', exported_at: new Date().toISOString() };
  const { items } = await readBackup(blob(legacy));
  const cur = { ...legacy, tournaments: [...doc.tournaments, { id: 'b' }], registrations: [{ ...doc.registrations[0], edit_token: 'keep' }] };
  const next = mergeLegacy(cur, items[0].legacy);
  assert.equal(next.registrations[0].edit_token, 'keep');
  assert.equal(next.tournaments[1].id, 'b');
  assert.throws(() => mergeLegacy({ ...cur, registrations: [] }, items[0].legacy));
});
