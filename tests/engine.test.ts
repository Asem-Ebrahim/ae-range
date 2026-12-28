import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from '../engine/check.ts';
import { exercises, network, regenerate, SECTORS } from '../engine/generate.ts';
import { report, shifted } from '../engine/score.ts';
import { create, order, play, step, succeeded } from '../engine/sim.ts';
import type { Exercise, StageKind } from '../engine/types.ts';
import { bot, panic } from './players.ts';

const all = exercises();
/** 60 networks that nobody tuned, with four kinds of attack. */
const random: Exercise[] = Array.from({ length: 60 }, (_, i) => ({
  version: 1, seed: 1000 + i, lab: network({ sector: SECTORS[i % 5], people: 4 + (i % 9), care: i % 3, seed: 1000 + i }),
  scenario: {
    name: 'x', brief: '', tasks: [], pace: 1 + (i % 3), stealth: i % 3, noise: i % 4, length: 240,
    stages: ([['phish', 'dump', 'wipe', 'encrypt'], ['exploit', 'persist', 'steal'], ['password', 'scan', 'steal'], ['insider', 'steal']] as StageKind[][])[i % 4].map((kind) => ({ kind })),
  },
}));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

test('the same orders always give the same result', () => {
  for (const { exercise } of all) {
    const actions = bot(exercise);
    assert.deepEqual(play(exercise, actions).harmLine, play(exercise, actions).harmLine);
  }
});
test('a run played minute by minute equals its replay', () => {
  for (const { exercise } of all) {
    const s = create(exercise);
    const orders = bot(exercise, 20);
    while (s.t < exercise.scenario.length) {
      for (const a of orders) if (a.t === s.t) order(s, a.do, a.on);
      step(s);
    }
    const again = play(exercise, s.actions);
    assert.equal(s.harm, again.harm);
    assert.equal(s.cost, again.cost);
    assert.deepEqual(s.log, again.log);
  }
});
test('every prepared attack succeeds when nobody defends', () => {
  for (const { id, exercise } of all) {
    const s = play(exercise);
    assert.ok(s.finished, id);
    assert.ok(s.harm > 200, `${id} ${s.harm}`);
    assert.ok(s.alerts.some((a) => a.real && a.t <= s.startedAt + 15), `${id} can be noticed early`);
  }
});
test('doing nothing earns nothing, and shutting everything down is a poor answer', () => {
  for (const e of [...all.map((p) => p.exercise), ...random]) {
    assert.equal(report(e, []).score, 0);
    assert.ok(report(e, panic(e)).score <= 35, String(report(e, panic(e)).score));
  }
});
test('careful defenders do well, and slower ones do worse', () => {
  const at = (delay: number) => mean(all.map((p) => report(p.exercise, bot(p.exercise, delay)).score));
  const scores = [0, 40, 80, 140].map(at);
  assert.ok(scores[0] > 85, scores.join(' '));
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] < scores[i - 1] - 3, scores.join(' '));
});
test('money only moves in one direction and scores stay in range', () => {
  for (const e of random) {
    const r = report(e, bot(e, 30));
    assert.ok(r.score >= 0 && r.score <= 100);
    for (const line of [r.state.harmLine, r.state.costLine]) for (let i = 1; i < line.length; i++) assert.ok(line[i] >= line[i - 1]);
    for (const d of r.state.devices.values()) assert.ok(d.stolen <= 1.0001);
  }
});
test('leaving out a decision that stopped the theft shows what it was worth', () => {
  const { exercise } = all[0];
  const idle = play(exercise);
  const cut = { t: idle.startedAt + 5, do: 'isolate' as const, on: idle.entryDevice };
  const r = report(exercise, [cut]);
  assert.equal(r.decisions.length, 1);
  assert.ok(r.decisions[0].worth > 100, String(r.decisions[0].worth));
  assert.ok(shifted(exercise, [cut], 0, 80) > r.harm + r.cost);
});
test('a stolen password works again when it is changed on an infected computer', () => {
  const { exercise } = all[0];
  const idle = play(exercise);
  const s = create(exercise);
  while (s.t < idle.startedAt + 1) step(s);
  order(s, 'reset', idle.entryUser);
  for (let i = 0; i < 10; i++) step(s);
  assert.equal(s.users.get(idle.entryUser)!.stolen, true);
  assert.equal(s.log.find((e) => e.side === 'blue')!.reason, 'stolen-again');
});
test('a quick cleanup leaves the backdoor, a rebuild does not', () => {
  const { exercise } = all[1];
  const idle = play(exercise);
  const persisted = idle.log.find((e) => e.what === 'persist')!;
  const quick = play(exercise, [{ t: persisted.t + 1, do: 'remove', on: persisted.on }]);
  assert.ok(quick.log.some((e) => e.what === 'return'));
  const full = play(exercise, [{ t: persisted.t + 1, do: 'patch', on: persisted.on }, { t: persisted.t + 2, do: 'rebuild', on: persisted.on }]);
  assert.ok(!full.log.some((e) => e.what === 'return'));
  assert.ok(full.harm < quick.harm);
});
test('files are checked before they are used', () => {
  for (const p of all) assert.deepEqual(read(JSON.parse(JSON.stringify(p.exercise))), p.exercise);
  for (const e of random) read(JSON.parse(JSON.stringify(e)));
  const broken = (change: (e: any) => void) => { const e = JSON.parse(JSON.stringify(all[0].exercise)); change(e); return () => read(e); };
  const has = (key: string) => (x: any) => x.key === key;
  assert.throws(() => read(null), has('format'));
  assert.throws(broken((e) => (e.lab.devices[0].zone = 'nowhere')), has('zone'));
  assert.throws(broken((e) => (e.lab.devices[1].id = e.lab.devices[0].id)), has('twice'));
  assert.throws(broken((e) => (e.lab.devices[0].id = '<img src=x>')), has('id'));
  assert.throws(broken((e) => (e.lab.devices[0].value = 1e99)), has('value'));
  assert.throws(broken((e) => (e.scenario.stages = [{ kind: 'steal' }])), has('no-entry'));
  assert.throws(broken((e) => (e.scenario.length = 1e9)), has('range'));
  assert.throws(broken((e) => (e.lab.users = Array(1000).fill(e.lab.users[0]))), has('list'));
});
test('a generated network fits the attack it is made for', () => {
  let through = 0, tried = 0;
  for (const [i, sector] of SECTORS.entries()) for (const care of [0, 1, 2]) for (const p of all.filter((x) => x.id !== 'line')) {
    const e = regenerate(p.exercise, { sector, people: 3 + i * 3, care, seed: 77 + i });
    read(JSON.parse(JSON.stringify(e)));
    if (care < 2) { tried++; through += +succeeded(play(e)); }
  }
  assert.ok(through / tried > 0.95, `${through} of ${tried}`);
});
