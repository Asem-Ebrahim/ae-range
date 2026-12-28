import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import { ENTRIES, TEAM, TIME } from '../../engine/catalog';
import { advice } from '../../engine/coach';
import type { Answers } from '../../engine/score';
import { allowed, create, order, over, play, step } from '../../engine/sim';
import type { Action, ActionKind, Alert, EntryKind, Exercise, State } from '../../engine/types';
import { known, showTable } from './table';
import { clock, has, money, nameOf, orderText, t, type Key } from './text';
import { anyName, Choice, deviceName, exerciseName, Host, Icon, kindName, Line, Tabs, taskText, zoneName } from './ui';

export const TICK = 1500;
/** In a class the server owns the clock, and every order is sent to it. */
export interface Remote { startedAt: number; tick: number; actions: Action[]; send: (a: Action) => Promise<Action[] | null>; message: string; offline: boolean }
interface Props { exercise: Exercise; save?: string; remote?: Remote; onDone: (actions: Action[], answers: Answers) => void }

export function Run({ exercise, save, remote, onDone }: Props) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const state = useRef<State>(null as unknown as State);
  if (!state.current) {
    const old = save ? JSON.parse(sessionStorage.getItem(save) ?? 'null') as { t: number; actions: Action[] } | null : null;
    state.current = remote ? play(exercise, remote.actions, remote.actions.at(-1)?.t ?? 0) : old ? play(exercise, old.actions, old.t) : create(exercise);
  }
  const s = state.current;
  const [selected, select] = useState<string | null>(null);
  const [tab, setTab] = useState<'alerts' | 'devices' | 'people'>('alerts');
  const [side, setSide] = useState<'lists' | 'detail'>('lists');
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);
  const [hint, setHint] = useState('');
  const latest = useRef({ paused, closing });
  latest.current = { paused, closing };

  useEffect(() => {
    if (remote) {
      const id = setInterval(() => {
        const target = Math.min(exercise.scenario.length, Math.floor((Date.now() - remote.startedAt) / remote.tick));
        if (state.current.t >= target) return;
        while (state.current.t < target) step(state.current);
        draw(0);
      }, 200);
      return () => clearInterval(id);
    }
    const id = setInterval(() => {
      if (latest.current.paused || latest.current.closing || document.hidden || over(state.current)) return;
      step(state.current);
      if (save) sessionStorage.setItem(save, JSON.stringify({ t: state.current.t, actions: state.current.actions }));
      draw(0);
    }, TICK / speed);
    return () => clearInterval(id);
  }, [speed, remote?.startedAt]);

  const choose = (id: string | null) => { select(id); setSide('detail'); };
  useEffect(() => { showTable(exercise.lab, { ...known(s), selected }, choose); });

  const give = async (what: ActionKind, on: string) => {
    setHint('');
    const now: Action = { t: s.t, do: what, on };
    if (!order(s, what, on)) return;
    draw(0);
    if (!remote) return;
    // The server keeps the real list. If it says no, start again from what it has.
    const truth = await remote.send(now);
    if (truth) { state.current = play(exercise, truth, s.t); draw(0); }
  };
  const ended = over(s);
  if (closing || ended) return <Closing exercise={exercise} ended={ended} back={() => setClosing(false)} done={(a) => { if (save) sessionStorage.removeItem(save); onDone(s.actions, a); }} />;

  const waiting = s.alerts.filter((a) => !a.verdict).length;
  const askHint = () => {
    const a = advice(s)[0];
    if (!a) return setHint(t('noHint'));
    const alert = s.alerts.find((x) => x.id === a.on);
    setHint(t(`i.${a.hint}` as Key, { on: alert ? deviceName(exercise, alert.device) : anyName(exercise, a.on) }));
    if (alert) { setTab('alerts'); setSide('lists'); } else if (a.on !== 'net' && a.hint !== 'block') choose(a.on); else choose(null);
  };

  return (
    <main class={`run at-${side}`}>
      <h1 class="unseen">{exerciseName(exercise)}</h1>
      <div class="phone-tabs"><Tabs value={side} onChange={setSide} options={[['lists', <>{t('alerts')}{waiting > 0 && <b class="count">{waiting}</b>}</>], ['detail', t('actions')]]} /></div>
      <section class="panel lists">
        <Tabs value={tab} onChange={setTab} options={[['alerts', <>{t('alerts')}{waiting > 0 && <b class="count">{waiting}</b>}</>], ['devices', t('devices')], ['people', t('people')]]} />
        <div class="scroll">
          {tab === 'alerts' && (s.alerts.length
            ? <ul class="alerts" aria-live="polite">{[...s.alerts].sort((a, b) => +!!a.verdict - +!!b.verdict || b.t - a.t).map((a) => <AlertRow key={a.id} s={s} a={a} give={give} choose={choose} />)}</ul>
            : <p class="soft pad">{t('noAlerts')}</p>)}
          {tab === 'devices' && exercise.lab.zones.map((z) => <><h3 class="group">{nameOf(z.name)}</h3><ul class="rows">{exercise.lab.devices.filter((d) => d.zone === z.id).map((d) => <li><button type="button" class="row" aria-pressed={selected === d.id} onClick={() => choose(d.id)}><Icon name={d.kind} /><Host name={d.name} /><States s={s} id={d.id} /></button></li>)}</ul></>)}
          {tab === 'people' && <ul class="rows">{exercise.lab.users.map((u) => <li><button type="button" class="row" aria-pressed={selected === u.id} onClick={() => choose(u.id)}><Icon name="person" /><span>{nameOf(u.name)}</span><States s={s} id={u.id} />{u.admin && !s.users.get(u.id)!.disabled && !s.users.get(u.id)!.seen && <span class="soft">{t('isAdmin')}</span>}</button></li>)}</ul>}
        </div>
      </section>

      <section class="panel detail">
        <div class="scroll">
          {selected && s.devices.has(selected) ? <DeviceDetail s={s} id={selected} give={give} choose={choose} />
            : selected && s.users.has(selected) ? <UserDetail s={s} id={selected} give={give} choose={choose} />
              : <NetworkDetail s={s} give={give} />}
        </div>
      </section>

      <section class="panel bar">
        <div class="time"><span class="soft">{t('clock')}</span><strong class="big">{clock(s.t)}</strong><progress max={exercise.scenario.length} value={s.t} aria-label={t('clock')} /></div>
        {!remote && <div class="speed">
          <button type="button" class="square" aria-label={paused ? t('resume') : t('pause')} title={paused ? t('resume') : t('pause')} onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} /></button>
          <div class="tabs small" role="group" aria-label={t('speed')}>{[1, 2, 4].map((n) => <button type="button" aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>)}</div>
        </div>}
        <div class="team">
          <span class="soft">{t('team')}</span>
          <ul>{Array.from({ length: TEAM }, (_, i) => s.jobs[i]).map((j) => j
            ? <li class="job"><span>{orderText(j.do)} {jobOn(s, j.on)}</span><progress max={j.total} value={j.total - j.left} /></li>
            : <li class="job free" />)}</ul>
          {s.jobs.length > TEAM && <span class="soft">{t('waitingJobs', { n: s.jobs.length - TEAM })}</span>}
        </div>
        <div class="cost"><span class="soft">{t('ownCost')}</span><strong>{money(s.cost)}</strong></div>
        <div class="ends">
          {!remote && <button type="button" class="button" onClick={askHint}>{t('hint')}</button>}
          <button type="button" class="button strong" onClick={() => setClosing(true)}>{t('closeIncident')}</button>
        </div>
      </section>
      {(hint || remote?.message || remote?.offline) && <div class="notice" role="status">{hint ? <p>{hint}</p> : remote?.offline ? <p>{t('offline')}</p> : <p><strong>{t('fromTeacher')}: </strong>{remote?.message}</p>}{hint && <button type="button" aria-label={t('back')} onClick={() => setHint('')}><Icon name="cross" /></button>}</div>}
    </main>
  );
}

