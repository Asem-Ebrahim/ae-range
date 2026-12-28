import type { ActionKind, DeviceKind, EntryKind, StageKind, ZoneKind } from './types.ts';

export const DEVICES: DeviceKind[] = ['web', 'mail', 'files', 'database', 'identity', 'backup', 'computer', 'camera', 'controller'];
export const ZONES: ZoneKind[] = ['public', 'office', 'servers', 'plant', 'guests'];
export const ENTRIES: EntryKind[] = ['phish', 'exploit', 'password', 'insider', 'update'];
export const STAGES: StageKind[] = [...ENTRIES, 'scan', 'dump', 'persist', 'spread', 'wipe', 'steal', 'encrypt', 'tamper', 'flood'];

/** Technique numbers from MITRE ATT&CK. */
export const TECHNIQUES: Record<StageKind | 'beacon' | 'weakness', string> = {
  phish: 'T1566', exploit: 'T1190', password: 'T1078', insider: 'T1078', update: 'T1195', scan: 'T1046', dump: 'T1003',
  persist: 'T1053', spread: 'T1021', weakness: 'T1210', wipe: 'T1490', steal: 'T1041', encrypt: 'T1486', tamper: 'T0831',
  flood: 'T1498', beacon: 'T1071',
};

/** How long the attacker works on a step, in simulated minutes at normal pace. */
export const EFFORT: Record<StageKind, number> = {
  phish: 6, exploit: 7, password: 5, insider: 4, update: 6, scan: 9, dump: 8, persist: 5, spread: 10, wipe: 8, steal: 4, encrypt: 5, tamper: 12, flood: 2,
};

/** How long the defenders need. Zero means it happens at once and needs nobody. */
export const TIME: Record<ActionKind, number> = {
  investigate: 3, real: 0, false: 0, inspect: 6, isolate: 1, release: 1, disable: 1, enable: 1, reset: 2, mfa: 3, block: 1,
  patch: 8, remove: 3, rebuild: 12, evidence: 4, restore: 12, protect: 3, close: 1, open: 1, filter: 3, notify: 2,
};
/** People on the response team. More orders than this have to wait. */
export const TEAM = 3;
export const OUTSIDE = 'internet';
