import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEVICES, ENTRIES, OUTSIDE, STAGES, ZONES } from '../../engine/catalog';
import { LIMITS, playable, type Problem } from '../../engine/check';
import { regenerate, SECTORS, type Sector } from '../../engine/generate';
import { play, succeeded } from '../../engine/sim';
import type { Device, Exercise, StageKind, Task, User, Zone } from '../../engine/types';
import { pack, parse, remember } from './share';
import { showTable } from './table';
import { has, money, nameOf, t, type Key } from './text';
import { Choice, download, exerciseName, briefing, Host, Icon, kindName, Tabs, Tick, zoneName } from './ui';

export const problemText = (p: Problem): string => (has(`e${p.key}`) ? t(`e${p.key}` as Key) : p.key === 'format' ? t('eFormat') : t('eOther', { on: p.on ?? '' }));
const fresh = (list: { id: string }[], word: string) => { for (let i = list.length + 1; ; i++) if (!list.some((x) => x.id === `${word}-${i}`)) return `${word}-${i}`; };

export function Build({ start, onPlay }: { start: Exercise; onPlay: (e: Exercise) => void }) {
  const [e, setE] = useState(start);
  const [tab, setTab] = useState<'network' | 'attack'>('network');
  const [selected, select] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [wish, setWish] = useState({ sector: 'shop' as Sector, people: 6, care: 1 });
  const picker = useRef<HTMLInputElement>(null);

  const change = (f: (x: Exercise) => void) => { const x = structuredClone(e); f(x); setE(x); remember('draft', x); setNote(''); };
  useEffect(() => { showTable(e.lab, { selected }, select); });

  const problem = playable(e);
  const dry = useMemo(() => {
    if (problem) return null;
    const s = play(e);
    return { harm: s.harm, stuck: s.finished || succeeded(s) ? null : e.scenario.stages[s.stage] };
  }, [e]);

  const open = async (file?: File) => {
    if (!file) return;
    try { const x = parse(file.size > LIMITS.bytes ? '' : await file.text()); setE(x); remember('draft', x); select(null); setNote(''); } catch (p) { setNote(problemText((p as Problem).key ? (p as Problem) : { key: 'format' })); }
  };
  const link = async () => {
    const url = `${location.origin}${location.pathname}#/play/${await pack(e)}`;
    if (url.length > 16000) return setNote(t('tooLong'));
    try { await navigator.clipboard.writeText(url); } catch {
      // Browsers allow the clipboard only on secure pages. In a classroom network the old way still works.
      const field = document.body.appendChild(document.createElement('textarea'));
      field.value = url;
      field.select();
      document.execCommand('copy');
      field.remove();
    }
    setNote(t('copied'));
  };
  const generate = () => {
    const seed = Math.floor(Math.random() * 1e6);
    change((x) => { Object.assign(x, regenerate(x, { ...wish, seed })); });
    select(null);
  };
  const device = e.lab.devices.find((d) => d.id === selected), user = e.lab.users.find((u) => u.id === selected), zone = e.lab.zones.find((z) => z.id === selected);

  return (
    <main class="build">
      <h1 class="unseen">{t('build')}</h1>
      <section class="panel lists">
        <Tabs value={tab} onChange={setTab} options={[['network', t('tabNetwork')], ['attack', t('tabAttack')]]} />
        <div class="scroll">
          {tab === 'network' ? <>
            <div class="make">
              <Choice label={t('sector')} value={wish.sector} onChange={(sector) => setWish({ ...wish, sector })} options={SECTORS.map((x) => [x, t(`o.${x}`)])} />
              <Choice label={t('howMany')} value={wish.people} onChange={(people) => setWish({ ...wish, people })} options={[3, 4, 6, 8, 10, 14, 18].map((n) => [n, String(n)])} />
              <Choice label={t('care')} value={wish.care} onChange={(care) => setWish({ ...wish, care })} options={[0, 1, 2].map((n) => [n, t(`care${n}` as Key)])} />
              <button type="button" class="button strong" onClick={generate}>{t('generateNew')}</button>
            </div>
            {e.lab.zones.map((z) => <>
              <div class="group"><button type="button" class="link" onClick={() => select(z.id)}>{nameOf(z.name)}</button><button type="button" class="link" onClick={() => { const id = fresh(e.lab.devices, 'device'); change((x) => { x.lab.devices.push({ id, name: id, zone: z.id, kind: z.kind === 'office' ? 'computer' : z.kind === 'plant' ? 'controller' : 'files', value: 50, patched: true, watched: true }); }); select(id); }}>{t('addDevice')}</button></div>
              <ul class="rows">{e.lab.devices.filter((d) => d.zone === z.id).map((d) => <li><button type="button" class="row" aria-pressed={selected === d.id} onClick={() => select(d.id)}><Icon name={d.kind} /><Host name={d.name} />{!d.patched && <span class="state warn">{t('stOld')}</span>}</button></li>)}</ul>
            </>)}
            <div class="group"><h3>{t('people')}</h3><button type="button" class="link" disabled={!e.lab.devices.length} onClick={() => { const id = fresh(e.lab.users, 'user'); change((x) => { x.lab.users.push({ id, name: id, admin: false, device: (x.lab.devices.find((d) => d.kind === 'computer') ?? x.lab.devices[0]).id, careful: false, mfa: false, access: [] }); }); select(id); }}>{t('addUser')}</button></div>
            <ul class="rows">{e.lab.users.map((u) => <li><button type="button" class="row" aria-pressed={selected === u.id} onClick={() => select(u.id)}><Icon name="person" /><span>{nameOf(u.name)}</span>{u.admin && <span class="state">{t('isAdmin')}</span>}</button></li>)}</ul>
            <button type="button" class="button" disabled={e.lab.zones.length >= LIMITS.zones} onClick={() => { const id = fresh(e.lab.zones, 'zone'); change((x) => { x.lab.zones.push({ id, name: id, kind: 'office' }); }); select(id); }}>{t('addZone')}</button>
          </> : <Attack e={e} change={change} />}
        </div>
      </section>

      <section class="panel detail">
        <div class="scroll">
          {device ? <DeviceForm key={device.id} e={e} d={device} change={change} gone={() => select(null)} />
            : user ? <UserForm key={user.id} e={e} u={user} change={change} gone={() => select(null)} />
              : zone ? <ZoneForm key={zone.id} z={zone} change={change} gone={() => select(null)} />
                : <p class="soft">{t('pickThing')}</p>}
          <h3>{t('mayTalk')}</h3>
          <div class="wide"><table class="matrix"><thead><tr><td /><>{e.lab.zones.map((z) => <th scope="col">{nameOf(z.name)}</th>)}</></tr></thead><tbody>
            {[OUTSIDE, ...e.lab.zones.map((z) => z.id)].map((a) => <tr><th scope="row">{zoneName(e, a)}</th>{e.lab.zones.map((b) => <td>{a !== b.id && <input type="checkbox" aria-label={`${zoneName(e, a)} ${t('to')} ${nameOf(b.name)}`} checked={e.lab.rules.some(([x, y]) => x === a && y === b.id)} onChange={(ev) => { const on = ev.currentTarget.checked; change((x) => { x.lab.rules = x.lab.rules.filter(([p, q]) => p !== a || q !== b.id); if (on) x.lab.rules.push([a, b.id]); }); }} />}</td>)}</tr>)}
          </tbody></table></div>
        </div>
      </section>

      <section class="panel bar">
        <div class="dry"><span class="soft">{t('dry')}</span><p class={problem || dry?.stuck ? 'warn' : ''} role="status">{problem ? problemText(problem) : dry!.stuck ? t('dryPart', { s: t(`s.${dry!.stuck.kind}`), n: money(dry!.harm) }) : t('dryOk', { n: money(dry!.harm) })}</p></div>
        {note && <p class="note" role="status">{note}</p>}
        <div class="ends">
          <button type="button" class="button" onClick={() => change((x) => { x.seed = Math.floor(Math.random() * 1e6); })}>{t('luck')}</button>
          <button type="button" class="button" onClick={() => picker.current!.click()}>{t('openFile')}</button>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(ev) => { void open(ev.currentTarget.files?.[0]); ev.currentTarget.value = ''; }} />
          <button type="button" class="button" onClick={() => download('lab.json', JSON.stringify(e, null, 2), 'application/json')}>{t('download')}</button>
          <button type="button" class="button" disabled={!!problem} onClick={link}>{t('copyLink')}</button>
          <button type="button" class="button strong" disabled={!!problem} onClick={() => onPlay(e)}>{t('play')}</button>
        </div>
      </section>
    </main>
  );
}

