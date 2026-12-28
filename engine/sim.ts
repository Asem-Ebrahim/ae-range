import { EFFORT, OUTSIDE, TEAM, TECHNIQUES, TIME } from './catalog.ts';
import { pick, roll } from './rng.ts';
import type { Action, ActionKind, Alert, AlertKind, DeviceKind, DeviceState, Exercise, Judgement, Operation, StageKind, State, UserState } from './types.ts';

const ENTRY = new Set<StageKind>(['phish', 'exploit', 'password', 'insider', 'update']);
/** Steps an attacker leaves out when they are not possible. */
const OPTIONAL = new Set<StageKind>(['scan', 'dump', 'persist', 'wipe']);

export function create(exercise: Exercise): State {
  const { lab, scenario, seed } = exercise;
  const s: State = {
    exercise, t: 0,
    devices: new Map(lab.devices.map((spec) => [spec.id, {
      spec, owned: false, ownedAt: -1, backdoor: false, returnAt: -1, isolated: false, busy: false, patched: spec.patched, dumped: false,
      encrypted: false, tampered: false, stolen: 0, evidence: false, seen: null,
    }])),
    users: new Map(lab.users.map((spec) => [spec.id, { spec, stolen: false, stolenAgainAt: -1, disabled: false, mfa: spec.mfa, seen: false }])),
    closed: new Set(), alerts: [], coming: [], jobs: [], log: [], actions: [],
    stage: 0, op: null, address: 1, blocked: new Set(), knownAddresses: new Set(), newAddressAt: -1,
    entries: 0, retryAt: 8 + Math.floor(roll(seed, 'start') * 8), waited: 0, tried: new Set(), finished: false,
    flood: null, backupGone: false, backupSafe: false, notified: -1,
    startedAt: -1, detectedAt: -1, progressAt: -1, entryDevice: '', entryUser: '',
    harm: 0, cost: 0, harmLine: [0], costLine: [0],
  };
  harmless(s, scenario.noise * 3, scenario.length);
  return s;
}

// ---- What the defenders see ----

/** Everyday events that raise the same alerts an attack does. */
function harmless(s: State, count: number, length: number): void {
  const { seed, lab } = s.exercise;
  const kinds: AlertKind[] = ['login', 'scan', 'task', 'transfer', 'mail', 'remote'];
  if (!lab.devices.length) return;
  for (let i = 0; i < count; i++) {
    const kind = kinds[(i + Math.floor(roll(seed, 'noise') * kinds.length)) % kinds.length];
    const user = lab.users.length ? pick(lab.users, seed, `noise-user-${i}`) : undefined;
    const personal = (kind === 'login' || kind === 'mail') && user;
    const device = personal ? user.device : pick(lab.devices, seed, `noise-device-${i}`).id;
    const t = Math.floor(3 + (i + roll(seed, `noise-time-${i}`)) * (length * 0.75 / count));
    s.coming.push({ id: `n${i}`, t, kind, level: kind === 'transfer' || kind === 'remote' ? 2 : 1, device, user: personal ? user.id : undefined, real: false, fact: `${kind}.false`, opened: false });
  }
}

const LEVEL: Record<AlertKind, 1 | 2 | 3> = { mail: 1, login: 1, task: 1, scan: 2, web: 2, credentials: 2, remote: 2, beacon: 2, transfer: 2, backup: 3, locked: 3, process: 3, flood: 3 };
function raise(s: State, kind: AlertKind, device: string, more: Partial<Alert> = {}, sure = false): void {
  const { seed, scenario } = s.exercise;
  const n = s.alerts.concat(s.coming).filter((a) => a.real && a.kind === kind && a.device === device).length;
  const id = `${kind}-${device}-${n}`;
  const watched = s.devices.get(device)?.spec.watched;
  if (!sure && roll(seed, id) > (watched ? 0.98 : 0.5) - scenario.stealth * 0.1) return;
  const delay = sure ? 0 : Math.ceil(roll(seed, `${id}-delay`) * (watched ? 3 : 12));
  s.coming.push({ id, t: s.t + delay, kind, level: LEVEL[kind], device, real: true, fact: `${kind}.real`, opened: false, ...more });
}

// ---- What is possible in the network ----

