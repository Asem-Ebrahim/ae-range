import { advice } from '../engine/coach.ts';
import { create, order, over, step } from '../engine/sim.ts';
import type { Action, Exercise } from '../engine/types.ts';

/** Cuts off everything in the first minute, without looking. */
export const panic = (e: Exercise): Action[] => [
  ...e.lab.devices.map((d): Action => ({ t: 0, do: 'isolate', on: d.id })),
  ...e.lab.users.map((u): Action => ({ t: 0, do: 'disable', on: u.id })),
];

/** Follows the hints of the coach and judges alerts by what the investigation says. `delay` makes them start late. */
export function bot(e: Exercise, delay = 0): Action[] {
  const s = create(e);
  while (!over(s)) {
    if (s.t >= delay) {
      for (const a of advice(s)) {
        if (a.hint === 'judge') { const x = s.alerts.find((y) => y.id === a.on)!; order(s, x.fact.endsWith('.false') ? 'false' : 'real', a.on); }
        else if (a.do && s.jobs.length < 4) order(s, a.do, a.on);
      }
    }
    step(s);
  }
  return s.actions;
}
