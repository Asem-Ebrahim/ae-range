import { play } from './sim.ts';
import type { Action, EntryKind, Exercise, State, Task } from './types.ts';

export interface Answers { entry?: EntryKind; device?: string; data?: boolean }
export interface Decision { action: Action; index: number; worth: number; judgement: 'good' | 'neutral' | 'bad'; reason: string; doneAt: number }
export interface Report {
  score: number;
  parts: { damage: number; speed: number; decisions: number; finish: number };
  /** Damage by the attacker without any defence, with this defence, and the price of the defence itself. */
  without: number; harm: number; cost: number; prevented: number;
  detect: number | null; contain: number | null; startedAt: number;
  good: number; bad: number; alertsRight: number; alertsWrong: number; alertsOpen: number;
  tasks: { task: Task; done: boolean }[];
  answers: { entry: boolean; device: boolean; data: boolean };
  truth: Required<Answers>;
  decisions: Decision[];
  state: State; idle: State;
}
export const PARTS = { damage: 40, speed: 20, decisions: 25, finish: 15 } as const;

const total = (s: State) => s.harm + s.cost;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const isEntry = (k: string): k is EntryKind => ['phish', 'exploit', 'password', 'insider', 'update'].includes(k);

/** Whether the attacker was stopped by the defenders, and the last minute in which the attacker got further. */
export function contained(s: State): number | null {
  const open = s.finished || s.flood !== null || s.detectedAt < 0 || s.t - s.progressAt < 15;
  return open ? null : Math.max(s.progressAt, s.detectedAt) - s.startedAt;
}

export function report(exercise: Exercise, actions: Action[], answers: Answers = {}): Report {
  const state = play(exercise, actions);
  const idle = play(exercise);
  const devices = [...state.devices.values()];
  const detect = state.detectedAt < 0 || state.startedAt < 0 ? null : state.detectedAt - state.startedAt;
  const contain = state.startedAt < 0 ? null : contained(state);

  // What each decision was worth: play the same attack again without it.
  const decisions = state.log.filter((e) => e.side === 'blue' && e.action !== undefined).map((e): Decision => {
    const action = state.actions[e.action!];
    const verdict = action.do === 'real' || action.do === 'false';
    const worth = verdict ? 0 : total(play(exercise, state.actions.filter((_, i) => i !== e.action))) - total(state);
    return { action, index: e.action!, worth, judgement: e.judgement!, reason: e.reason!, doneAt: e.t };
  });
  const good = decisions.filter((d) => d.judgement === 'good').length;
  const bad = decisions.filter((d) => d.judgement === 'bad').length;
  const precision = good + bad ? (good / (good + bad)) * Math.min(1, good / 5) : 0;

  const truth = {
    entry: exercise.scenario.stages.map((x) => x.kind).find(isEntry) ?? 'phish',
    device: state.entryDevice || idle.entryDevice,
    data: devices.some((d) => d.stolen > 0),
  };
  const right = { entry: answers.entry === truth.entry, device: answers.device === truth.device, data: answers.data === truth.data };
  const clean = !devices.some((d) => d.owned || d.backdoor) && state.actions.length > 0;
  const hit = devices.some((d) => d.stolen > 0 || d.encrypted || d.tampered) || state.log.some((e) => ['encrypt', 'tamper'].includes(e.what));
  const value = exercise.lab.devices.reduce((a, d) => a + d.value, 0);
  const evidence = devices.some((d) => d.evidence);
  const done = (t: Task): boolean => {
    switch (t.kind) {
      case 'detect': return detect !== null && detect <= t.within!;
      case 'contain': return contain !== null && contain <= t.within!;
      case 'protect': return !devices.some((d) => d.spec.kind === t.device && d.stolen > 0) && !state.log.some((e) => ['encrypt', 'tamper'].includes(e.what) && state.devices.get(e.on)?.spec.kind === t.device);
      case 'clean': return clean;
      case 'evidence': return evidence;
      case 'online': return state.cost < value * 0.04 && state.actions.length > 0;
      case 'notify': return hit ? state.notified >= 0 : state.actions.length > 0;
    }
  };

  const prevented = idle.harm > 0 ? clamp((idle.harm - total(state)) / idle.harm) : 0;
  const speed = state.startedAt < 0
    ? PARTS.speed * precision
    : (detect === null ? 0 : 8 * clamp(1 - (detect - 8) / 72)) + (contain === null ? 0 : 12 * clamp(1 - (contain - 20) / 120));
  const parts = {
    damage: PARTS.damage * prevented,
    speed,
    decisions: PARTS.decisions * precision,
    finish: (clean && contain !== null ? 5 : 0) + (evidence ? 2 : 0) + (hit && state.notified >= 0 ? 2 : !hit && state.actions.length ? 2 : 0)
      + (state.actions.length ? 2 * (+right.entry + +right.device + +right.data) : 0),
  };
  const judged = state.alerts.filter((a) => a.verdict);
  const alertsRight = judged.filter((a) => a.real === (a.verdict === 'real')).length;
  return {
    score: Math.round(parts.damage + parts.speed + parts.decisions + parts.finish), parts,
    without: idle.harm, harm: state.harm, cost: state.cost, prevented,
    detect, contain, startedAt: state.startedAt, good, bad,
    alertsRight, alertsWrong: judged.length - alertsRight, alertsOpen: state.alerts.length - judged.length,
    tasks: exercise.scenario.tasks.map((task) => ({ task, done: done(task) })), answers: right, truth, decisions, state, idle,
  };
}

/** The same run with one decision taken earlier or later. Tells what the minutes were worth. */
export function shifted(exercise: Exercise, actions: Action[], index: number, minutes: number): number {
  const moved = actions.map((a, i) => (i === index ? { ...a, t: Math.max(0, a.t + minutes) } : a)).sort((a, b) => a.t - b.t);
  return total(play(exercise, moved));
}