const online = (d: DeviceState) => !d.isolated && !d.busy;
export function reach(s: State, from: string, to: string): boolean {
  return from === to || (!s.closed.has(`${from}>${to}`) && s.exercise.lab.rules.some(([a, b]) => a === from && b === to));
}
const insider = (s: State) => s.exercise.scenario.stages[0]?.kind === 'insider' || (s.exercise.scenario.stages[0]?.kind === 'flood' && s.exercise.scenario.stages[1]?.kind === 'insider');
/** The attacker sits outside and needs a working connection. A colleague does not. */
const connected = (s: State) => insider(s) || !s.blocked.has(s.address);
const usable = (s: State, u: UserState) => u.stolen && !u.disabled && (!u.mfa || (insider(s) && u.spec.id === s.entryUser));
const opens = (u: UserState, device: string) => u.spec.admin || u.spec.device === device || u.spec.access.includes(device);
const keyFor = (s: State, device: string) => [...s.users.values()].find((u) => usable(s, u) && opens(u, device));
const footholds = (s: State) => [...s.devices.values()].filter((d) => d.owned && online(d));

function operation(s: State, kind: StageKind, target: string, more: Partial<Operation> = {}): Operation {
  const { seed, scenario } = s.exercise;
  const speed = [1.6, 1, 0.65][scenario.pace - 1] ?? 1;
  const total = Math.max(2, Math.round(EFFORT[kind] * speed * (0.8 + 0.4 * roll(seed, `${kind}-${target}-${s.stage}`))));
  return { kind, target, left: total, total, technique: TECHNIQUES[kind], ...more };
}

/** The next hop on the shortest way to a device, or to any new device when no kind is given. */
function hop(s: State, kind?: DeviceKind): Operation | null {
  const all = [...s.devices.values()];
  const start = footholds(s);
  const first = new Map<string, Operation>();
  const queue = [...start];
  const seen = new Set(start.map((d) => d.spec.id));
  while (queue.length) {
    const from = queue.shift()!;
    const next = all.filter((d) => !seen.has(d.spec.id) && !d.owned && online(d) && reach(s, from.spec.zone, d.spec.zone))
      .sort((a, b) => roll(s.exercise.seed, a.spec.id) - roll(s.exercise.seed, b.spec.id));
    for (const d of next) {
      const key = keyFor(s, d.spec.id);
      if (!key && d.patched) continue;
      seen.add(d.spec.id);
      const op = first.get(from.spec.id) ?? operation(s, 'spread', d.spec.id, { from: from.spec.id, user: key?.spec.id, technique: key ? TECHNIQUES.spread : TECHNIQUES.weakness });
      if (!kind || d.spec.kind === kind) return op;
      first.set(d.spec.id, op);
      queue.push(d);
    }
  }
  return null;
}
/** Passwords that can be found on a device: its owner and everybody who signs in there. */
const passwords = (s: State, device: string) => [...s.users.values()].filter((u) => !u.stolen && !u.disabled && (u.spec.device === device || u.spec.access.includes(device)));
function lootable(s: State): Operation | null {
  const d = footholds(s).find((x) => !x.dumped && passwords(s, x.spec.id).length);
  return d ? operation(s, 'dump', d.spec.id) : null;
}
const toward = (s: State, kind?: DeviceKind) => hop(s, kind) ?? lootable(s) ?? (kind ? hop(s) : null);

function enter(s: State, kind: StageKind): Operation | null {
  const { seed } = s.exercise;
  const order = <T>(list: T[], id: (x: T) => string) => list.sort((a, b) => roll(seed, `enter-${id(a)}`) - roll(seed, `enter-${id(b)}`))[0];
  const people = [...s.users.values()].filter((u) => !u.disabled && s.devices.has(u.spec.device) && online(s.devices.get(u.spec.device)!));
  if (kind === 'phish' || kind === 'password') {
    const u = order(people.filter((x) => !x.spec.careful && !s.tried.has(x.spec.id) && (kind === 'phish' || !x.mfa)), (x) => x.spec.id);
    return u ? operation(s, kind, u.spec.device, { user: u.spec.id }) : null;
  }
  if (kind === 'insider') {
    if (s.entries) return null;
    const u = people.filter((x) => !x.spec.admin).sort((a, b) => b.spec.access.length - a.spec.access.length)[0] ?? people[0];
    return u ? operation(s, kind, u.spec.device, { user: u.spec.id }) : null;
  }
  if (kind === 'exploit') {
    const d = order([...s.devices.values()].filter((x) => !x.patched && online(x) && reach(s, OUTSIDE, x.spec.zone)), (x) => x.spec.id);
    return d ? operation(s, kind, d.spec.id) : null;
  }
  if (s.entries) return null;
  const goals = new Set(s.exercise.scenario.stages.map((x) => x.to));
  const servers = [...s.devices.values()].filter((x) => online(x) && !['computer', 'camera', 'controller'].includes(x.spec.kind));
  const d = order(servers.filter((x) => !goals.has(x.spec.kind)), (x) => x.spec.id) ?? servers[0];
  return d ? operation(s, kind, d.spec.id) : null;
}

