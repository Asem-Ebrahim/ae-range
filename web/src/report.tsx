import { useEffect, useMemo, useState } from 'preact/hooks';
import { PARTS, report, shifted, type Answers, type Decision } from '../../engine/score';
import { create, order, over, step } from '../../engine/sim';
import type { Action, Exercise } from '../../engine/types';
import { showTable, truth, type Scene } from './table';
import { clock, money, nameOf, orderText, t, type Key } from './text';
import { anyName, deviceName, download, exerciseName, Host, Icon, Line, taskText, zoneName } from './ui';

interface Props { exercise: Exercise; actions: Action[]; answers: Answers; again?: () => void }

export function Result({ exercise, actions, answers, again }: Props) {
  const r = useMemo(() => report(exercise, actions, answers), [exercise, actions]);
  const scenes = useMemo(() => {
    const s = create(exercise);
    const list: Scene[] = [];
    for (let i = 0; ;) {
      while (i < actions.length && actions[i].t <= s.t) { order(s, actions[i].do, actions[i].on); i++; }
      list.push(truth(s));
      if (over(s)) return list;
      step(s);
    }
  }, [exercise, actions]);
  const [at, setAt] = useState(exercise.scenario.length);
  useEffect(() => { showTable(exercise.lab, scenes[at], () => {}); });

  const percent = Math.round(r.prevented * 100);
  const weakest = (Object.keys(PARTS) as (keyof typeof PARTS)[]).sort((a, b) => r.parts[a] / PARTS[a] - r.parts[b] / PARTS[b])[0];
  const labels = { damage: 'pDamage', speed: 'pSpeed', decisions: 'pDecisions', finish: 'pFinish' } as const;
  const advice = { damage: 'nDamage', speed: 'nSpeed', decisions: 'nDecisions', finish: 'nFinish' } as const;
  const orders = r.decisions.filter((d) => d.action.do !== 'real' && d.action.do !== 'false').sort((a, b) => b.worth - a.worth);
  const right = (ok: boolean, answer: string) => (ok ? <span class="yes"><Icon name="check" /> {t('rightAnswer')}</span> : <span>{t('wrongAnswer', { a: answer })}</span>);
  const save = () => download(`${exercise.scenario.name}-report.json`, JSON.stringify({ exercise, actions, answers, result: { score: r.score, parts: r.parts, without: r.without, harm: r.harm, cost: r.cost, detect: r.detect, contain: r.contain } }, null, 2), 'application/json');

  return (
    <main class="result">
      <article class="paper">
        <p class="soft">{exerciseName(exercise)}</p>
        <h1>{percent > 0 ? t('prevented', { n: percent }) : t('preventedNone')}</h1>
        <p class="lead">{t('preventedText', { a: money(r.without), b: money(r.harm), c: money(r.cost) })}</p>
        <p>{r.startedAt < 0 ? t('neverIn') : <>{r.detect === null ? t('notDetected') : t('detected', { n: r.detect })}{t('comma')} {r.contain === null ? t('notContained') : t('containedAfter', { n: r.contain })}.</>}</p>

        <section class="scores" aria-label={t('score')}>
          <p class="total"><strong>{r.score}</strong> <span>{t('outOf', { n: '', m: 100 }).trim()}</span></p>
          <dl>{(Object.keys(PARTS) as (keyof typeof PARTS)[]).map((k) => <div><dt>{t(labels[k])}</dt><dd><progress max={PARTS[k]} value={r.parts[k]} /> {t('outOf', { n: Math.round(r.parts[k]), m: PARTS[k] })}</dd></div>)}</dl>
        </section>
        <p class="next"><strong>{t('next')}:</strong> {t(advice[weakest])}</p>

        <h2>{t('replay')}</h2>
        <Chart without={r.idle.harmLine} harm={r.state.harmLine} cost={r.state.costLine} at={at} setAt={setAt} />

        <h2>{t('attackPath')}</h2>
        {r.state.log.some((e) => e.side === 'red') ? <ol class="path">{r.state.log.filter((e) => e.side === 'red').map((e) => <li><button type="button" class="link" onClick={() => setAt(e.t)}>{clock(e.t)}</button><span><Line k={`r.${e.what}` as Key} values={{ on: deviceName(exercise, e.on), from: e.from && deviceName(exercise, e.from) }} /></span>{e.technique && <a href={`https://attack.mitre.org/techniques/${e.technique}/`} target="_blank" rel="noreferrer" dir="ltr">{e.technique}</a>}</li>)}</ol> : <p>{t('nothingHappened')}</p>}

        <h2>{t('decisions')}</h2>
        {orders.length ? <><p class="soft">{t('decisionsSmall')}</p><ul class="decisions">{orders.map((d) => <DecisionRow key={d.index} exercise={exercise} actions={r.state.actions} d={d} now={r.harm + r.cost} />)}</ul></> : <p>{t('noDecisions')}</p>}
        <p><strong>{t('verdicts')}:</strong> {t('verdictsText', { a: r.alertsRight, b: r.alertsWrong, c: r.alertsOpen })}</p>

        {r.tasks.length > 0 && <><h2>{t('tasks')}</h2><ul class="checks">{r.tasks.map((x) => <li class={x.done ? 'yes' : 'missed'}><Icon name={x.done ? 'check' : 'cross'} /><span>{taskText(x.task)}</span><span class="soft">{t(x.done ? 'done' : 'notDone')}</span></li>)}</ul></>}
        <h2>{t('yourReport')}</h2>
        <dl class="answers">
          <dt>{t('q1')}</dt><dd>{right(r.answers.entry, t(`s.${r.truth.entry}`))}</dd>
          <dt>{t('q2')}</dt><dd>{right(r.answers.device, r.truth.device ? deviceName(exercise, r.truth.device) : t('no'))}</dd>
          <dt>{t('q3')}</dt><dd>{right(r.answers.data, t(r.truth.data ? 'yes' : 'no'))}</dd>
        </dl>
        <div class="ends no-print">
          {again && <button type="button" class="button strong" onClick={again}>{t('again')}</button>}
          <a class="button" href="#/">{t('other')}</a>
          <button type="button" class="button" onClick={() => print()}>{t('print')}</button>
          <button type="button" class="button" onClick={save}>{t('download')}</button>
        </div>
      </article>
    </main>
  );
}

