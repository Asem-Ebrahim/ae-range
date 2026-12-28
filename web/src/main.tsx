import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Problem } from '../../engine/check';
import { exercises, type Prepared } from '../../engine/generate';
import type { Answers } from '../../engine/score';
import type { Action, Exercise } from '../../engine/types';
import { Build, problemText } from './build';
import { Class } from './class';
import { Result } from './report';
import { report } from '../../engine/score';
import { Run, TICK } from './run';
import { recall, remember, unpack } from './share';
import { openTable, showTable } from './table';
import { firstLanguage, language, setLanguage, t, type Key } from './text';
import { briefing, exerciseName, taskText } from './ui';

const all = exercises();
const draft = (): Exercise => recall<Exercise>('draft') ?? structuredClone(all[1].exercise);

function App() {
  const [route, setRoute] = useState(location.hash.slice(2));
  const [lang, setLang] = useState(language());
  useEffect(() => { const f = () => setRoute(location.hash.slice(2)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [page, arg = ''] = route.split('/');
  useEffect(() => { document.body.dataset.page = page || 'home'; window.scrollTo(0, 0); }, [route]);
  useEffect(() => { document.title = t('title'); dispatchEvent(new Event('resize')); }, [page, lang]);
  const prepared = all.find((x) => x.id === arg);
  const at = (name: string) => (page === name || (name === '' && ['run', 'play'].includes(page)) ? 'page' : undefined);
  return <>
    <header>
      <a class="brand" href="#/"><img src="mark.svg" alt="AE" width="50" height="22" /><span>Range</span></a>
      <nav><a href="#/" aria-current={at('')}>{t('exercises')}</a><a href="#/build" aria-current={at('build')}>{t('build')}</a><a href="#/class" aria-current={at('class')}>{t('class')}</a></nav>
      <div class="end"><a href="https://github.com/Asem-Ebrahim/ae-range">{t('source')}</a><button type="button" lang={lang === 'ar' ? 'en' : 'ar'} onClick={() => { const l = lang === 'ar' ? 'en' : 'ar'; setLanguage(l); setLang(l); }}>{lang === 'ar' ? 'English' : 'العربية'}</button></div>
    </header>
    {page === 'build' ? <Build start={draft()} onPlay={(e) => { remember('draft', e); location.hash = '#/run/draft'; }} />
      : page === 'class' ? <Class />
        : page === 'run' && (prepared || arg === 'draft') ? <Game key={arg} id={arg} exercise={prepared?.exercise ?? draft()} />
          : page === 'play' ? <Shared key={arg} text={arg} /> : <Home />}
  </>;
}

function Home() {
  const [chosen, choose] = useState<Prepared>(all.find((x) => x.id === recall<string>('last')) ?? all[0]);
  useEffect(() => { showTable(chosen.exercise.lab, {}, () => {}); });
  const e = chosen.exercise;
  return (
    <main class="home">
      <section class="intro"><h1>{t('home')}</h1><p>{t('homeSmall')}</p></section>
      <section class="panel lists"><div class="scroll"><ul class="missions">{all.map((x) => { const best = recall<number>(`best-${x.id}`); return <li><button type="button" aria-pressed={x.id === chosen.id} onClick={() => { choose(x); remember('last', x.id); }}><b>{exerciseName(x.exercise)}</b><span class="soft">{t(`o.${x.sector}`)}{t('comma')} {t(`level${x.level}` as Key)}</span>{best !== null && <span class="best">{t('best', { n: best })}</span>}</button></li>; })}</ul></div></section>
      <section class="panel brief">
        <h2>{exerciseName(e)}</h2>
        <p>{briefing(e)}</p>
        <ul class="tasks">{e.scenario.tasks.map((x) => <li>{taskText(x)}</li>)}</ul>
        <div class="ends"><a class="button strong" href={`#/run/${chosen.id}`}>{t('start')}</a><a class="button" href="#/build" onClick={() => remember('draft', e)}>{t('change')}</a><span class="soft">{t('aboutTime', { n: Math.round((e.scenario.length * TICK) / 60000) })}</span></div>
      </section>
    </main>
  );
}

function Game({ id, exercise }: { id: string; exercise: Exercise }) {
  const [done, setDone] = useState<{ actions: Action[]; answers: Answers } | null>(null);
  const [round, setRound] = useState(0);
  const finish = (actions: Action[], answers: Answers) => {
    const { score } = report(exercise, actions, answers);
    if (id && id !== 'draft') remember(`best-${id}`, Math.max(score, recall<number>(`best-${id}`) ?? 0));
    setDone({ actions, answers });
  };
  useEffect(() => { document.body.dataset.page = done ? 'result' : 'run'; window.scrollTo(0, 0); dispatchEvent(new Event('resize')); }, [done]);
  return done ? <Result exercise={exercise} actions={done.actions} answers={done.answers} again={() => { setDone(null); setRound(round + 1); }} />
    : <Run key={round} exercise={exercise} save={`range-run-${id}`} onDone={finish} />;
}

function Shared({ text }: { text: string }) {
  const [x, setX] = useState<{ e?: Exercise; problem?: Problem }>({});
  const [ready, setReady] = useState(false);
  useEffect(() => { unpack(text).then((e) => setX({ e }), (problem) => setX({ problem })); }, []);
  useEffect(() => { if (x.e && !ready) showTable(x.e.lab, {}, () => {}); });
  if (x.problem) return <main class="middle"><section class="panel sheet"><h1>{problemText(x.problem)}</h1><a class="button" href="#/">{t('exercises')}</a></section></main>;
  if (!x.e) return <main class="middle"><p class="panel sheet">{t('loading')}</p></main>;
  if (ready) return <Game id="" exercise={x.e} />;
  return <main class="middle"><section class="panel sheet"><h1>{exerciseName(x.e)}</h1><p>{briefing(x.e)}</p><ul class="tasks">{x.e.scenario.tasks.map((y) => <li>{taskText(y)}</li>)}</ul><button type="button" class="button strong" onClick={() => setReady(true)}>{t('start')}</button></section></main>;
}

setLanguage(firstLanguage());
openTable();
render(<App />, document.getElementById('app')!);