/** Decides what the attacker does now. Null means there is nothing they can do at the moment. */
function plan(s: State): Operation | null | 'next' {
  const { stages } = s.exercise.scenario;
  const stage = stages[s.stage];
  if (!stage) return null;
  if (stage.kind === 'flood') {
    const d = [...s.devices.values()].find((x) => x.spec.kind === 'web');
    return d ? operation(s, 'flood', d.spec.id) : 'next';
  }
  if (ENTRY.has(stage.kind)) return s.t >= s.retryAt ? enter(s, stage.kind) : null;
  if (!connected(s)) return null;
  const bases = footholds(s);
  if (!bases.length) {
    const kept = [...s.devices.values()].some((d) => d.owned || d.backdoor);
    if (kept || s.entries >= 3) return null;
    // Thrown out completely. Try to get in again the same way.
    if (s.retryAt < s.t - 30) s.retryAt = s.t + 15;
    const way = stages.find((x) => ENTRY.has(x.kind));
    return way && s.t === s.retryAt ? enter(s, way.kind) : null;
  }
  const best = bases.slice().sort((a, b) => b.spec.value - a.spec.value)[0];
  const goal = stage.to ?? [...stages.slice(0, s.stage)].reverse().find((x) => x.to)?.to;
  const holding = goal ? bases.find((d) => d.spec.kind === goal) : best;
  switch (stage.kind) {
    case 'scan': return operation(s, 'scan', bases[0].spec.id);
    case 'dump': return lootable(s) ?? 'next';
    case 'persist': { const d = bases.find((x) => !x.backdoor); return d ? operation(s, 'persist', d.spec.id) : 'next'; }
    case 'spread': return holding ? 'next' : toward(s, stage.to);
    case 'wipe': {
      if (![...s.devices.values()].some((d) => d.spec.kind === 'backup')) return 'next';
      const d = bases.find((x) => x.spec.kind === 'backup');
      return d ? operation(s, 'wipe', d.spec.id) : hop(s, 'backup') ?? lootable(s);
    }
    case 'steal': return holding ? operation(s, 'steal', holding.spec.id) : toward(s, goal);
    case 'tamper': { const d = bases.find((x) => x.spec.kind === 'controller'); return d ? operation(s, 'tamper', d.spec.id) : toward(s, 'controller'); }
    case 'encrypt': {
      const d = bases.filter((x) => !x.encrypted).sort((a, b) => b.spec.value - a.spec.value)[0];
      if (d) return operation(s, 'encrypt', d.spec.id);
      const further = toward(s);
      return further ? { ...further, left: Math.ceil(further.left / 2), total: Math.ceil(further.total / 2) } : [...s.devices.values()].some((x) => x.encrypted) && !waiting(s) ? 'next' : null;
    }
  }
  return 'next';
}
/** Something is only out of reach for now, because the defenders cut it off. */
const waiting = (s: State) => [...s.devices.values()].some((d) => d.owned && !d.encrypted && !online(d));

function possible(s: State, op: Operation): boolean {
  const d = s.devices.get(op.target)!;
  if (op.kind === 'flood') return true;
  if (!online(d)) return false;
  if (op.kind === 'exploit') return !d.patched && reach(s, OUTSIDE, d.spec.zone);
  if (op.kind === 'update') return true;
  if (ENTRY.has(op.kind)) { const u = s.users.get(op.user!)!; return !u.disabled && (op.kind !== 'password' || !u.mfa); }
  if (!connected(s)) return false;
  if (op.kind !== 'spread') return d.owned;
  const from = s.devices.get(op.from!)!;
  return from.owned && online(from) && reach(s, from.spec.zone, d.spec.zone) && (op.user ? usable(s, s.users.get(op.user)!) : !d.patched);
}

