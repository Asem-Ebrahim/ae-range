import { roll } from './rng.ts';
import { play, succeeded } from './sim.ts';
import type { Device, DeviceKind, Exercise, Lab, Scenario, Stage, Task, User, Zone, ZoneKind } from './types.ts';

export const SECTORS = ['shop', 'school', 'clinic', 'factory', 'bank'] as const;
export type Sector = (typeof SECTORS)[number];
export const PEOPLE = ['Sara', 'Omar', 'Lina', 'Khalid', 'Noura', 'Yousef', 'Huda', 'Faisal', 'Maha', 'Tariq', 'Reem', 'Sami', 'Dana', 'Nasser', 'Amal', 'Ziad', 'Hind', 'Majed'];

type Part = [ZoneKind, DeviceKind, string, number];
const PLANS: Record<Sector, Part[]> = {
  shop: [['public', 'web', 'online-shop', 220], ['public', 'mail', 'mail', 70], ['servers', 'database', 'orders-db', 420], ['servers', 'files', 'documents', 120], ['servers', 'identity', 'accounts', 180], ['servers', 'backup', 'backup', 90]],
  school: [['public', 'web', 'school-site', 80], ['public', 'mail', 'mail', 80], ['servers', 'files', 'exam-files', 240], ['servers', 'database', 'student-records', 300], ['servers', 'identity', 'accounts', 150], ['servers', 'backup', 'backup', 70]],
  clinic: [['public', 'web', 'booking', 130], ['public', 'mail', 'mail', 90], ['servers', 'database', 'patient-records', 520], ['servers', 'files', 'x-rays', 260], ['servers', 'identity', 'accounts', 200], ['servers', 'backup', 'backup', 110]],
  factory: [['public', 'web', 'company-site', 70], ['public', 'mail', 'mail', 80], ['servers', 'files', 'drawings', 260], ['servers', 'identity', 'accounts', 160], ['servers', 'backup', 'backup', 90], ['plant', 'controller', 'press-line', 480], ['plant', 'controller', 'paint-line', 380], ['plant', 'camera', 'plant-camera', 15]],
  bank: [['public', 'web', 'online-banking', 420], ['public', 'mail', 'mail', 120], ['servers', 'database', 'customer-db', 780], ['servers', 'files', 'contracts', 340], ['servers', 'identity', 'accounts', 300], ['servers', 'backup', 'backup', 160]],
};
const ZONE_NAMES: Record<ZoneKind, string> = { public: 'Public services', office: 'Office', servers: 'Server room', plant: 'Production', guests: 'Guests' };

export interface Wish { sector: Sector; people: number; /** 0 neglected, 1 usual, 2 well kept */ care: number; seed: number }

