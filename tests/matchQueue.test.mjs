import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const compiled = await build({
  entryPoints: ['src/utils/matchQueue.ts'], bundle: true, write: false, format: 'cjs',
});
const mod = { exports: {} };
new Function('module', compiled.outputFiles[0].text)(mod);
const { matchQueue } = mod.exports;
const match = { status: 'scheduled', reg_a: 'a', reg_b: 'b', scheduled_at: '2027-01-01T10:00:00Z', round: 1 };

test('next match follows call order by time then match number', () => {
  const matches = [
    { ...match, match_no: 1, scheduled_at: null },
    { ...match, match_no: 2, scheduled_at: '2027-01-01T11:00:00Z' },
    { ...match, match_no: 50 },
    { ...match, match_no: 49 },
  ];
  assert.equal(matchQueue(matches).nextMatch.match_no, 49);
  assert.equal(matches[0].match_no, 1);
});

test('skip busy teams and incomplete matches, update after play finishes', () => {
  const playing = { ...match, status: 'live', court: 1 };
  const waiting = { ...match, match_no: 5, reg_a: 'c' };
  const matches = [playing, waiting, { ...match, reg_b: null }];
  assert.equal(matchQueue(matches).nextMatch, undefined);
  matches.push({ ...match, match_no: 6, reg_a: 'd', reg_b: 'e' });
  assert.equal(matchQueue(matches).nextMatch.match_no, 6);
  playing.status = 'finished';
  assert.equal(matchQueue(matches).nextMatch, waiting);
  assert.equal(matchQueue([]).nextMatch, undefined);
});