function take(s: State, d: DeviceState): void {
  d.owned = true; d.ownedAt = s.t;
  if (d.seen === 'clean') d.seen = null;
}
const red = (s: State, what: string, op: Pick<Operation, 'target' | 'from' | 'technique'>) => {
  s.log.push({ t: s.t, side: 'red', what, on: op.target, from: op.from, technique: op.technique });
  s.progressAt = s.t;
};

function complete(s: State, op: Operation): void {
  const d = s.devices.get(op.target)!;
  const u = op.user ? s.users.get(op.user)! : undefined;
  const address = insider(s) ? undefined : s.address;
  red(s, op.kind, op);
  const stage = s.exercise.scenario.stages[s.stage].kind;
  if (ENTRY.has(op.kind)) {
    take(s, d);
    s.entries++;
    s.retryAt = s.t;
    if (u) { u.stolen = true; s.tried.add(u.spec.id); }
    if (s.startedAt < 0) s.startedAt = s.t;
    if (!s.entryDevice) { s.entryDevice = d.spec.id; s.entryUser = u?.spec.id ?? ''; }
    if (op.kind === stage) s.stage++;
    if (op.kind === 'phish') raise(s, 'mail', op.target, { user: op.user, address });
    if (op.kind === 'exploit') raise(s, 'web', op.target, { address });
    if (op.kind === 'password') raise(s, 'login', op.target, { user: op.user, address });
    if (op.kind === 'insider') raise(s, 'login', op.target, { user: op.user, fact: 'login.insider' });
    if (op.kind === 'update') raise(s, 'task', op.target, { address, fact: 'task.update' });
    if (op.kind !== 'insider') raise(s, 'beacon', op.target, { address });
    return;
  }
  switch (op.kind) {
    case 'scan': raise(s, 'scan', op.target); break;
    case 'dump':
      d.dumped = true;
      for (const x of passwords(s, op.target)) x.stolen = true;
      raise(s, 'credentials', op.target);
      break;
    case 'persist': d.backdoor = true; raise(s, 'task', op.target); break;
    case 'spread': take(s, d); raise(s, 'remote', op.target, { user: op.user, from: op.from, fact: op.user ? 'remote.real' : 'remote.weakness' }); break;
    case 'wipe': if (!s.backupSafe) { s.backupGone = true; raise(s, 'backup', op.target, {}, true); } break;
    case 'encrypt': d.encrypted = true; s.harm += d.spec.value * 0.35; raise(s, 'locked', op.target, {}, true); break;
    case 'tamper': d.tampered = true; s.harm += d.spec.value * 0.5; raise(s, 'process', op.target, {}, true); break;
    case 'flood': s.flood = op.target; if (s.startedAt < 0) s.startedAt = s.t; raise(s, 'flood', op.target, {}, true); break;
  }
  // Extra hops and thefts on the way do not finish the step they serve.
  if (op.kind === stage && !['spread', 'encrypt'].includes(op.kind)) s.stage++;
}