export function network({ sector, people, care, seed }: Wish): Lab {
  const chance = (name: string, odds: number[]) => roll(seed, name) < odds[care];
  const plan = PLANS[sector];
  const kinds: ZoneKind[] = ['public', 'office', 'servers', ...(sector === 'factory' ? ['plant' as const] : []), ...(people >= 6 && sector !== 'factory' ? ['guests' as const] : [])];
  const zones: Zone[] = kinds.map((kind) => ({ id: kind, kind, name: ZONE_NAMES[kind] }));
  const make = (zone: string, kind: DeviceKind, name: string, value: number): Device =>
    ({ id: name, name, zone, kind, value, patched: !chance(`gap-${name}`, [0.6, 0.35, 0.12]), watched: chance(`watch-${name}`, [0.45, 0.75, 1]) });
  const devices = plan.map(([zone, kind, name, value]) => make(zone, kind, name, value));
  if (kinds.includes('guests')) devices.push(make('guests', 'camera', 'lobby-camera', 10));
  const servers = devices.filter((d) => ['files', 'database', 'identity', 'mail', 'controller'].includes(d.kind));
  const start = Math.floor(roll(seed, 'names') * PEOPLE.length);
  const users: User[] = [];
  for (let i = 0; i < people; i++) {
    const name = `${PEOPLE[(start + i) % PEOPLE.length]}${i >= PEOPLE.length ? ` ${1 + Math.floor(i / PEOPLE.length)}` : ''}`;
    const id = name.toLowerCase().replace(' ', '');
    const admin = i === 0 || (i === 7 && care < 2);
    devices.push(make('office', 'computer', `pc-${id}`, 12 + Math.floor(roll(seed, `value-${id}`) * 10)));
    const access = servers.filter((d) => d.kind === 'mail' || roll(seed, `access-${id}-${d.id}`) < (d.kind === 'files' ? 0.6 : d.kind === 'identity' ? 0 : 0.25)).map((d) => d.id);
    users.push({ id, name, admin, device: `pc-${id}`, careful: chance(`care-${id}`, [0.3, 0.55, 0.8]), mfa: chance(`mfa-${id}`, [0.05, 0.35, 0.8]), access });
  }
  // The usual mistake: an administrator once signed in on somebody else's computer.
  if (care < 2) for (const a of users.filter((u) => u.admin)) for (const u of users) if (!u.admin && roll(seed, `admin-was-here-${u.id}`) < (care ? 0.35 : 0.6)) a.access.push(u.device);
  const rules: [string, string][] = [['internet', 'public'], ['public', 'servers'], ['office', 'public'], ['office', 'servers']];
  if (kinds.includes('plant')) rules.push(['servers', 'plant'], ...(care < 2 ? [['office', 'plant'] as [string, string]] : []));
  if (kinds.includes('guests')) rules.push(['guests', 'public'], ...(care === 0 ? [['guests', 'office'] as [string, string]] : []));
  return { name: sector, zones, devices, users, rules };
}

/**
 * Puts a new network under an existing attack. Goals that the new network does not have move to its most valuable part,
 * and out of 30 networks the first one is taken in which the attack gets through.
 */
export function regenerate(e: Exercise, wish: Wish): Exercise {
  let best: Exercise | null = null, most = -1;
  for (let i = 0; i < 30; i++) {
    const seed = (wish.seed + i * 7919) % 2 ** 31;
    const lab = network({ ...wish, seed });
    const crown = [...lab.devices].sort((a, b) => b.value - a.value)[0].kind;
    const fit = (kind?: DeviceKind) => (kind && !lab.devices.some((d) => d.kind === kind) ? crown : kind);
    const x: Exercise = {
      version: 1, seed, lab,
      scenario: {
        ...e.scenario,
        stages: e.scenario.stages.map((y) => (y.to ? { ...y, to: fit(y.to) } : y)),
        tasks: e.scenario.tasks.map((y) => (y.device ? { ...y, device: fit(y.device) } : y)),
      },
    };
    const s = play(x);
    if (succeeded(s)) return x;
    if (s.harm > most) { most = s.harm; best = x; }
  }
  return best!;
}

/** Changes to a generated network, so that a prepared exercise teaches one certain thing. */
function shape(lab: Lab, change: { gaps?: string[]; safe?: string[]; trusting?: string[]; careful?: string[]; watched?: string[]; admins?: Record<string, string[]>; noMfa?: string[] }): Lab {
  for (const d of lab.devices) {
    if (change.gaps?.includes(d.name)) d.patched = false;
    if (change.safe?.includes(d.name)) d.patched = true;
    if (change.watched?.includes(d.name)) d.watched = true;
  }
  for (const u of lab.users) {
    if (change.trusting?.includes(u.name)) u.careful = false;
    if (change.careful?.includes(u.name)) u.careful = true;
    if (change.noMfa?.includes(u.name)) u.mfa = false;
    if (change.admins?.[u.name]) u.access.push(...change.admins[u.name]);
  }
  return lab;
}

