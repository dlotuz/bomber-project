// Animações do bomber clássico do Power (spec 2026-10-14-power-classica §4): ação do núcleo → célula da folha 10×8
// (33×33 por célula). Linhas 0–3 = baixo, direita, cima, esquerda; 4 morte; 5 chocado/atordoado; 6–7 vitória/dança.
import type { PlayerAct } from '../../core/types';
import { walkFrame } from '../view';

/** `face` do núcleo (0 cima, 2 direita, 4 baixo, 6 esquerda) → linha da folha. */
export const FACE_ROW: Readonly<Record<number, number>> = { 0: 2, 2: 1, 4: 0, 6: 3 };
/** Ticks da animação de morte (o núcleo pisca até o 21 e some). */
const DEATH_TICKS = 22;

export interface CellRef { col: number; row: number }

/** Célula da folha para a pose de `p` no `tick`; `walk` = contador de passos da visão (`ViewState.walk`). */
export function classicCell(p: { act: PlayerAct; face: 0 | 2 | 4 | 6; actT0: number }, tick: number, walk: number): CellRef {
  const row = FACE_ROW[p.face] ?? 0, t = Math.max(0, tick - p.actT0);
  const dir = (col: number): CellRef => ({ col, row });
  const loop = (r: number, first: number, n: number, ticks: number): CellRef => ({ col: first + (Math.floor(t / ticks) % n), row: r });
  switch (p.act) {
    case 'walk': case 'bad': return dir(walkFrame(walk));
    case 'punch': case 'pPunch': return dir(3);
    case 'detonate': return dir(5);
    case 'lift': case 'throw': return dir(6);
    case 'carryIdle': return dir(7);
    case 'carryWalk': return dir(walkFrame(walk) === 0 ? 7 : 8);
    case 'dying': return { col: Math.min(8, Math.floor((t * 9) / DEATH_TICKS)), row: 4 };
    case 'shocked': return loop(5, 0, 3, 8);
    case 'stunned': return loop(5, 6, 4, 6);
    case 'victory': return loop(6, 0, 8, 8);
    case 'dance': return loop(7, 0, 8, 8);
    default: return dir(0);   // idle, held, launched, pushed, dropped, mounting, dismount
  }
}