function DecisionRow({ exercise, actions, d, now }: { exercise: Exercise; actions: Action[]; d: Decision; now: number }) {
  const [earlier, setEarlier] = useState<number | null>(null);
  const on = d.action.on;
  const [from, to] = on.split('>');
  const name = to ? `${zoneName(exercise, from)} ${t('to')} ${zoneName(exercise, to)}` : on === 'net' ? '' : d.action.do === 'block' ? t('address', { n: on }) : anyName(exercise, on);
  const small = Math.abs(d.worth) < 0.5;
  return (
    <li>
      <time>{clock(d.action.t)}</time>
      <div><p>{name && <><b>{exercise.lab.devices.some((x) => x.id === on) ? <Host name={name} /> : nameOf(name)}</b>: </>}{orderText(d.action.do)}</p><p class="soft">{t(`w.${d.reason}` as Key)}</p>
        {earlier !== null && <p class="soft">{Math.abs(now - earlier) < 0.5 ? t('earlierNot') : t(earlier < now ? 'earlierBy' : 'earlierBad', { n: money(now - earlier) })}</p>}</div>
      <div class="worth"><strong class={small ? 'soft' : d.worth > 0 ? 'yes' : 'missed'}>{small ? t('noEffect') : t(d.worth > 0 ? 'saved' : 'lost', { n: money(d.worth) })}</strong>
        {earlier === null && !small && d.worth > 0 && d.action.t >= 10 && <button type="button" class="link no-print" onClick={() => setEarlier(shifted(exercise, actions, d.index, -10))}>{t('earlier')}</button>}</div>
    </li>
  );
}

function Chart({ without, harm, cost, at, setAt }: { without: number[]; harm: number[]; cost: number[]; at: number; setAt: (n: number) => void }) {
  const W = 640, H = 200, n = without.length - 1;
  const mine = harm.map((h, i) => h + cost[i]);
  const top = Math.max(...without, ...mine, 1);
  const x = (i: number) => (i / n) * W, y = (v: number) => H - 6 - (v / top) * (H - 16);
  const line = (list: number[]) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return (
    <figure class="chart">
      <figcaption>{t('chart')}<span class="key red">{t('cWithout')} <b>{money(without[at])}</b></span><span class="key blue">{t('cWith')} <b>{money(mine[at])}</b></span></figcaption>
      <div class="plot" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path class="gap" d={`${line(without)}L${mine.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).reverse().join('L')}Z`} />
          <path class="base" d={`M0 ${H - 6}H${W}`} />
          <path class="red" d={line(without)} /><path class="blue" d={line(mine)} />
          <path class="now" d={`M${x(at)} 0V${H}`} />
        </svg>
        <input type="range" min={0} max={n} value={at} aria-label={t('replay')} aria-valuetext={clock(at)} onInput={(e) => setAt(+e.currentTarget.value)} />
        <div class="hours">{Array.from({ length: Math.floor(n / 60) + 1 }, (_, i) => <span style={{ left: `${(i * 60 / n) * 100}%` }}>{clock(i * 60)}</span>)}</div>
      </div>
      <p class="moment">{clock(at)}</p>
    </figure>
  );
}
