import type { ComponentChildren } from 'preact';
import type { DeviceKind, Exercise } from '../../engine/types';
import { nameOf, say, t, type Key } from './text';

const ICONS = {
  web: 'M3 5h18v14H3zM3 9h18M6 7h.01', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', files: 'M5 3h14v18H5zM5 9h14M5 15h14M11 6h2M11 12h2M11 18h2', database: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  identity: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2', backup: 'M3 6h18v12H3zM8 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 14h8', computer: 'M5 5h14v10H5zM2 19h20', camera: 'M4 7l12-2 2 6-12 3zM9 14v7M6 21h6M18 8l3 1', controller: 'M3 17h18v4H3zM7 17V8h8v4M15 12v2M5 8h4',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6', up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', bin: 'M5 7h14M9 7V4h6v3M7 7l1 14h8l1-14', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18',
  pause: 'M8 5v14M16 5v14', play: 'M7 4.5v15l12-7.5z', plus: 'M12 5v14M5 12h14',
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg class="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={ICONS[name]} /></svg>
);

/** Computer names read from left to right in every language. */
export const Host = ({ name }: { name: string }) => <bdi class="host">{name}</bdi>;
/** A sentence in which device and person names keep their direction. */
export function Line({ k, values }: { k: Key; values: Record<string, string | number | undefined> }) {
  const marks: Record<string, string> = {};
  for (const name of Object.keys(values)) marks[name] = `\u0001${name}\u0001`;
  return <>{t(k, marks).split('\u0001').map((part, i) => (i % 2 ? <bdi class={part === 'on' || part === 'from' ? 'host' : undefined}>{values[part] ?? '…'}</bdi> : part))}</>;
}

export const deviceName = (e: Exercise, id: string): string => e.lab.devices.find((d) => d.id === id)?.name ?? id;
export function anyName(e: Exercise, id: string): string {
  const u = e.lab.users.find((x) => x.id === id);
  return u ? nameOf(u.name) : deviceName(e, id);
}
export const zoneName = (e: Exercise, id: string): string => (id === 'internet' ? t('internet') : nameOf(e.lab.zones.find((z) => z.id === id)?.name ?? id));
export const kindName = (k: DeviceKind): string => t(`d.${k}`);
export const exerciseName = (e: Exercise): string => say(`x.${e.scenario.name}`, e.scenario.name);
export const briefing = (e: Exercise): string => say(`b.${e.scenario.brief}`, e.scenario.brief);
export const taskText = (x: Exercise['scenario']['tasks'][number]): string => t(`t.${x.kind}`, { n: x.within ?? 0, d: x.device ? kindName(x.device) : '' });

export function Choice<V extends string | number>({ label, value, options, onChange }: { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return <label class="field"><span>{label}</span><select value={value} onChange={(e) => onChange(options[e.currentTarget.selectedIndex][0])}>{options.map(([v, text]) => <option value={v} selected={v === value}>{text}</option>)}</select></label>;
}
export const Tick = ({ label, value, onChange }: { label: ComponentChildren; value: boolean; onChange: (v: boolean) => void }) => (
  <label class="tick"><input type="checkbox" checked={value} onChange={(e) => onChange(e.currentTarget.checked)} /><span>{label}</span></label>
);
export function Tabs<V extends string>({ value, options, onChange }: { value: V; options: [V, ComponentChildren][]; onChange: (v: V) => void }) {
  return <div class="tabs">{options.map(([v, text]) => <button type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}</div>;
}
export function download(name: string, text: string, type: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
