import { DEVICES, ENTRIES, OUTSIDE, STAGES, ZONES } from './catalog.ts';
import type { Exercise } from './types.ts';

/** Problems are reported as a key and the name of the thing, so that the page can say them in both languages. */
export type Problem = { key: string; on?: string };
export const LIMITS = { zones: 8, devices: 60, users: 60, stages: 16, bytes: 200_000 };

const text = (x: unknown, max = 60): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const number = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const object = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const ID = /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,59}$/u;

/** Checks a file from outside and copies only the known fields. Throws the first Problem it finds. */
export function read(input: unknown): Exercise {
  const fail = (key: string, on?: string): never => { throw { key, on } satisfies Problem; };
  const list = (x: unknown, max: number, name: string): Record<string, unknown>[] => (Array.isArray(x) && x.length <= max && x.every(object) ? x : fail('list', name));
  if (!object(input) || input.version !== 1 || !object(input.lab) || !object(input.scenario)) return fail('format');
  const { lab, scenario } = input;
  const ids = new Set<string>();
  const id = (x: unknown): string => {
    if (typeof x !== 'string' || !ID.test(x) || x === OUTSIDE) return fail('id', String(x).slice(0, 60));
    return ids.has(x) ? fail('twice', x) : (ids.add(x), x);
  };
  const name = (x: unknown) => (text(x) ? x : fail('name'));
  const one = <T>(x: unknown, all: readonly T[], what: string): T => (all.includes(x as T) ? (x as T) : fail('choice', what));

  const zones = list(lab.zones, LIMITS.zones, 'zones').map((z) => ({ id: id(z.id), name: name(z.name), kind: one(z.kind, ZONES, 'zone') }));
  const zoneIds = new Set(zones.map((z) => z.id));
  const devices = list(lab.devices, LIMITS.devices, 'devices').map((d) => ({
    id: id(d.id), name: name(d.name), zone: zoneIds.has(d.zone as string) ? (d.zone as string) : fail('zone', String(d.name)), kind: one(d.kind, DEVICES, 'device'),
    value: number(d.value, 0, 1e6) ? (d.value as number) : fail('value', String(d.name)), patched: d.patched === true, watched: d.watched === true,
  }));
  const deviceIds = new Set(devices.map((d) => d.id));
  const users = list(lab.users, LIMITS.users, 'users').map((u) => ({
    id: id(u.id), name: name(u.name), admin: u.admin === true, device: deviceIds.has(u.device as string) ? (u.device as string) : fail('device', String(u.name)),
    careful: u.careful === true, mfa: u.mfa === true, access: Array.isArray(u.access) ? [...new Set(u.access.filter((x): x is string => deviceIds.has(x)))] : [],
  }));
  if (!Array.isArray(lab.rules) || lab.rules.length > 80) fail('list', 'rules');
  const rules = (lab.rules as unknown[]).filter((r): r is [string, string] => Array.isArray(r) && r.length === 2 && (r[0] === OUTSIDE || zoneIds.has(r[0])) && zoneIds.has(r[1])).map(([a, b]): [string, string] => [a, b]);

  const stages = list(scenario.stages, LIMITS.stages, 'stages').map((x) => ({ kind: one(x.kind, STAGES, 'stage'), ...(x.to === undefined ? {} : { to: one(x.to, DEVICES, 'device') }) }));
  const tasks = list(scenario.tasks, 10, 'tasks').map((x) => ({
    kind: one(x.kind, ['detect', 'protect', 'contain', 'clean', 'evidence', 'online', 'notify'] as const, 'task'),
    ...(x.device === undefined ? {} : { device: one(x.device, DEVICES, 'device') }), ...(number(x.within, 1, 1000) ? { within: x.within as number } : {}),
  }));
  for (const t of tasks) if ((t.kind === 'protect' && !t.device) || (['detect', 'contain'].includes(t.kind) && !t.within)) fail('choice', 'task');
  const whole = (x: unknown, min: number, max: number, what: string) => (number(x, min, max) && Number.isInteger(x) ? (x as number) : fail('range', what));
  const result: Exercise = {
    version: 1, seed: whole(input.seed, 0, 2 ** 31, 'seed'),
    lab: { name: name(lab.name), zones, devices, users, rules },
    scenario: {
      name: name(scenario.name), brief: typeof scenario.brief === 'string' ? scenario.brief.slice(0, 1000) : '', stages, tasks,
      pace: whole(scenario.pace, 1, 3, 'pace'), stealth: whole(scenario.stealth, 0, 3, 'stealth'), noise: whole(scenario.noise, 0, 3, 'noise'), length: whole(scenario.length, 60, 600, 'length'),
    },
  };
  const problem = playable(result);
  return problem ? fail(problem.key, problem.on) : result;
}

/** Why an exercise that is well formed still cannot be played. */
export function playable({ lab, scenario }: Exercise): Problem | null {
  if (!lab.devices.length) return { key: 'no-devices' };
  if (!lab.users.length) return { key: 'no-users' };
  const [first, second] = scenario.stages;
  const entry = first?.kind === 'flood' ? second : first;
  if (!first || (entry && !(ENTRIES as string[]).includes(entry.kind))) return { key: 'no-entry' };
  if (scenario.stages.filter((x) => (ENTRIES as string[]).includes(x.kind)).length > 1) return { key: 'two-entries' };
  return null;
}
