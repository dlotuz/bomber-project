import { classicCell, FACE_ROW } from '../../src/render/power/anim';
import type { PlayerAct } from '../../src/core/types';

const ACTS: PlayerAct[] = ['idle', 'walk', 'lift', 'carryIdle', 'carryWalk', 'throw', 'punch', 'pPunch', 'detonate', 'stunned',
  'dying', 'victory', 'mounting', 'dismount', 'launched', 'pushed', 'shocked', 'dance', 'bad', 'held', 'dropped'];
const FACES = [0, 2, 4, 6] as const;
const at = (act: PlayerAct, face: 0 | 2 | 4 | 6 = 4, t = 0, walk = 0) => classicCell({ act, face, actT0: 100 }, 100 + t, walk);

describe('classicCell: ação do núcleo → célula da folha do Power', () => {
  it('direções: face 0 cima, 2 direita, 4 baixo, 6 esquerda → linhas 2, 1, 0, 3', () => {
    expect(FACE_ROW).toEqual({ 0: 2, 2: 1, 4: 0, 6: 3 });
    expect(at('idle', 0)).toEqual({ col: 0, row: 2 });
    expect(at('idle', 6)).toEqual({ col: 0, row: 3 });
  });
  it('toda ação, em toda direção e em vários tempos, cai dentro da folha 10×8', () => {
    for (const act of ACTS) for (const face of FACES) for (const t of [0, 5, 21, 40, 200]) for (const walk of [0, 9, 17]) {
      const c = at(act, face, t, walk);
      expect(c.col, `${act}/${face}/${t}`).toBeGreaterThanOrEqual(0);
      expect(c.col).toBeLessThan(10);
      expect(c.row).toBeGreaterThanOrEqual(0);
      expect(c.row).toBeLessThan(8);
    }
  });
  it('andando: colunas pela sequência de passos (walkFrame 1, 0, 2, 0)', () => {
    expect([0, 1, 9, 17, 25].map(w => at('walk', 4, 0, w).col)).toEqual([0, 1, 0, 2, 0]);
  });
  it('soco, detonar, levantar, carregar', () => {
    expect(at('punch').col).toBe(3);
    expect(at('pPunch').col).toBe(3);
    expect(at('detonate').col).toBe(5);
    expect(at('lift').col).toBe(6);
    expect(at('throw').col).toBe(6);
    expect(at('carryIdle').col).toBe(7);
    expect([0, 1, 9].map(w => at('carryWalk', 4, 0, w).col)).toEqual([7, 8, 7]);
  });
  it('morte: linha 4, colunas 0 a 8 em 22 ticks', () => {
    expect(at('dying', 4, 0)).toEqual({ col: 0, row: 4 });
    expect(at('dying', 4, 21)).toEqual({ col: 8, row: 4 });
    expect(at('dying', 4, 60)).toEqual({ col: 8, row: 4 });
  });
  it('chocado, atordoado, vitória e dança', () => {
    expect([0, 8, 16, 24].map(t => at('shocked', 4, t).col)).toEqual([0, 1, 2, 0]);
    expect([0, 6, 12, 18, 24].map(t => at('stunned', 4, t))).toEqual([6, 7, 8, 9, 6].map(col => ({ col, row: 5 })));
    expect(at('victory', 4, 8 * 9)).toEqual({ col: 1, row: 6 });
    expect(at('dance', 4, 8)).toEqual({ col: 1, row: 7 });
  });
});