type Change = (f: (x: Exercise) => void) => void;
const Name = ({ value, onChange, label = t('name') }: { value: string; onChange: (v: string) => void; label?: string }) => (
  <label class="field"><span>{label}</span><input type="text" maxLength={60} value={value} dir="auto" onChange={(e) => { const v = e.currentTarget.value.trim(); if (v) onChange(v); else e.currentTarget.value = value; }} /></label>
);
const Range = ({ label, value, min, max, stepBy = 1, onChange }: { label: string; value: number; min: number; max: number; stepBy?: number; onChange: (n: number) => void }) => (
  <label class="field"><span>{label}</span><input type="number" min={min} max={max} step={stepBy} value={value} onChange={(e) => { const n = Math.round(Math.max(min, Math.min(max, +e.currentTarget.value || min))); e.currentTarget.value = String(n); onChange(n); }} /></label>
);
const Delete = ({ onClick }: { onClick: () => void }) => <button type="button" class="link danger" onClick={onClick}>{t('remove')}</button>;

/** Takes devices away and everything that pointed to them. */
function without(x: Exercise, gone: Set<string>): void {
  x.lab.devices = x.lab.devices.filter((d) => !gone.has(d.id));
  x.lab.users = x.lab.users.filter((u) => !gone.has(u.device));
  for (const u of x.lab.users) u.access = u.access.filter((id) => !gone.has(id));
}
function DeviceForm({ e, d, change, gone }: { e: Exercise; d: Device; change: Change; gone: () => void }) {
  const set = (part: Partial<Device>) => change((x) => { Object.assign(x.lab.devices.find((y) => y.id === d.id)!, part); });
  return <div class="form">
    <h2><Icon name={d.kind} size={22} /><Host name={d.name} /></h2>
    <Name value={d.name} onChange={(name) => set({ name })} />
    <Choice label={t('kind')} value={d.kind} onChange={(kind) => set({ kind })} options={DEVICES.map((k) => [k, kindName(k)])} />
    <Choice label={t('zone')} value={d.zone} onChange={(zone) => set({ zone })} options={e.lab.zones.map((z) => [z.id, nameOf(z.name)])} />
    <Range label={t('valueK')} value={d.value} min={0} max={100000} onChange={(value) => set({ value })} />
    <Tick label={t('patched')} value={d.patched} onChange={(patched) => set({ patched })} />
    <Tick label={t('watched')} value={d.watched} onChange={(watched) => set({ watched })} />
    <Delete onClick={() => { gone(); change((x) => without(x, new Set([d.id]))); }} />
  </div>;
}
function UserForm({ e, u, change, gone }: { e: Exercise; u: User; change: Change; gone: () => void }) {
  const set = (part: Partial<User>) => change((x) => { Object.assign(x.lab.users.find((y) => y.id === u.id)!, part); });
  return <div class="form">
    <h2><Icon name="person" size={22} />{nameOf(u.name)}</h2>
    <Name value={nameOf(u.name)} onChange={(name) => set({ name })} />
    <Choice label={t('usesDevice')} value={u.device} onChange={(device) => set({ device })} options={e.lab.devices.map((d) => [d.id, d.name])} />
    <Tick label={t('isAdmin')} value={u.admin} onChange={(admin) => set({ admin })} />
    <Tick label={t('isCareful')} value={u.careful} onChange={(careful) => set({ careful })} />
    <Tick label={t('hasMfa')} value={u.mfa} onChange={(mfa) => set({ mfa })} />
    <details><summary>{t('opensHere')} ({u.access.length})</summary>{e.lab.devices.filter((d) => d.id !== u.device).map((d) => <Tick label={<Host name={d.name} />} value={u.access.includes(d.id)} onChange={(on) => set({ access: on ? [...u.access, d.id] : u.access.filter((id) => id !== d.id) })} />)}</details>
    <Delete onClick={() => { gone(); change((x) => { x.lab.users = x.lab.users.filter((y) => y.id !== u.id); }); }} />
  </div>;
}
function ZoneForm({ z, change, gone }: { z: Zone; change: Change; gone: () => void }) {
  const set = (part: Partial<Zone>) => change((x) => { Object.assign(x.lab.zones.find((y) => y.id === z.id)!, part); });
  return <div class="form">
    <h2>{nameOf(z.name)}</h2>
    <Name value={nameOf(z.name)} onChange={(name) => set({ name })} />
    <Choice label={t('kind')} value={z.kind} onChange={(kind) => set({ kind })} options={ZONES.map((k) => [k, t(`z.${k}`)])} />
    <Delete onClick={() => { gone(); change((x) => { without(x, new Set(x.lab.devices.filter((d) => d.zone === z.id).map((d) => d.id))); x.lab.zones = x.lab.zones.filter((y) => y.id !== z.id); x.lab.rules = x.lab.rules.filter((r) => !r.includes(z.id)); }); }} />
  </div>;
}

