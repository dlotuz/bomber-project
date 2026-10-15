import { drawPowerArena, drawPowerActors, powerBank, PLAYER_DX, PLAYER_DY, POWER_TAG_COLORS } from '../../src/render/power/draw';
import { stripRects, sheetRects, BLOCO, EFEITO, POWER_FIELD_DX, type PowerPack } from '../../src/render/power/pack';
import { createView, updateView } from '../../src/render/view';
import { createRound, makeRng, defaultRules, CODE, cellOf, px, FLAME_PIECE } from '../../src/core';
import type { SpriteBank } from '../../src/render/sprite-bank';

const tagged = (tag: string) => ({ width: 16, height: 16, tag });
function fakePack(): PowerPack {
  return {
    fundo: { width: 320, height: 224, tag: 'fundo' } as never,
    blocos: stripRects(8, 16).map((_, k) => tagged(`bloco${k}`)) as never,
    efeitos: stripRects(64, 16).map((_, k) => tagged(`efeito${k}`)) as never,
    classico: [0, 1, 2, 3, 4].map(s => sheetRects().map((_, k) => ({ width: 33, height: 33, tag: `bomber${s}:${k}` }))) as never,
  };
}
function fakeBank(): SpriteBank {
  const plain = { width: 16, height: 16 };
  const tiles = { floor: plain, floorAlt: plain, hard: plain, wall: plain, soft: plain, burning: [plain, plain], bg: '#000' };
  return {
    bomber: () => ({ width: 16, height: 24, tag: 'fallback-bomber' }), head: () => plain, headCry: () => plain,
    bomb: () => ({ width: 16, height: 16, tag: 'fallback-bomb' }), item: () => plain, flame: () => plain, crown: () => plain,
    trophy: () => plain, clock: () => plain,
    text: (s: string, color: string) => ({ width: s.length * 6, height: 12, tag: `text:${s}|${color}` }),
    plainText: (s: string) => ({ width: s.length * 6, height: 10, tag: `plain:${s}` }),
    tiles: () => tiles,
  } as unknown as SpriteBank;
}
interface Call { tag: string; x: number; y: number }
function fakeCtx() {
  const calls: Call[] = [];
  const ctx = {
    calls, fillStyle: '', globalAlpha: 1,
    fillRect() {}, clearRect() {},
    drawImage(img: { tag?: string }, x: number, y: number) { calls.push({ tag: img.tag ?? '?', x, y }); },
  };
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

describe('drawPowerArena', () => {
  it('fundo em (0,0) e cada bloco no lugar da casa, deslocado 32 px', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const ctx = fakeCtx();
    drawPowerArena(ctx, round, fakePack());
    expect(ctx.calls[0]).toEqual({ tag: 'fundo', x: 0, y: 0 });
    const softs = round.grid.filter(v => v === CODE.SOFT).length;
    expect(softs).toBeGreaterThan(0);
    expect(ctx.calls.filter(c => c.tag === `bloco${BLOCO.parado}`)).toHaveLength(softs);
    const c = round.grid.indexOf(CODE.SOFT), col = c % 17, lin = Math.floor(c / 17);
    expect(ctx.calls).toContainEqual({ tag: `bloco${BLOCO.parado}`, x: 16 * col - 8 + POWER_FIELD_DX, y: 16 * lin + 24 });
  });
  it('queima avança 1 quadro a cada 4 ticks; chama usa a peça do Power', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const burn = cellOf(4, 1), flame = cellOf(5, 3);
    round.grid[burn] = CODE.BURNING; round.cellT0[burn] = round.tick - 9; round.cellAux[burn] = 0;
    round.grid[flame] = CODE.FLAME; round.cellT0[flame] = round.tick - 10; round.cellAux[flame] = FLAME_PIECE.TIP_UP;
    const ctx = fakeCtx();
    drawPowerArena(ctx, round, fakePack());
    expect(ctx.calls).toContainEqual({ tag: `bloco${BLOCO.queima[2]}`, x: 16 * 4 - 8 + 32, y: 16 * 1 + 24 });
    expect(ctx.calls).toContainEqual({ tag: `efeito${EFEITO.explosao + 20}`, x: 16 * 5 - 8 + 32, y: 16 * 3 + 24 });
  });
});

describe('drawPowerActors', () => {
  it('etiquetas na cor do bomber do Power: branco, cinza, vermelho, azul, verde', () => {
    expect(POWER_TAG_COLORS).toEqual(['#ffffff', '#a8a8a8', '#ff5f5f', '#5fa8ff', '#5fe07a']);
  });
  it('desenha os 5 jogadores com a folha da própria vaga, na pose parada, e a etiqueta nP', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const view = createView();
    updateView(view, round, []);
    const ctx = fakeCtx();
    drawPowerActors(ctx, round, view, fakePack(), fakeBank(), [0, 1, 2, 3, 4], 0, [0, 0, 0, 0, 0]);
    for (const p of round.players) {
      const row = ({ 0: 2, 2: 1, 4: 0, 6: 3 } as Record<number, number>)[p.face];
      expect(ctx.calls).toContainEqual({ tag: `bomber${p.slot}:${row * 10}`, x: px(p.x) + PLAYER_DX, y: px(p.y) + PLAYER_DY });
      expect(ctx.calls.some(c => c.tag === `text:${p.slot + 1}P|${POWER_TAG_COLORS[p.slot]}`)).toBe(true);
    }
    expect(ctx.calls.some(c => c.tag === 'fallback-bomber')).toBe(false);
  });
  it('powerBank troca só a bomba pela do Power', () => {
    const b = powerBank(fakeBank(), fakePack());
    expect((b.bomb(0) as unknown as { tag: string }).tag).toBe(`efeito${EFEITO.bomba}`);
    expect((b.bomb(1) as unknown as { tag: string }).tag).toBe(`efeito${EFEITO.bomba + 2}`);
    expect((b.item(3) as unknown as { width: number }).width).toBe(16);
  });
});
