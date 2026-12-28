/**
 * The classroom server: serves the page and keeps the classes in memory.
 * It never trusts a score from a browser. It replays the orders of each student with its own copy of the engine.
 */
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { LIMITS, read } from '../engine/check.ts';
import { report, type Answers } from '../engine/score.ts';
import { allowed, play } from '../engine/sim.ts';
import type { Action, ActionKind, Exercise } from '../engine/types.ts';

interface Student { id: string; token: string; name: string; actions: Action[]; answers: Answers | null; doneAt: number; row?: { key: string; value: Row } }
interface Row { name: string; status: string; harm: number; cost: number; orders: number; score: number | null; parts: Record<string, number> | null; detect: number | null; contain: number | null; prevented: number | null }
interface Class { code: string; key: string; exercise: Exercise; tick: number; startedAt: number; ended: boolean; message: string; students: Map<string, Student>; touched: number }

const ROOT = join(import.meta.dirname, '..', 'web', 'dist');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const MAX = { classes: 20, students: 120, actions: 2000, joins: 30 };
const EVERY = ['investigate', 'real', 'false', 'inspect', 'isolate', 'release', 'disable', 'enable', 'reset', 'mfa', 'block', 'patch', 'remove', 'rebuild', 'evidence', 'restore', 'protect', 'close', 'open', 'filter', 'notify'];

class Refusal extends Error {
  status: number;
  key: string;
  constructor(status: number, key: string) { super(key); this.status = status; this.key = key; }
}
const refuse = (status: number, key: string): never => { throw new Refusal(status, key); };
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const local = (r: IncomingMessage) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(r.socket.remoteAddress ?? '');

