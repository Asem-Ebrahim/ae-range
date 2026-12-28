import { useEffect, useRef, useState } from 'preact/hooks';
import { exercises } from '../../engine/generate';
import { PARTS, type Answers } from '../../engine/score';
import type { Action, Exercise } from '../../engine/types';
import { Result } from './report';
import { Run, type Remote } from './run';
import { recall } from './share';
import { showTable } from './table';
import { clock, has, money, t, type Key } from './text';
import { Choice, download, exerciseName } from './ui';

interface Row { name: string; status: Key; harm: number; cost: number; orders: number; score: number | null; parts: Record<keyof typeof PARTS, number> | null; detect: number | null; contain: number | null; prevented: number | null }
interface Teacher { role: 'teacher'; code: string; exercise: Exercise; tick: number; t: number; started: boolean; ended: boolean; message: string; addresses: string[]; rows: Row[] }
interface Pupil { role: 'student'; name: string; started: boolean; ended: boolean; message: string; tick: number; since: number; exercise: Exercise | null; actions: Action[]; answers: Answers | null; done: boolean }
interface Seat { code: string; token: string }

async function call<T>(path: string, token?: string, body?: unknown): Promise<T> {
  const r = await fetch(`api/class${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const x = r.headers.get('content-type')?.includes('json') ? await r.json() : null;
  if (!r.ok || !x) throw new Error(x?.error ?? 'server');
  return x as T;
}
const errorText = (e: unknown): string => { const k = e instanceof Error ? e.message : ''; return has(k) && k === 'teacherOnly' ? t(k) : has(`e${k}`) ? t(`e${k}` as Key) : t('eserver'); };
const kept = (): Seat | null => JSON.parse(sessionStorage.getItem('range-seat') ?? 'null');

export function Class() {
  const [server, setServer] = useState<{ teacher: boolean } | null | undefined>(undefined);
  const [seat, setSeat] = useState<Seat | null>(kept);
  useEffect(() => { call<{ teacher: boolean }>('').then(setServer, () => setServer(null)); }, []);
  const sit = (s: Seat | null) => { if (s) sessionStorage.setItem('range-seat', JSON.stringify(s)); else sessionStorage.removeItem('range-seat'); setSeat(s); };
  useEffect(() => { if (!seat) showTable(exercises()[0].exercise.lab, {}, () => {}); });
  if (server === undefined) return <main class="middle"><p class="panel sheet">{t('loading')}</p></main>;
  if (server === null) return (
    <main class="middle"><section class="panel sheet"><h1>{t('classTitle')}</h1><p>{t('classWhat')}</p><p>{t('classNeeds')}</p>
      <pre dir="ltr">npm install{'\n'}npm run build{'\n'}node server/main.ts --lan</pre><a href="https://github.com/Asem-Ebrahim/ae-range">{t('source')}</a></section></main>
  );
  return seat ? <Room key={seat.code} seat={seat} leave={() => sit(null)} /> : <Door teacher={server.teacher} sit={sit} />;
}

function Door({ teacher, sit }: { teacher: boolean; sit: (s: Seat) => void }) {
  const all = exercises();
  const draft = recall<Exercise>('draft');
  const [which, setWhich] = useState(draft ? 'draft' : all[0].id);
  const [tick, setTick] = useState(1500);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const exercise = which === 'draft' && draft ? draft : all.find((x) => x.id === which)?.exercise ?? all[0].exercise;
  const real = (ms: number) => Math.round((exercise.scenario.length * ms) / 60000);
  const act = async (f: () => Promise<void>) => { setError(''); try { await f(); } catch (e) { setError(errorText(e)); } };
  return (
    <main class="middle"><div class="doors">
      <form class="panel sheet" onSubmit={(e) => { e.preventDefault(); void act(async () => { const c = code.trim().toUpperCase(); const { token } = await call<{ token: string }>(`/${encodeURIComponent(c)}/join`, undefined, { name }); sit({ code: c, token }); }); }}>
        <h2>{t('joinTitle')}</h2>
        <label class="field"><span>{t('code')}</span><input type="text" class="code" dir="ltr" required maxLength={6} autocomplete="off" value={code} onInput={(e) => setCode(e.currentTarget.value.toUpperCase())} /></label>
        <label class="field"><span>{t('yourName')}</span><input type="text" required maxLength={40} dir="auto" value={name} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button class="button strong">{t('join')}</button>
      </form>
      {teacher && <form class="panel sheet" onSubmit={(e) => { e.preventDefault(); void act(async () => { const { code: c, key } = await call<{ code: string; key: string }>('', undefined, { exercise, tick }); sit({ code: c, token: key }); }); }}>
        <h1>{t('classTitle')}</h1><p class="soft">{t('classWhat')}</p>
        <Choice label={t('chooseExercise')} value={which} onChange={setWhich} options={[...(draft ? [['draft', `${t('myLab')}: ${exerciseName(draft)}`] as [string, string]] : []), ...all.map((x): [string, string] => [x.id, exerciseName(x.exercise)])]} />
        <Choice label={t('secondsPer')} value={tick} onChange={setTick} options={[[1500, t('paceNormal', { n: real(1500) })], [2500, t('paceSlow', { n: real(2500) })]]} />
        <button class="button strong">{t('newClass')}</button>
      </form>}
      {error && <p class="panel error" role="alert">{error}</p>}
    </div></main>
  );
}

function Room({ seat, leave }: { seat: Seat; leave: () => void }) {
  const [x, setX] = useState<Teacher | Pupil | null>(null);
  const [offline, setOffline] = useState(false);
  const begin = useRef(0);
  const got = (y: Teacher | Pupil) => {
    // The first answer after the start fixes the clock. Later ones would only add the shaking of the network.
    if (y.role === 'student' && y.started && !begin.current) begin.current = Date.now() - y.since;
    setX(y); setOffline(false);
  };
  useEffect(() => {
    let stop = false, timer = 0;
    const ask = async () => {
      try { const y = await call<Teacher | Pupil>(`/${seat.code}`, seat.token); if (!stop) got(y); } catch (e) {
        if (stop) return;
        if (e instanceof Error && e.message === 'class') return leave();
        setOffline(true);
      }
      if (!stop) timer = window.setTimeout(ask, 1200);
    };
    void ask();
    return () => { stop = true; clearTimeout(timer); };
  }, [seat.code]);
  const post = async (verb: string, body: unknown = {}) => got(await call(`/${seat.code}/${verb}`, seat.token, body));
  if (!x) return <main class="middle"><p class="panel sheet">{offline ? t('offline') : t('loading')}</p></main>;
  if (x.role === 'teacher') return <Teaching x={x} post={post} leave={leave} offline={offline} />;
  return <Sitting x={x} seat={seat} begin={begin.current} post={post} offline={offline} />;
}

function Sitting({ x, seat, begin, post, offline }: { x: Pupil; seat: Seat; begin: number; post: (verb: string, body?: unknown) => Promise<void>; offline: boolean }) {
  useEffect(() => { if (!x.exercise) showTable(exercises()[0].exercise.lab, {}, () => {}); });
  const page = x.exercise && x.ended ? 'result' : x.exercise && !x.done ? 'run' : 'class';
  useEffect(() => { document.body.dataset.page = page; window.scrollTo(0, 0); dispatchEvent(new Event('resize')); }, [page]);
  if (x.exercise && x.ended) return <Result exercise={x.exercise} actions={x.actions} answers={x.answers ?? {}} />;
  if (!x.exercise || x.done) return <main class="middle"><section class="panel sheet"><h1>{x.name}</h1><p>{t(x.done ? 'waitEnd' : 'waitStart')}</p>{offline && <p class="warn">{t('offline')}</p>}{x.message && <p><strong>{t('fromTeacher')}: </strong>{x.message}</p>}</section></main>;
  const remote: Remote = {
    startedAt: begin, tick: x.tick, actions: x.actions, message: x.message, offline,
    send: async (a) => { try { const r = await call<{ ok: boolean; actions: Action[] }>(`/${seat.code}/act`, seat.token, a); return r.ok ? null : r.actions; } catch { return (await call<Pupil>(`/${seat.code}`, seat.token).catch(() => null))?.actions ?? null; } },
  };
  return <Run exercise={x.exercise} remote={remote} onDone={(_, answers) => { void post('done', { answers }).catch(() => {}); }} />;
}

function Teaching({ x, post, leave, offline }: { x: Teacher; post: (verb: string, body?: unknown) => Promise<void>; leave: () => void; offline: boolean }) {
  const [sure, setSure] = useState(false);
  const [text, setText] = useState('');
  useEffect(() => { showTable(x.exercise.lab, {}, () => {}); });
  const port = location.port ? `:${location.port}` : '';
  const rows = [...x.rows].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.harm + a.cost - b.harm - b.cost || a.name.localeCompare(b.name));
  const scored = rows.filter((r) => r.parts);
  const average = scored.length ? Math.round(scored.reduce((a, r) => a + r.score!, 0) / scored.length) : 0;
  const labels = { damage: 'pDamage', speed: 'pSpeed', decisions: 'pDecisions', finish: 'pFinish' } as const;
  const mean = (k: keyof typeof PARTS) => scored.reduce((a, r) => a + r.parts![k], 0) / scored.length / PARTS[k];
  const weak = scored.length ? (Object.keys(PARTS) as (keyof typeof PARTS)[]).sort((a, b) => mean(a) - mean(b))[0] : null;
  const csv = () => {
    // A name that starts like a formula must not become one in a spreadsheet.
    const cell = (v: string | number | null) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(s) && typeof v === 'string' ? `'${s}` : s).replace(/"/g, '""')}"`; };
    const head = ['Name', 'Score', 'Damage prevented %', 'Damage part', 'Speed part', 'Decisions part', 'Finish part', 'Minutes to detect', 'Minutes to contain', 'Damage (thousand $)', 'Own cost (thousand $)', 'Orders'];
    const lines = rows.map((r) => [r.name, r.score, r.prevented === null ? null : Math.round(r.prevented * 100), ...(Object.keys(PARTS) as (keyof typeof PARTS)[]).map((k) => (r.parts ? Math.round(r.parts[k]) : null)), r.detect, r.contain, Math.round(r.harm), Math.round(r.cost), r.orders]);
    download(`class-${x.code}.csv`, `\ufeff${[head, ...lines].map((l) => l.map(cell).join(',')).join('\r\n')}`, 'text/csv');
  };
  return (
    <main class="teach"><section class="panel sheet">
      <h1>{exerciseName(x.exercise)}</h1>
      {!x.started ? <div class="invite">
        {x.addresses.length ? <p>{t('tellStudents', { u: '\u0001' }).split('\u0001').map((p, i) => <>{i > 0 && <bdi class="host">{x.addresses.map((a) => `${a}${port}/#/class`).join('  /  ')}</bdi>}{p}</>)}</p> : <p class="warn">{t('localOnly')}</p>}
        <p class="big-code" dir="ltr">{x.code}</p>
        <button type="button" class="button strong" disabled={!rows.length} onClick={() => void post('start')}>{t('startClass')}</button>
      </div> : <div class="live">
        <p><strong class="big">{clock(x.t)}</strong> <progress max={x.exercise.scenario.length} value={x.t} aria-label={t('clock')} /></p>
        {x.ended ? <button type="button" class="button strong" onClick={leave}>{t('newClass')}</button> : <button type="button" class={`button ${sure ? 'red' : ''}`} onBlur={() => setSure(false)} onClick={() => { if (sure) void post('end'); else setSure(true); }}>{t(sure ? 'endClassSure' : 'endClass')}</button>}
      </div>}
      {offline && <p class="warn" role="alert">{t('offline')}</p>}
      {rows.length === 0 ? <p class="soft">{t('waitingStudents')}</p> : <div class="wide"><table class="students">
        <thead><tr><th>{t('student')}</th><th>{t('state')}</th><th>{t('damageNow')}</th><th>{t('ownCost')}</th><th>{t('ordersN')}</th><th>{t('score')}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name}><th scope="row"><bdi>{r.name}</bdi></th><td><span class={`state ${r.status === 'sBlind' ? 'bad' : r.status === 'sStopped' ? 'ok' : r.status === 'sFighting' ? 'blue' : ''}`}>{t(r.status)}</span></td><td>{money(r.harm)}</td><td>{money(r.cost)}</td><td>{r.orders}</td><td><strong>{r.score ?? ''}</strong></td></tr>)}</tbody>
      </table></div>}
      {scored.length > 0 && <p>{t('average', { n: average })}. {weak && t('classWeak', { p: t(labels[weak]) })}</p>}
      <div class="ends">
        {!x.ended && rows.length > 0 && <form class="say" onSubmit={(e) => { e.preventDefault(); void post('message', { text }).then(() => setText('')); }}><input type="text" maxLength={300} aria-label={t('message')} placeholder={t('message')} dir="auto" value={text} onInput={(e) => setText(e.currentTarget.value)} /><button class="button">{t('send')}</button></form>}
        {scored.length > 0 && <button type="button" class="button" onClick={csv}>{t('results')}</button>}
      </div>
    </section></main>
  );
}