const jobOn = (s: State, on: string) => {
  const alert = s.alerts.find((a) => a.id === on);
  const device = alert?.device ?? (s.devices.has(on) ? on : null);
  return device ? <Host name={deviceName(s.exercise, device)} /> : s.users.has(on) ? nameOf(s.users.get(on)!.spec.name) : null;
};
type Give = (what: ActionKind, on: string) => void;

function States({ s, id }: { s: State; id: string }) {
  const d = s.devices.get(id), u = s.users.get(id);
  const list: [Key, string][] = [];
  if (d) {
    if (d.busy) list.push(['stBusy', '']);
    if (d.encrypted) list.push(['stLocked', 'bad']);
    else if (d.tampered) list.push(['stTampered', 'bad']);
    else if (d.seen === 'bad') list.push(['stBad', 'bad']);
    else if (s.flood === id) list.push(['stFlood', 'bad']);
    else if (d.seen === 'clean') list.push(['stClean', 'ok']);
    if (d.isolated) list.push(['stIsolated', 'blue']);
    if (d.evidence) list.push(['stEvidence', '']);
  }
  if (u) {
    if (u.seen && u.stolen) list.push(['stStolen', 'bad']);
    if (u.disabled) list.push(['stDisabled', 'blue']);
  }
  return <span class="states">{list.map(([k, c]) => <span class={`state ${c}`}>{t(k)}</span>)}</span>;
}