function attack(s: State): void {
  const { stages, pace } = s.exercise.scenario;
  // A backdoor lets the attacker back in after a quick cleanup.
  for (const d of s.devices.values()) {
    if (d.backdoor && !d.owned && s.t >= d.returnAt && online(d) && connected(s)) {
      take(s, d);
      red(s, 'return', { target: d.spec.id, technique: TECHNIQUES.beacon });
      raise(s, 'beacon', d.spec.id, { address: insider(s) ? undefined : s.address });
    }
  }
  for (const u of s.users.values()) {
    if (u.stolenAgainAt === s.t && s.devices.get(u.spec.device)?.owned) u.stolen = true;
  }
  if (!connected(s)) {
    if (s.newAddressAt < 0) s.newAddressAt = s.t + 25;
    const base = footholds(s)[0] ?? [...s.devices.values()].find((d) => d.backdoor && online(d));
    if (s.t >= s.newAddressAt && base) {
      s.address++; s.newAddressAt = -1;
      red(s, 'address', { target: base.spec.id, technique: TECHNIQUES.beacon });
      raise(s, 'beacon', base.spec.id, { address: s.address });
    }
  }
  if (s.finished) return;
  if (s.op && !possible(s, s.op)) s.op = null;
  for (let guard = 0; !s.op && guard < 12; guard++) {
    const next = plan(s);
    if (next === 'next') { s.stage++; s.waited = 0; }
    else if (next) { s.op = next; s.waited = 0; }
    else {
      const stage = stages[s.stage];
      if (stage && OPTIONAL.has(stage.kind) && footholds(s).length && ++s.waited > 15) { s.stage++; s.waited = 0; }
      break;
    }
  }
  if (s.stage >= stages.length) { s.finished = true; return; }
  const op = s.op;
  if (!op) return;
  if (op.left > 0 && --op.left > 0) return;
  if (op.kind !== 'steal') { complete(s, op); s.op = null; return; }
  const d = s.devices.get(op.target)!;
  if (op.left === 0) { red(s, 'steal', op); raise(s, 'transfer', op.target, { address: insider(s) ? undefined : s.address }); op.left = -1; }
  op.left--;
  if (-op.left % 20 === 0) raise(s, 'transfer', op.target, { address: insider(s) ? undefined : s.address });
  const share = Math.min(1 - d.stolen, 0.012 * (0.6 + 0.4 * pace));
  d.stolen += share;
  s.harm += d.spec.value * share;
  s.progressAt = s.t;
  if (d.stolen >= 1) { red(s, 'stolen', op); s.op = null; s.stage++; }
}

// ---- What the defenders do ----

function judge(s: State, job: Order, judgement: Judgement, reason: string): void {
  s.log.push({ t: s.t, side: 'blue', what: job.do, on: job.on, judgement, reason, action: job.action });
  if (s.detectedAt < 0 && s.startedAt >= 0 && FOUND.has(reason)) s.detectedAt = s.t;
}
/** Only these show that the attack itself was found. Good housekeeping does not. */
const FOUND = new Set(['right-real', 'found', 'cut', 'account-cut', 'line-cut', 'removed', 'backdoor-left', 'rebuilt', 'evidence-lost', 'kept', 'key-changed', 'way-closed', 'filtered']);
type Order = { do: ActionKind; on: string; action: number };

const DEVICE_ACTIONS = new Set<ActionKind>(['inspect', 'isolate', 'release', 'patch', 'remove', 'rebuild', 'evidence', 'restore']);
const USER_ACTIONS = new Set<ActionKind>(['disable', 'enable', 'reset', 'mfa']);
const ALERT_ACTIONS = new Set<ActionKind>(['investigate', 'real', 'false']);

/** Whether an order makes sense right now. The page uses it to offer only orders that work. */
export function allowed(s: State, what: ActionKind, on: string): boolean {
  if (s.jobs.some((j) => j.do === what && j.on === on)) return false;
  if (DEVICE_ACTIONS.has(what)) {
    const d = s.devices.get(on);
    if (!d) return false;
    if (what === 'isolate') return !d.isolated;
    if (what === 'release') return d.isolated;
    if (what === 'evidence') return !d.evidence;
    if (what === 'restore') return d.encrypted && hasBackup(s);
    if (what === 'patch') return !d.patched;
    return true;
  }
  if (USER_ACTIONS.has(what)) {
    const u = s.users.get(on);
    return !!u && (what === 'disable' ? !u.disabled : what === 'enable' ? u.disabled : what === 'mfa' ? !u.mfa : true);
  }
  if (ALERT_ACTIONS.has(what)) {
    const a = s.alerts.find((x) => x.id === on);
    return !!a && !a.verdict && (what !== 'investigate' || !a.opened);
  }
  switch (what) {
    case 'block': return s.knownAddresses.has(+on) && !s.blocked.has(+on);
    case 'close': return !s.closed.has(on) && s.exercise.lab.rules.some(([a, b]) => `${a}>${b}` === on);
    case 'open': return s.closed.has(on);
    case 'filter': return s.flood !== null;
    case 'protect': return !s.backupSafe && s.exercise.lab.devices.some((d) => d.kind === 'backup');
    case 'notify': return s.notified < 0;
  }
  return false;
}
export const hasBackup = (s: State) => s.exercise.lab.devices.some((d) => d.kind === 'backup') && (s.backupSafe || !s.backupGone);

