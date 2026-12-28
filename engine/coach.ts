import { allowed } from './sim.ts';
import type { ActionKind, State } from './types.ts';

export interface Advice { hint: string; on: string; do?: ActionKind }

/**
 * What an experienced defender would do now, most urgent first.
 * It only looks at what the student can see too, so a hint never gives away a secret.
 */
export function advice(s: State): Advice[] {
  const list: Advice[] = [];
  const add = (what: ActionKind, on: string) => { if (allowed(s, what, on)) list.push({ hint: what, on, do: what }); };
  for (const x of s.knownAddresses) add('block', String(x));
  const inside = s.alerts.some((a) => a.opened && a.fact === 'login.insider');
  for (const u of s.users.values()) if (u.seen && inside && !u.disabled) add('disable', u.spec.id);
  for (const d of s.devices.values()) if (d.seen === 'bad') add('isolate', d.spec.id);
  for (const a of s.alerts) if (a.opened && !a.verdict) list.push({ hint: 'judge', on: a.id });
  if (s.flood) add('filter', 'net');
  for (const a of [...s.alerts].sort((x, y) => y.level - x.level)) if (!a.opened && !a.verdict) add('investigate', a.id);
  if (s.alerts.some((a) => a.verdict === 'real')) add('protect', 'net');
  for (const d of s.devices.values()) {
    const id = d.spec.id;
    if (d.seen === 'bad' && d.isolated) add(d.evidence ? 'rebuild' : 'evidence', id);
    if (d.seen === 'clean') {
      if (d.encrypted) { add('restore', id); add('notify', 'net'); }
      if (d.isolated) add(d.patched ? 'release' : 'patch', id);
    }
  }
  for (const u of s.users.values()) if (u.seen && !inside && s.devices.get(u.spec.device)?.seen !== 'bad') add('reset', u.spec.id);
  return list.filter((a) => a.hint !== 'evidence' && a.hint !== 'rebuild' || !s.jobs.some((j) => j.on === a.on));
}
