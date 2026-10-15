import { drawPowerItems, powerItemFrame, createPowerFx, powerFxUpdate } from '../../src/render/power/items';
import { createRound, makeRng, defaultRules, cellOf, itemCode, px, ITEM } from '../../src/core';
import { fakePack } from './fake-pack';

interface Call { tag: string; x: number; y: number }
function fakeCtx() {
  const calls: Call[] = [];
  const ctx = { calls, globalAlpha: 1, drawImage(img: { tag?: string }, x: number, y: number) { calls.push({ tag: img.tag ?? '?', x, y }); } };
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

describe('powerItemFrame: item do Crown Blast → ícone do Power', () => {
  it('itens comuns, caveiras, ovos e os sem equivalente', () => {
    expect([ITEM.BOMB, ITEM.FIRE, ITEM.SPEED, ITEM.KICK, ITEM.PUNCH, ITEM.GLOVE, ITEM.REMOTE, ITEM.PIERCE, ITEM.FULL_FIRE, ITEM.HEART]
      .map(powerItemFrame)).toEqual([1, 2, 3, 64, 66, 67, 16, 17, 100, 12]);
    expect([ITEM.PASS_BOMB, ITEM.PASS_SOFT, ITEM.VEST, ITEM.P].map(powerItemFrame)).toEqual([10, 11, 15, 70]);
    expect([0x21, 0x2c].map(powerItemFrame)).toEqual([13, 13]);
    expect([0x30, 0x3f].map(powerItemFrame)).toEqual([113, 113]);
    expect([ITEM.CLOCK, ITEM.COSTUME, ITEM.STAR].map(powerItemFrame)).toEqual([0, 0, 0]);
  });
});

describe('drawPowerItems', () => {
  it('item na grade: moldura girando e ícone na casa; surgimento só nos primeiros 18 ticks', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const c = cellOf(4, 1);
    round.grid[c] = itemCode(ITEM.KICK);
    round.tick = 100; round.cellT0[c] = 95;
    let ctx = fakeCtx();
    drawPowerItems(ctx, round, fakePack(), null);
    const x = 16 * 4 - 8, y = 16 * 1 + 24;
    expect(ctx.calls).toEqual([
      { tag: `moldura:${Math.floor(100 / 4) % 6}`, x, y },
      { tag: 'itens:64', x, y },
      { tag: `surge:${Math.floor(5 / 3)}`, x: x - 4, y: y - 2 },
    ]);
    round.tick = 95 + 18;
    ctx = fakeCtx();
    drawPowerItems(ctx, round, fakePack(), null);
    expect(ctx.calls.some(k => k.tag.startsWith('surge'))).toBe(false);
  });
  it('coleta: o efeito sai na casa de quem pegou por 14 ticks', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const fx = createPowerFx(), p = round.players[0];
    round.tick = 10;
    powerFxUpdate(fx, round, [{ type: 'item_picked', slot: 0, item: ITEM.BOMB }]);
    round.tick = 13;
    const ctx = fakeCtx();
    drawPowerItems(ctx, round, fakePack(), fx);
    expect(ctx.calls).toContainEqual({ tag: 'pega:3', x: px(p.x) - 7, y: px(p.y) - 7 - 16 });
    round.tick = 24;
    powerFxUpdate(fx, round, []);
    expect(fx.picks).toEqual([]);
  });
});