/** Gives an order. Returns false when it is not possible. */
export function order(s: State, what: ActionKind, on: string): boolean {
  if (!allowed(s, what, on)) return false;
  const action = s.actions.push({ t: s.t, do: what, on }) - 1;
  const job = { action, do: what, on, left: TIME[what], total: TIME[what], started: false };
  if (job.total) s.jobs.push(job); else finish(s, job);
  return true;
}

function work(s: State): void {
  for (const job of s.jobs.slice(0, TEAM)) {
    if (!job.started) {
      job.started = true;
      const d = s.devices.get(job.on);
      if (d && ['patch', 'remove', 'rebuild', 'restore'].includes(job.do)) d.busy = true;
    }
    if (--job.left <= 0) finish(s, job);
  }
  s.jobs = s.jobs.filter((j) => j.left > 0);
}

function finish(s: State, job: Order): void {
  const say = (j: Judgement, reason: string) => judge(s, job, j, reason);
  const alert = s.alerts.find((a) => a.id === job.on);
  if (alert) {
    if (job.do === 'investigate') {
      alert.opened = true;
      if (alert.real) {
        const d = s.devices.get(alert.device)!;
        if (d.owned) d.seen = 'bad';
        if (alert.from && s.devices.get(alert.from)?.owned) s.devices.get(alert.from)!.seen = 'bad';
        if (alert.user && s.users.get(alert.user)!.stolen) s.users.get(alert.user)!.seen = true;
        if (alert.address) s.knownAddresses.add(alert.address);
        if (alert.kind === 'credentials') for (const u of s.users.values()) if (u.stolen && (u.spec.device === alert.device || u.spec.access.includes(alert.device))) u.seen = true;
      }
      return;
    }
    alert.verdict = job.do as 'real' | 'false';
    const right = alert.real === (job.do === 'real');
    say(right ? 'good' : 'bad', right ? (alert.real ? 'right-real' : 'right-false') : alert.real ? 'missed' : 'scared');
    return;
  }
  const d = s.devices.get(job.on);
  if (d) {
    const infected = d.owned || d.backdoor;
    switch (job.do) {
      case 'inspect': d.seen = infected ? 'bad' : 'clean'; return say(infected ? 'good' : 'neutral', infected ? 'found' : 'nothing');
      case 'isolate': d.isolated = true; return say(infected ? 'good' : 'bad', infected ? 'cut' : 'healthy');
      case 'release': d.isolated = false; return say(infected ? 'bad' : 'good', infected ? 'released-sick' : 'back');
      case 'patch': {
        d.busy = false; d.patched = true;
        const near = reach(s, OUTSIDE, d.spec.zone) || [...s.devices.values()].some((x) => x.owned && reach(s, x.spec.zone, d.spec.zone));
        return say(near ? 'good' : 'neutral', near ? 'gap-closed' : 'gap-far');
      }
      case 'evidence': d.evidence = infected; return say(infected ? 'good' : 'neutral', infected ? 'kept' : 'nothing');
      case 'remove': {
        d.busy = false;
        const left = d.backdoor;
        d.owned = false; d.returnAt = s.t + 10; d.seen = null; d.tampered = false;
        return say(!infected || left ? 'bad' : 'good', !infected ? 'healthy' : left ? 'backdoor-left' : 'removed');
      }
      case 'rebuild':
        d.busy = false; d.owned = false; d.backdoor = false; d.dumped = false; d.seen = 'clean'; d.tampered = false;
        return say(!infected ? 'bad' : d.evidence ? 'good' : 'neutral', !infected ? 'healthy' : d.evidence ? 'rebuilt' : 'evidence-lost');
      case 'restore':
        d.busy = false;
        if (!hasBackup(s)) return say('bad', 'no-backup');
        d.encrypted = false;
        return say(infected ? 'bad' : 'good', infected ? 'restored-sick' : 'restored');
    }
  }
  const u = s.users.get(job.on);
  if (u) {
    switch (job.do) {
      case 'disable': u.disabled = true; return say(u.stolen ? 'good' : 'bad', u.stolen ? 'account-cut' : 'account-fine');
      case 'enable': u.disabled = false; return say(u.stolen ? 'bad' : 'good', u.stolen ? 'enabled-stolen' : 'account-back');
      case 'mfa': u.mfa = true; return say(u.stolen ? 'good' : 'neutral', u.stolen ? 'mfa-stops' : 'mfa');
      case 'reset': {
        if (insider(s) && u.spec.id === s.entryUser) return say('bad', 'insider-reset');
        const early = u.stolen && s.devices.get(u.spec.device)?.owned;
        const was = u.stolen;
        u.stolen = false; u.seen = false;
        if (early) u.stolenAgainAt = s.t + 6;
        return say(early ? 'bad' : was ? 'good' : 'neutral', early ? 'stolen-again' : was ? 'key-changed' : 'not-stolen');
      }
    }
  }
  switch (job.do) {
    case 'block': {
      const live = +job.on === s.address;
      s.blocked.add(+job.on); s.newAddressAt = -1;
      return say(live ? 'good' : 'neutral', live ? 'line-cut' : 'old-address');
    }
    case 'close': {
      s.closed.add(job.on);
      const [from] = job.on.split('>');
      const used = from === OUTSIDE ? s.entries > 0 && !insider(s) : [...s.devices.values()].some((x) => x.owned && x.spec.zone === from);
      return say(used ? 'good' : 'neutral', used ? 'way-closed' : 'way-unused');
    }
    case 'open': s.closed.delete(job.on); return say('neutral', 'way-open');
    case 'filter': s.flood = null; return say('good', 'filtered');
    case 'protect': s.backupSafe = !s.backupGone; return say(s.backupGone ? 'bad' : 'good', s.backupGone ? 'backup-late' : 'backup-safe');
    case 'notify': {
      s.notified = s.t;
      const serious = [...s.devices.values()].some((x) => x.stolen > 0 || x.encrypted || x.tampered);
      return say(serious ? 'good' : 'neutral', serious ? 'told' : 'told-early');
    }
  }
}