function AlertRow({ s, a, give, choose }: { s: State; a: Alert; give: Give; choose: (id: string) => void }) {
  const running = s.jobs.some((j) => j.on === a.id);
  const values = { user: a.user ? nameOf(s.users.get(a.user)!.spec.name) : undefined, from: a.from && deviceName(s.exercise, a.from), address: a.address };
  return (
    <li class={`alert level${a.level} ${a.verdict ? 'done' : ''}`}>
      <div class="alert-head"><h3>{t(`a.${a.kind}`)}</h3><time>{clock(a.t)}</time></div>
      <p><button type="button" class="link" onClick={() => choose(a.device)}><Host name={deviceName(s.exercise, a.device)} /></button>{a.user && <> · <button type="button" class="link" onClick={() => choose(a.user!)}>{nameOf(s.users.get(a.user)!.spec.name)}</button></>}</p>
      {a.opened && <p class="fact"><Line k={`f.${a.fact}` as Key} values={values} /></p>}
      {a.verdict ? <p class="soft">{t('judged', { v: t(a.verdict === 'real' ? 'verdictReal' : 'verdictFalse') })}</p>
        : <div class="verdict">
          {!a.opened && (running ? <span class="soft">{t('looking')}</span> : <button type="button" class="button strong" onClick={() => give('investigate', a.id)}>{t('look')} <small>{t('minutes', { n: TIME.investigate })}</small></button>)}
          {a.opened && <><button type="button" class="button red" onClick={() => give('real', a.id)}>{t('isAttack')}</button><button type="button" class="button" onClick={() => give('false', a.id)}>{t('isHarmless')}</button></>}
        </div>}
    </li>
  );
}

const Orders = ({ s, on, list, give }: { s: State; on: string; list: ActionKind[]; give: Give }) => (
  <ul class="orders">{list.map((what) => {
    const running = s.jobs.some((j) => j.do === what && j.on === on);
    if (!running && !allowed(s, what, on)) return null;
    const help = `h.${what}`;
    return <li><button type="button" class="order" disabled={running} onClick={() => give(what, on)}><span><b>{orderText(what)}</b>{has(help) && <small>{t(help)}</small>}</span><em>{running ? t('stBusy') : t('minutes', { n: TIME[what] })}</em></button></li>;
  })}</ul>
);

