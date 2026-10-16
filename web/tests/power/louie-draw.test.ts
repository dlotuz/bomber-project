import { drawLouieRider, drawLouieFx, drawPowerSliders, louieCell, LOUIE_DX, LOUIE_DY } from '../../src/render/power/louie';
import { createRound, makeRng, defaultRules, cellOf, px, type RoundState } from '../../src/core';
import { LOUIE, type MountRider } from '../../src/core/mounts/types';
import { fakePack } from './fake-pack';

interface Call { tag: string; x: number; y: number }
function fakeCtx() {
  const calls: Call[] = [];
  const ctx = { calls, globalAlpha: 1, drawImage(img: { tag?: string }, x: number, y: number) { calls.push({ tag: img.tag ?? '?', x, y }); } };
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}
function mounted(type: number, face: 0 | 2 | 4 | 6, extra: Partial<MountRider> = {}): RoundState {
  const s = createRound(1, defaultRules(), makeRng());
  s.tick = 200;
  const p = s.players[0];
  p.face = face; p.moveDir = 8;
  p.mount = { type, slot: 1, phase: 'riding', t0: 100, reserves: [], trail: [], cooldown: 0, remount: false, remountFx: null, ...extra };
  return s;
}

describe('Louie montado', () => {
  it('de frente: cabeça do bomber atrás do Louie, na célula certa', () => {
    const s = mounted(LOUIE.BLUE, 4), p = s.players[0], ctx = fakeCtx();
    expect(drawLouieRider(ctx, s, fakePack(), p, 0)).toBe(true);
    const lx = px(p.x) + LOUIE_DX, ly = px(p.y) + LOUIE_DY;
    expect(ctx.calls).toEqual([{ tag: 'bomber0:68', x: lx + 4, y: ly + 9 - 22 }, { tag: 'louie-azul:0', x: lx, y: ly }]);
  });
  it('de costas: a cabeça vai na frente; cada cor usa a folha dela', () => {
    const s = mounted(LOUIE.PURPLE, 0), ctx = fakeCtx();
    drawLouieRider(ctx, s, fakePack(), s.players[0], 0);
    expect(ctx.calls.map(c => c.tag)).toEqual([`louie-roxo:${2 * 14}`, 'bomber0:78']);
  });
  it('quadros: andando, habilidade, pulo (agachado e no ar) e rolada', () => {
    const s = mounted(LOUIE.PINK, 2), p = s.players[0], r = p.mount as MountRider;
    p.moveDir = 2;
    expect(louieCell(p, r, 200, 13)).toEqual({ row: 1, col: 1 + Math.floor(13 / 6) % 4 });
    r.louieT = 197;
    expect(louieCell(p, r, 200, 13)).toEqual({ row: 1, col: 10 });
    r.jump = { t0: 198, from: 0, to: 0 };
    expect(louieCell(p, r, 200, 0).col).toBe(6);
    expect(louieCell(p, r, 220, 0).col).toBe(5);
    r.jump = undefined; r.dash = true;
    expect(louieCell(p, r, 200, 0).col).toBeGreaterThanOrEqual(9);
  });
  it('fora de um Louie, quem chama desenha o bomber normal', () => {
    const s = createRound(1, defaultRules(), makeRng()), ctx = fakeCtx();
    expect(drawLouieRider(ctx, s, fakePack(), s.players[0], 0)).toBe(false);
    expect(ctx.calls).toEqual([]);
  });
});

describe('efeitos dos Louies', () => {
  it('perdeu o Louie: o Louie nocauteado pisca com o clarão; depois a alma sobe', () => {
    const s = mounted(LOUIE.GREEN, 4, { phase: 'dismount', t0: 200 });
    let ctx = fakeCtx();
    drawLouieFx(ctx, s, fakePack());
    expect(ctx.calls[0].tag).toBe('louie-ko:3');   // 1 + verde (índice 2)
    s.tick = 230;
    ctx = fakeCtx();
    drawLouieFx(ctx, s, fakePack());
    expect(ctx.calls[0].tag.startsWith('louie-alma')).toBe(true);
  });
  it('bloco chutado desliza na base de 320', () => {
    const s = createRound(1, defaultRules(), makeRng());
    s.mountState = { projectiles: [], nextId: 1, bursts: [], sliders: [{ cell: cellOf(4, 1), dir: 2, off: 8, item: -1 }] };
    const ctx = fakeCtx();
    drawPowerSliders(ctx, s, fakePack());
    expect(ctx.calls).toEqual([{ tag: 'bloco0', x: 16 * 4 - 8 + 32 + 8, y: 16 + 24 }]);
  });
});
