import assert from 'node:assert/strict';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { exercises } from '../engine/generate.ts';
import { report } from '../engine/score.ts';
import type { Action } from '../engine/types.ts';
import { serve } from '../server/main.ts';
import { bot } from './players.ts';

let time = 1_000_000;
const server = serve({ now: () => time });
let base = '';
before(async () => { await new Promise<void>((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/class`; });
after(() => { server.close(); server.closeAllConnections(); });

const send = async (path: string, token?: string, body?: unknown, headers: Record<string, string> = {}) => {
  const r = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json() as any };
};
const { exercise } = exercises()[0];
const open = async () => (await send('', undefined, { exercise, tick: 1500 })).body as { code: string; key: string };

test('a whole class, from the code to the scores', async () => {
  const { code, key } = await open();
  const { token } = (await send(`/${code.toLowerCase()}/join`, undefined, { name: 'Sara' })).body;
  const lazy = (await send(`/${code}/join`, undefined, { name: 'Omar' })).body.token;
  const early = (await send(`/${code}`, token)).body;
  assert.equal(early.exercise, null, 'nobody can study the exercise before the start');
  await send(`/${code}/start`, key, {});
  assert.equal((await send(`/${code}/join`, undefined, { name: 'Late' })).status, 409);

  const start = time + 3000;
  const orders = bot(exercise, 25);
  for (const a of orders) {
    time = start + a.t * 1500 + 700;
    const r = (await send(`/${code}/act`, token, a)).body;
    assert.equal(r.ok, true, JSON.stringify(a));
  }
  const answers = { entry: 'phish', device: 'pc-reem', data: false };
  await send(`/${code}/done`, token, { answers });
  const after = (await send(`/${code}/act`, token, { ...orders[0], t: orders.at(-1)!.t })).body;
  assert.equal(after.ok, false, 'no orders after the report');
  await send(`/${code}/end`, key, {});
  const { rows } = (await send(`/${code}`, key)).body;
  const sara = rows.find((r: any) => r.name === 'Sara'), omar = rows.find((r: any) => r.name === 'Omar');
  assert.equal(sara.score, report(exercise, orders, answers as any).score);
  assert.ok(sara.score > 50);
  assert.equal(omar.score, 0);
  assert.equal((await send(`/${code}`, lazy)).body.actions.length, 0);
});

test('orders from the past, the future or out of nowhere are refused', async () => {
  const { code, key } = await open();
  const { token } = (await send(`/${code}/join`, undefined, { name: 'A' })).body;
  const act = async (a: Partial<Action> & Record<string, unknown>) => (await send(`/${code}/act`, token, a)).body.ok;
  assert.equal(await act({ t: 0, do: 'isolate', on: 'pc-reem' }), false, 'before the start');
  await send(`/${code}/start`, key, {});
  time += 3000 + 1500 * 50;
  assert.equal(await act({ t: 1, do: 'isolate', on: 'pc-reem' }), false);
  assert.equal(await act({ t: 90, do: 'isolate', on: 'pc-reem' }), false);
  assert.equal(await act({ t: 50, do: 'isolate', on: 'nothing' }), false);
  assert.equal(await act({ t: 50, do: '__proto__' as any, on: 'pc-reem' }), false);
  assert.equal(await act({ t: 50, do: 'investigate', on: 'phish-pc-reem-0' }), false);
  assert.equal(await act({ t: 50, do: 'isolate', on: 'pc-reem' }), true);
  assert.equal(await act({ t: 49, do: 'isolate', on: 'pc-dana' }), false, 'time does not run backwards');
});

test('a student cannot act as the teacher', async () => {
  const { code, key } = await open();
  const { token } = (await send(`/${code}/join`, undefined, { name: 'A' })).body;
  await send(`/${code}/start`, token, {});
  assert.equal((await send(`/${code}`, key)).body.started, false);
  assert.equal((await send(`/${code}`, 'x'.repeat(48))).status, 403);
  assert.equal((await send(`/${code}/join`, undefined, { name: 'a' })).status, 409);
  assert.equal((await send('/ZZZZZZ')).status, 404);
});

test('other websites and broken input stay outside', async () => {
  assert.equal((await send('', undefined, { exercise }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send('', undefined, { exercise }, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await send('', undefined, { exercise: { version: 1 } })).status, 400);
  assert.equal((await send('', undefined, { junk: 'x'.repeat(300_000) })).status, 413);
  const raw = (path: string, host?: string) => new Promise<number>((done, fail) => {
    const u = new URL(base);
    request({ host: u.hostname, port: u.port, path, headers: host ? { host } : {} }, (r) => { r.resume(); done(r.statusCode!); }).on('error', fail).end();
  });
  assert.equal(await raw('/api/class', 'evil.example'), 403);
  for (const path of ['/../package.json', '/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/server/main.ts', '/..%5c..%5cpackage.json', '/%zz']) assert.ok([400, 404].includes(await raw(path)), path);
  let last = 0;
  for (let i = 0; i < 40; i++) last = (await send('/AAAAAA/join', undefined, { name: 'x' })).status;
  assert.equal(last, 429, 'guessing codes is slowed down');
});
