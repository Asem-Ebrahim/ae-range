import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { advice } from '../engine/coach.ts';
import { exercises } from '../engine/generate.ts';
import { create, order, over, step } from '../engine/sim.ts';

const source = readFileSync(new URL('../web/src/text.ts', import.meta.url), 'utf8');
const sim = readFileSync(new URL('../engine/sim.ts', import.meta.url), 'utf8');
const pairs = [...source.matchAll(/'?([\w.-]+)'?: \['((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]/g)];
const keys = new Set(pairs.map((m) => m[1]));

test('everything the engine can say has a text', () => {
  const reasons = [...sim.matchAll(/say\(([^;]+)\);/g)].flatMap((m) => [...m[1].matchAll(/'([a-z-]+)'/g)].map((x) => x[1])).filter((x) => !['good', 'bad', 'neutral', 'real'].includes(x));
  assert.ok(reasons.length > 30);
  for (const r of reasons) assert.ok(keys.has(`w.${r}`), r);
  for (const { exercise } of exercises()) {
    const s = create(exercise);
    for (const kind of [...exercise.scenario.stages.map((x) => `s.${x.kind}`), ...exercise.scenario.tasks.map((x) => `t.${x.kind}`), `x.${exercise.scenario.name}`, `b.${exercise.scenario.brief}`]) assert.ok(keys.has(kind), kind);
    while (!over(s)) {
      for (const a of advice(s)) { assert.ok(keys.has(`i.${a.hint}`), a.hint); if (a.do && s.t > 60) order(s, a.do, a.on); }
      step(s);
    }
    for (const a of s.alerts) assert.ok(keys.has(`f.${a.fact}`) && keys.has(`a.${a.kind}`), a.fact);
    for (const e of s.log.filter((x) => x.side === 'red')) assert.ok(keys.has(`r.${e.what}`), e.what);
  }
});
test('both languages fill in the same values', () => {
  const marks = (x: string) => [...new Set([...x.matchAll(/\{\w+\}/g)].map((m) => m[0]))].sort().join();
  for (const [, key, en, ar] of pairs) assert.equal(marks(en), marks(ar), key);
});