export function addresses(): string[] {
  return Object.values(networkInterfaces()).flat().filter((x) => x && x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map((x) => x!.address);
}

export function serve(options: { lan?: boolean; now?: () => number } = {}) {
  const now = options.now ?? Date.now;
  const classes = new Map<string, Class>();
  const tries = new Map<string, { n: number; since: number }>();

  const minute = (c: Class) => (c.startedAt ? Math.max(0, Math.min(c.exercise.scenario.length, Math.floor((now() - c.startedAt) / c.tick))) : 0);
  const finished = (c: Class) => c.ended || (c.startedAt > 0 && now() > c.startedAt + c.exercise.scenario.length * c.tick + 120_000);

  /** Codes are short, so guessing them is limited for every address. */
  function limit(r: IncomingMessage): void {
    const who = r.socket.remoteAddress ?? '';
    const x = tries.get(who);
    if (!x || now() - x.since > 60_000) { tries.set(who, { n: 1, since: now() }); if (tries.size > 5000) tries.clear(); return; }
    if (++x.n > MAX.joins) refuse(429, 'server');
  }

  function row(c: Class, s: Student): Row {
    const t = minute(c), end = finished(c);
    const key = `${s.actions.length}|${s.answers ? 'done' : t}|${end}`;
    if (s.row?.key === key) return s.row.value;
    const empty = { name: s.name, harm: 0, cost: 0, orders: s.actions.length, score: null, parts: null, detect: null, contain: null, prevented: null };
    let value: Row;
    if (!c.startedAt) value = { ...empty, status: 'sJoined' };
    else if (s.answers || end) {
      const r = report(c.exercise, s.actions, s.answers ?? {});
      value = { ...empty, status: 'sDone', harm: r.harm, cost: r.cost, score: r.score, parts: r.parts, detect: r.detect, contain: r.contain, prevented: r.prevented };
    } else {
      const x = play(c.exercise, s.actions, t);
      const quiet = x.t - x.progressAt >= 15 && !x.flood;
      value = { ...empty, harm: x.harm, cost: x.cost, status: x.startedAt < 0 ? 'sQuiet' : x.detectedAt < 0 ? 'sBlind' : quiet && !x.finished ? 'sStopped' : 'sFighting' };
    }
    s.row = { key, value };
    return value;
  }

  const teacher = (c: Class) => ({
    role: 'teacher', code: c.code, exercise: c.exercise, tick: c.tick, t: minute(c), started: c.startedAt > 0, ended: finished(c), message: c.message,
    addresses: options.lan ? addresses() : [], rows: [...c.students.values()].map((s) => row(c, s)),
  });
  const student = (c: Class, s: Student) => ({
    role: 'student', name: s.name, started: c.startedAt > 0, ended: finished(c), message: c.message, tick: c.tick, since: c.startedAt ? now() - c.startedAt : 0,
    exercise: c.startedAt ? c.exercise : null, actions: s.actions, answers: s.answers, done: s.answers !== null,
  });

  function api(r: IncomingMessage, path: string[], body: Record<string, unknown>): unknown {
    const [, , code, verb] = path;
    if (r.method === 'GET' && path.length === 2) return { ok: true, teacher: local(r) };
    if (r.method === 'POST' && !code) {
      if (!local(r)) refuse(403, 'teacherOnly');
      for (const [k, c] of classes) if (now() - c.touched > 12 * 3600_000) classes.delete(k);
      if (classes.size >= MAX.classes) refuse(429, 'full');
      let exercise: Exercise;
      try { exercise = read(body.exercise); } catch { return refuse(400, 'server'); }
      const tick = body.tick === 2500 ? 2500 : 1500;
      const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      let fresh: string;
      do fresh = Array.from({ length: 6 }, () => letters[randomInt(letters.length)]).join(''); while (classes.has(fresh));
      const c: Class = { code: fresh, key: randomBytes(24).toString('hex'), exercise, tick, startedAt: 0, ended: false, message: '', students: new Map(), touched: now() };
      classes.set(fresh, c);
      return { code: c.code, key: c.key };
    }
    if (verb === 'join') limit(r);
    const c = classes.get(String(code).toUpperCase()) ?? refuse(404, 'class');
    c.touched = now();
    if (r.method === 'POST' && verb === 'join') {
      const name = typeof body.name === 'string' ? body.name.replace(/[\p{C}]/gu, '').trim().slice(0, 40) : '';
      if (!name) refuse(400, 'server');
      if (c.startedAt) refuse(409, 'started');
      if (c.students.size >= MAX.students) refuse(429, 'full');
      if ([...c.students.values()].some((s) => s.name.toLowerCase() === name.toLowerCase())) refuse(409, 'name');
      const s: Student = { id: randomBytes(6).toString('hex'), token: randomBytes(24).toString('hex'), name, actions: [], answers: null, doneAt: 0 };
      c.students.set(s.token, s);
      return { token: s.token };
    }
    const token = (r.headers.authorization ?? '').replace(/^Bearer /, '');
    if (same(token, c.key)) {
      if (r.method === 'GET') return teacher(c);
      if (verb === 'start' && !c.startedAt && c.students.size) c.startedAt = now() + 3000;
      else if (verb === 'end' && c.startedAt) c.ended = true;
      else if (verb === 'message') c.message = typeof body.text === 'string' ? body.text.slice(0, 300) : '';
      return teacher(c);
    }
    const s = c.students.get(token) ?? refuse(403, 'class');
    if (r.method === 'GET') return student(c, s);
    if (verb === 'act') {
      const { t, on } = body, what = body.do as ActionKind;
      const last = s.actions.at(-1)?.t ?? 0;
      const fine = !s.answers && !finished(c) && c.startedAt > 0 && Number.isInteger(t) && Math.abs((t as number) - minute(c)) <= 4 && (t as number) >= last
        && (t as number) < c.exercise.scenario.length && EVERY.includes(what) && typeof on === 'string' && on.length < 140 && s.actions.length < MAX.actions
        && allowed(play(c.exercise, s.actions, t as number), what, on);
      if (fine) s.actions.push({ t: t as number, do: what, on: on as string });
      return { ok: fine, actions: s.actions };
    }
    if (verb === 'done' && c.startedAt && !s.answers) {
      const a = (body.answers ?? {}) as Record<string, unknown>;
      s.answers = { entry: typeof a.entry === 'string' ? (a.entry as Answers['entry']) : undefined, device: typeof a.device === 'string' ? a.device : undefined, data: typeof a.data === 'boolean' ? a.data : undefined };
      s.doneAt = minute(c);
    }
    return student(c, s);
  }

  async function bodyOf(r: IncomingMessage): Promise<Record<string, unknown>> {
    if (r.method !== 'POST') return {};
    // Other websites cannot send this content type without asking first, and are never allowed to.
    if (!/^application\/json\b/.test(r.headers['content-type'] ?? '')) refuse(415, 'server');
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of r) { size += part.length; if (size > LIMITS.bytes) refuse(413, 'server'); parts.push(part); }
    try { const x = JSON.parse(Buffer.concat(parts).toString() || '{}'); return typeof x === 'object' && x !== null ? x : {}; } catch { return refuse(400, 'server'); }
  }

  function file(path: string, w: ServerResponse): void {
    const full = normalize(join(ROOT, path === '/' ? 'index.html' : path));
    if (!full.startsWith(ROOT + sep) || !TYPES[extname(full)] || !existsSync(full)) { w.writeHead(404).end(); return; }
    w.writeHead(200, { 'content-type': TYPES[extname(full)], 'cache-control': 'no-cache' }).end(readFileSync(full));
  }

  /** Only our own names, so that a foreign website cannot reach the server through a trick with DNS. */
  const known = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\]|\d{1,3}(\.\d{1,3}){3})(:\d+)?$/.test(host);

  return createServer(async (r, w) => {
    w.setHeader('x-content-type-options', 'nosniff');
    w.setHeader('referrer-policy', 'no-referrer');
    w.setHeader('x-frame-options', 'DENY');
    try {
      const host = r.headers.host ?? '';
      if (!known(host)) refuse(403, 'server');
      const path = decodeURIComponent(new URL(r.url ?? '/', 'http://x').pathname);
      if (path !== '/api/class' && !path.startsWith('/api/class/')) {
        if (r.method !== 'GET' && r.method !== 'HEAD') refuse(405, 'server');
        return file(path, w);
      }
      if (r.headers.origin && r.headers.origin !== `http://${host}`) refuse(403, 'server');
      if (r.method !== 'GET' && r.method !== 'POST') refuse(405, 'server');
      const answer = api(r, path.split('/').filter(Boolean), await bodyOf(r));
      w.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(answer));
    } catch (e) {
      const known = e instanceof Refusal ? e : e instanceof URIError ? new Refusal(400, 'server') : null;
      if (!known) console.error(e);
      if (!w.headersSent) w.writeHead(known?.status ?? 500, { 'content-type': 'application/json' });
      w.end(JSON.stringify({ error: known?.key ?? 'server' }));
    }
  });
}

if (import.meta.main) {
  const lan = process.argv.includes('--lan');
  const at = process.argv.indexOf('--port');
  const port = at > 0 ? Number(process.argv[at + 1]) : 4840;
  if (!existsSync(join(ROOT, 'index.html'))) { console.error('The page is not built yet. Run: npm install, then npm run build'); process.exit(1); }
  const server = serve({ lan });
  server.on('error', (e: NodeJS.ErrnoException) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Choose another one with --port.` : e.message); process.exit(1); });
  server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`AE Range\n\n  Teacher   http://localhost:${port}/#/class`);
    if (lan) for (const a of addresses()) console.log(`  Students  http://${a}:${port}/#/class`);
    else console.log('  Only this computer can connect. Add --lan to let students in.');
  });
}