export interface Prepared { id: string; level: 1 | 2 | 3; sector: Sector; exercise: Exercise }
const s = (kind: Stage['kind'], to?: DeviceKind): Stage => (to ? { kind, to } : { kind });
const scenario = (id: string, stages: Stage[], tasks: Task[], [pace, stealth, noise, length]: number[]): Scenario => ({ name: id, brief: id, stages, tasks, pace, stealth, noise, length });

export function exercises(): Prepared[] {
  const list: [string, 1 | 2 | 3, Wish, Parameters<typeof shape>[1], Scenario][] = [
    ['invoice', 1, { sector: 'school', people: 4, care: 1, seed: 11 }, { gaps: ['exam-files'], safe: ['student-records', 'mail', 'school-site'] },
      scenario('invoice', [s('phish'), s('scan'), s('spread', 'files'), s('steal')], [{ kind: 'detect', within: 20 }, { kind: 'protect', device: 'files' }, { kind: 'evidence' }, { kind: 'clean' }], [1, 0, 1, 180])],
    ['open-door', 1, { sector: 'shop', people: 5, care: 1, seed: 23 }, { gaps: ['online-shop', 'orders-db'], watched: ['online-shop'] },
      scenario('open-door', [s('exploit'), s('persist'), s('scan'), s('spread', 'database'), s('steal')], [{ kind: 'detect', within: 20 }, { kind: 'protect', device: 'database' }, { kind: 'online' }, { kind: 'clean' }], [2, 0, 1, 200])],
    ['locked', 2, { sector: 'clinic', people: 6, care: 1, seed: 5 }, { gaps: ['accounts', 'backup'] },
      scenario('locked', [s('phish'), s('persist'), s('scan'), s('dump'), s('spread', 'identity'), s('wipe'), s('encrypt')], [{ kind: 'detect', within: 25 }, { kind: 'protect', device: 'database' }, { kind: 'contain', within: 60 }, { kind: 'notify' }, { kind: 'clean' }], [2, 1, 2, 240])],
    ['reused', 2, { sector: 'shop', people: 7, care: 1, seed: 42 }, { gaps: ['documents'] },
      scenario('reused', [s('password'), s('dump'), s('spread', 'mail'), s('persist'), s('spread', 'database'), s('steal')], [{ kind: 'detect', within: 25 }, { kind: 'protect', device: 'database' }, { kind: 'online' }, { kind: 'evidence' }], [2, 1, 2, 220])],
    ['colleague', 2, { sector: 'bank', people: 7, care: 2, seed: 8 }, { gaps: ['contracts'] },
      scenario('colleague', [s('insider'), s('scan'), s('spread', 'files'), s('steal')], [{ kind: 'detect', within: 30 }, { kind: 'protect', device: 'files' }, { kind: 'evidence' }, { kind: 'notify' }], [1, 2, 3, 240])],
    ['smoke', 3, { sector: 'bank', people: 8, care: 1, seed: 31 }, { gaps: ['customer-db'], safe: ['online-banking'], trusting: ['Huda'], noMfa: ['Huda'] },
      scenario('smoke', [s('flood'), s('password'), s('persist'), s('dump'), s('spread', 'database'), s('steal')], [{ kind: 'detect', within: 15 }, { kind: 'protect', device: 'database' }, { kind: 'contain', within: 60 }, { kind: 'online' }], [3, 1, 3, 240])],
    ['line', 3, { sector: 'factory', people: 7, care: 1, seed: 17 }, { gaps: ['press-line', 'paint-line'] },
      scenario('line', [s('update'), s('persist'), s('scan'), s('spread', 'controller'), s('persist'), s('tamper'), s('wipe'), s('encrypt')], [{ kind: 'detect', within: 20 }, { kind: 'protect', device: 'controller' }, { kind: 'evidence' }, { kind: 'clean' }], [2, 2, 2, 240])],
  ];
  return list.map(([id, level, wish, change, sc]) => ({ id, level, sector: wish.sector, exercise: { version: 1, lab: shape(network(wish), change), scenario: sc, seed: wish.seed } }));
}