// ---- The clock ----

function count(s: State): void {
  for (const d of s.devices.values()) {
    if (d.encrypted) s.harm += d.spec.value * 0.002;
    else if (d.isolated || d.busy) s.cost += d.spec.value * 0.0012;
    if (d.tampered) s.harm += d.spec.value * 0.006;
  }
  if (s.flood) s.harm += (s.devices.get(s.flood)?.spec.value ?? 0) * 0.005;
  for (const u of s.users.values()) if (u.disabled) s.cost += 0.05;
  for (const way of s.closed) {
    const to = way.split('>')[1];
    for (const d of s.devices.values()) if (d.spec.zone === to) s.cost += d.spec.value * 0.0003;
  }
  if (s.t === s.exercise.scenario.length) {
    // What is still locked at the end and has no copy is gone for good.
    for (const d of s.devices.values()) if (d.encrypted && !hasBackup(s)) s.harm += d.spec.value * 0.4;
  }
  s.harmLine.push(s.harm);
  s.costLine.push(s.cost);
}

/** One simulated minute. */
export function step(s: State): void {
  if (over(s)) return;
  s.t++;
  work(s);
  attack(s);
  const due = s.coming.filter((a) => a.t <= s.t).sort((a, b) => a.t - b.t);
  s.coming = s.coming.filter((a) => a.t > s.t);
  s.alerts.push(...due.map((a) => ({ ...a, t: s.t })));
  count(s);
}
export const over = (s: State) => s.t >= s.exercise.scenario.length;

/** Plays a whole exercise with a list of orders. The same input always gives the same result. */
export function play(exercise: Exercise, actions: Action[] = [], until = exercise.scenario.length): State {
  const s = create(exercise);
  let i = 0;
  while (true) {
    while (i < actions.length && actions[i].t <= s.t) { order(s, actions[i].do, actions[i].on); i++; }
    if (s.t >= until || over(s)) return s;
    step(s);
  }
}

/** Whether an attack got through. Locking the files of a large network can still be going on when the time is over. */
export const succeeded = (s: State) => s.harm > 0 && (s.finished || s.exercise.scenario.stages[s.stage]?.kind === 'encrypt');