function Attack({ e, change }: { e: Exercise; change: Change }) {
  const s = e.scenario;
  const levels = (word: string, from: number, to: number): [number, string][] => Array.from({ length: to - from + 1 }, (_, i) => [from + i, t(`${word}${from + i}` as Key)]);
  const kinds: Task['kind'][] = ['detect', 'contain', 'protect', 'clean', 'evidence', 'online', 'notify'];
  const aimed = (k: StageKind) => k === 'spread' || k === 'steal';
  return <div class="form">
    <Name label={t('scenarioName')} value={exerciseName(e)} onChange={(v) => change((x) => { x.scenario.name = v; })} />
    <label class="field"><span>{t('briefing')}</span><textarea rows={3} maxLength={1000} value={briefing(e)} dir="auto" onChange={(ev) => { const v = ev.currentTarget.value; change((x) => { x.scenario.brief = v; }); }} /></label>
    <h3>{t('steps')}</h3>
    <ol class="steps">{s.stages.map((stage, i) => <li>
      <select aria-label={t('steps')} value={stage.kind} onChange={(ev) => { const kind = ev.currentTarget.value as StageKind; change((x) => { x.scenario.stages[i] = aimed(kind) && stage.to ? { kind, to: stage.to } : { kind }; }); }}>{STAGES.map((k) => <option value={k} selected={k === stage.kind}>{t(`s.${k}`)}</option>)}</select>
      {aimed(stage.kind) && <select aria-label={t('toward')} value={stage.to ?? ''} onChange={(ev) => { const to = ev.currentTarget.value; change((x) => { x.scenario.stages[i] = to ? { kind: stage.kind, to: to as Device['kind'] } : { kind: stage.kind }; }); }}><option value="" selected={!stage.to}>{t('toward')} {t('anywhere')}</option>{DEVICES.map((k) => <option value={k} selected={k === stage.to}>{t('toward')} {kindName(k)}</option>)}</select>}
      <span class="tools">
        <button type="button" aria-label={t('up')} disabled={!i} onClick={() => change((x) => { const l = x.scenario.stages; [l[i - 1], l[i]] = [l[i], l[i - 1]]; })}><Icon name="up" /></button>
        <button type="button" aria-label={t('down')} disabled={i === s.stages.length - 1} onClick={() => change((x) => { const l = x.scenario.stages; [l[i + 1], l[i]] = [l[i], l[i + 1]]; })}><Icon name="down" /></button>
        <button type="button" aria-label={t('remove')} onClick={() => change((x) => { x.scenario.stages.splice(i, 1); })}><Icon name="bin" /></button>
      </span>
    </li>)}</ol>
    <button type="button" class="button" disabled={s.stages.length >= LIMITS.stages} onClick={() => change((x) => { x.scenario.stages.push({ kind: x.scenario.stages.some((y) => (ENTRIES as string[]).includes(y.kind)) ? 'steal' : 'phish' }); })}>{t('addStep')}</button>
    <Choice label={t('pace')} value={s.pace} onChange={(v) => change((x) => { x.scenario.pace = v; })} options={levels('pace', 1, 3)} />
    <Choice label={t('stealth')} value={s.stealth} onChange={(v) => change((x) => { x.scenario.stealth = v; })} options={levels('stealth', 0, 3)} />
    <Choice label={t('noise')} value={s.noise} onChange={(v) => change((x) => { x.scenario.noise = v; })} options={levels('noise', 0, 3)} />
    <Range label={t('length')} value={s.length} min={60} max={600} stepBy={10} onChange={(v) => change((x) => { x.scenario.length = v; })} />
    <h3>{t('tasksFor')}</h3>
    {kinds.map((kind) => {
      const task = s.tasks.find((x) => x.kind === kind);
      const label = { detect: 'pSpeed', contain: 'sStopped' } as const;
      const text = kind === 'detect' || kind === 'contain' ? t(`t.${kind}`, { n: task?.within ?? 30 }) : t(`t.${kind}`, { d: task?.device ? kindName(task.device) : '…' });
      return <div class="task"><Tick label={text} value={!!task} onChange={(on) => change((x) => { x.scenario.tasks = x.scenario.tasks.filter((y) => y.kind !== kind); if (on) x.scenario.tasks.push(kind === 'protect' ? { kind, device: 'database' } : kind in label ? { kind, within: 30 } : { kind }); })} />
        {task?.within !== undefined && <input type="number" min={1} max={600} aria-label={t('within')} value={task.within} onChange={(ev) => { const n = Math.max(1, Math.min(600, Math.round(+ev.currentTarget.value || 1))); change((x) => { x.scenario.tasks.find((y) => y.kind === kind)!.within = n; }); }} />}
        {task?.device && <select aria-label={t('kind')} value={task.device} onChange={(ev) => { const v = ev.currentTarget.value as Device['kind']; change((x) => { x.scenario.tasks.find((y) => y.kind === kind)!.device = v; }); }}>{DEVICES.map((k) => <option value={k} selected={k === task.device}>{kindName(k)}</option>)}</select>}
      </div>;
    })}
  </div>;
}
