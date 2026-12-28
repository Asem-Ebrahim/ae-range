export type DeviceKind = 'web' | 'mail' | 'files' | 'database' | 'identity' | 'backup' | 'computer' | 'camera' | 'controller';
export type ZoneKind = 'public' | 'office' | 'servers' | 'plant' | 'guests';

export interface Zone { id: string; name: string; kind: ZoneKind }
export interface Device {
  id: string; name: string; zone: string; kind: DeviceKind;
  /** What losing this device costs, in thousands. */
  value: number;
  patched: boolean;
  /** Reports what happens on it. Without this, alerts are rare and late. */
  watched: boolean;
}
export interface User {
  id: string; name: string; admin: boolean;
  /** The computer this person works on. */
  device: string;
  /** Does not open suspicious mail and does not reuse passwords. */
  careful: boolean;
  mfa: boolean;
  /** Other devices this account signs in to. Its password can be stolen there. */
  access: string[];
}
export interface Lab {
  name: string; zones: Zone[]; devices: Device[]; users: User[];
  /** Allowed traffic between zones. "internet" is the outside. */
  rules: [string, string][];
}

export type EntryKind = 'phish' | 'exploit' | 'password' | 'insider' | 'update';
export type StageKind = EntryKind | 'scan' | 'dump' | 'persist' | 'spread' | 'wipe' | 'steal' | 'encrypt' | 'tamper' | 'flood';
export interface Stage { kind: StageKind; to?: DeviceKind }
export type TaskKind = 'detect' | 'protect' | 'contain' | 'clean' | 'evidence' | 'online' | 'notify';
export interface Task { kind: TaskKind; device?: DeviceKind; within?: number }
export interface Scenario {
  name: string; brief: string; stages: Stage[]; tasks: Task[];
  /** 1 slow, 2 normal, 3 fast */
  pace: number;
  /** 0 loud to 3 quiet */
  stealth: number;
  /** 0 none to 3 many harmless alerts */
  noise: number;
  /** Simulated minutes */
  length: number;
}
export interface Exercise { version: 1; lab: Lab; scenario: Scenario; seed: number }

export type ActionKind =
  | 'investigate' | 'real' | 'false' | 'inspect' | 'isolate' | 'release' | 'disable' | 'enable' | 'reset' | 'mfa'
  | 'block' | 'patch' | 'remove' | 'rebuild' | 'evidence' | 'restore' | 'protect' | 'close' | 'open' | 'filter' | 'notify';
export interface Action { t: number; do: ActionKind; on: string }

export type AlertKind =
  | 'mail' | 'web' | 'login' | 'task' | 'scan' | 'credentials' | 'remote' | 'beacon' | 'backup' | 'transfer' | 'locked' | 'process' | 'flood';
export interface Alert {
  id: string; t: number; kind: AlertKind; level: 1 | 2 | 3; device: string; user?: string; from?: string;
  /** Ground truth. The page shows it only after the exercise. */
  real: boolean;
  fact: string; address?: number;
  opened: boolean; verdict?: 'real' | 'false';
}
export type Judgement = 'good' | 'neutral' | 'bad';
export interface Entry {
  t: number; side: 'red' | 'blue'; what: string; on: string; from?: string; technique?: string;
  judgement?: Judgement; reason?: string; action?: number;
}
export interface DeviceState {
  spec: Device; owned: boolean; ownedAt: number; backdoor: boolean; returnAt: number;
  isolated: boolean; busy: boolean; patched: boolean; dumped: boolean;
  encrypted: boolean; tampered: boolean; stolen: number; evidence: boolean;
  seen: 'bad' | 'clean' | null;
}
export interface UserState { spec: User; stolen: boolean; stolenAgainAt: number; disabled: boolean; mfa: boolean; seen: boolean }
export interface Job { action: number; do: ActionKind; on: string; left: number; total: number; started: boolean }
export interface Operation { kind: StageKind; target: string; from?: string; user?: string; left: number; total: number; technique: string }
export interface State {
  exercise: Exercise; t: number;
  devices: Map<string, DeviceState>; users: Map<string, UserState>; closed: Set<string>;
  alerts: Alert[]; coming: Alert[]; jobs: Job[]; log: Entry[]; actions: Action[];
  stage: number; op: Operation | null; address: number; blocked: Set<number>; knownAddresses: Set<number>; newAddressAt: number;
  entries: number; retryAt: number; waited: number; tried: Set<string>; finished: boolean;
  flood: string | null; backupGone: boolean; backupSafe: boolean; notified: number;
  startedAt: number; detectedAt: number; progressAt: number; entryDevice: string; entryUser: string;
  harm: number; cost: number; harmLine: number[]; costLine: number[];
}