function DeviceDetail({ s, id, give, choose }: { s: State; id: string; give: Give; choose: (id: string | null) => void }) {
  const d = s.devices.get(id)!;
  const people = [...s.users.values()].filter((u) => u.spec.device === id || u.spec.access.includes(id));
  return <>
    <button type="button" class="link back" onClick={() => choose(null)}>{t('whole')}</button>
    <h2><Icon name={d.spec.kind} size={22} /><Host name={d.spec.name} /></h2>
    <States s={s} id={id} />
    <dl class="facts">
      <dt>{t('kind')}</dt><dd>{kindName(d.spec.kind)}</dd>
      <dt>{t('zone')}</dt><dd>{zoneName(s.exercise, d.spec.zone)}</dd>
      <dt>{t('value')}</dt><dd>{money(d.spec.value)}</dd>
      <dt>{t('updates')}</dt><dd class={d.patched ? '' : 'warn'}>{t(d.patched ? 'upToDate' : 'outdated')}</dd>
      <dt>{t('sensor')}</dt><dd class={d.spec.watched ? '' : 'warn'}>{t(d.spec.watched ? 'hasSensor' : 'noSensor')}</dd>
    </dl>
    <h3>{t('actions')}</h3>
    <Orders s={s} on={id} give={give} list={['inspect', 'isolate', 'release', 'evidence', 'remove', 'rebuild', 'restore', 'patch']} />
    {people.length > 0 && <><h3>{t('signsIn')}</h3><p class="people">{people.map((u) => <button type="button" class="chip" onClick={() => choose(u.spec.id)}>{nameOf(u.spec.name)}</button>)}</p></>}
  </>;
}
function UserDetail({ s, id, give, choose }: { s: State; id: string; give: Give; choose: (id: string | null) => void }) {
  const u = s.users.get(id)!;
  return <>
    <button type="button" class="link back" onClick={() => choose(null)}>{t('whole')}</button>
    <h2><Icon name="person" size={22} />{nameOf(u.spec.name)}</h2>
    <States s={s} id={id} />
    <dl class="facts">
      <dt>{t('role')}</dt><dd>{t(u.spec.admin ? 'admin' : 'staff')}</dd>
      <dt>{t('usesDevice')}</dt><dd><button type="button" class="link" onClick={() => choose(u.spec.device)}><Host name={deviceName(s.exercise, u.spec.device)} /></button></dd>
      <dt>{t('secondStep')}</dt><dd class={u.mfa ? '' : 'warn'}>{t(u.mfa ? 'on' : 'off')}</dd>
    </dl>
    <h3>{t('actions')}</h3>
    <Orders s={s} on={id} give={give} list={['disable', 'enable', 'reset', 'mfa']} />
    {u.spec.access.length > 0 && <><h3>{t('alsoOpens')}</h3><p class="people">{u.spec.access.map((x) => <button type="button" class="chip" onClick={() => choose(x)}><Host name={deviceName(s.exercise, x)} /></button>)}</p></>}
  </>;
}
function NetworkDetail({ s, give }: { s: State; give: Give }) {
  const e = s.exercise;
  return <>
    <h2>{t('whole')}</h2>
    {e.scenario.tasks.length > 0 && <><h3>{t('tasks')}</h3><ul class="tasks">{e.scenario.tasks.map((x) => <li>{taskText(x)}</li>)}</ul></>}
    <h3>{t('actions')}</h3>
    <Orders s={s} on="net" give={give} list={['filter', 'protect', 'notify']} />
    <h3>{t('attackers')}</h3>
    {s.knownAddresses.size === 0 ? <p class="soft">{t('noAddress')}</p> : <ul class="switches">{[...s.knownAddresses].map((x) => <li><span>{t('address', { n: x })}</span>{s.blocked.has(x) ? <span class="state blue">{t('blockedAddress')}</span> : <button type="button" class="button strong" disabled={s.jobs.some((j) => j.do === 'block')} onClick={() => give('block', String(x))}>{t('o.block')}</button>}</li>)}</ul>}
    <h3>{t('traffic')}</h3>
    <ul class="switches">{e.lab.rules.map(([a, b]) => { const way = `${a}>${b}`, closed = s.closed.has(way); return <li><span>{zoneName(e, a)} <Arrow /> {zoneName(e, b)}</span><button type="button" class={`button ${closed ? 'on' : ''}`} onClick={() => give(closed ? 'open' : 'close', way)}>{t(closed ? 'o.open' : 'o.close')}</button></li>; })}</ul>
  </>;
}
export const Arrow = () => <svg class="arrow" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>;

function Closing({ exercise, ended, back, done }: { exercise: Exercise; ended: boolean; back: () => void; done: (a: Answers) => void }) {
  const [a, set] = useState<Answers>({});
  return (
    <main class="middle"><section class="panel sheet">
      <h1>{t('before')}</h1>
      <p class="soft">{ended ? t('timeUp') : t('closeWarn')} {t('beforeSmall')}</p>
      <fieldset><legend>{t('q1')}</legend>{(ENTRIES as EntryKind[]).map((k) => <label class="tick"><input type="radio" name="q1" checked={a.entry === k} onChange={() => set({ ...a, entry: k })} /><span>{t(`s.${k}`)}</span></label>)}</fieldset>
      <Choice label={t('q2')} value={a.device ?? ''} onChange={(v) => set({ ...a, device: v || undefined })} options={[['', '…'], ...exercise.lab.devices.map((d): [string, string] => [d.id, d.name])]} />
      <fieldset class="inline"><legend>{t('q3')}</legend>{[true, false].map((v) => <label class="tick"><input type="radio" name="q3" checked={a.data === v} onChange={() => set({ ...a, data: v })} /><span>{t(v ? 'yes' : 'no')}</span></label>)}</fieldset>
      <div class="ends">{!ended && <button type="button" class="button" onClick={back}>{t('continueRun')}</button>}<button type="button" class="button strong" onClick={() => done(a)}>{t('showResult')}</button></div>
    </section></main>
  );
}
