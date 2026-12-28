import type { Lab, State } from '../../engine/types';
import { Board, type Look, type View } from './board';
import { nameOf, t } from './text';

/** The 3D table exists once and stays while the screens around it change. */
let board: Board | null = null;
let pick: (id: string | null) => void = () => {};
export type Scene = Partial<Pick<View, 'looks' | 'selected' | 'closed' | 'moves'>>;

export function openTable(): void {
  try {
    board = new Board(document.querySelector<HTMLCanvasElement>('#scene')!, document.querySelector<HTMLElement>('#labels')!);
    board.onPick = (id) => pick(id);
  } catch (e) {
    // Without WebGL the lists still offer everything.
    console.warn(e);
    document.body.classList.add('flat');
  }
}
export function showTable(lab: Lab, scene: Scene, onPick: (id: string | null) => void): void {
  pick = onPick;
  board?.show(lab, {
    looks: new Map(), selected: null, closed: new Set(), moves: [], ...scene,
    zoneName: (z) => (z.id === 'internet' ? t('internet') : nameOf(z.name)),
  });
}

/** What the student knows. */
export function known(s: State): Scene {
  const looks = new Map<string, Look>();
  for (const [id, d] of s.devices) {
    looks.set(id, {
      ink: d.seen === 'bad' || d.tampered, locked: d.encrypted, clean: d.seen === 'clean', isolated: d.isolated, busy: d.busy,
      alarm: s.alerts.some((a) => a.device === id && !a.verdict),
    });
  }
  const moves = s.alerts.filter((a) => a.opened && a.real && a.from).map((a): [string, string] => [a.from!, a.device]);
  return { looks, closed: new Set(s.closed), moves };
}
/** What really happened. Only for the time after the exercise. */
export function truth(s: State): Scene {
  const looks = new Map<string, Look>();
  for (const [id, d] of s.devices) looks.set(id, { ink: d.owned || d.backdoor || d.tampered, locked: d.encrypted, clean: false, isolated: d.isolated, busy: false, alarm: false });
  return { looks, closed: new Set(s.closed), moves: s.log.filter((e) => e.what === 'spread').map((e): [string, string] => [e.from!, e.on]) };
}
