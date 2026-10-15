import { drawPowerHud, drawPowerBanners } from '../../src/render/power/hud';
import { createRound, makeRng, defaultRules } from '../../src/core';
import { fakePack } from './fake-pack';

interface Call { tag: string; x: number; y: number }
/** drawImage com 3 ou 9 argumentos: guarda o destino. */
function fakeCtx() {
  const calls: Call[] = [];
  const ctx = {
    calls, globalAlpha: 1,
    drawImage(img: { tag?: string }, ...a: number[]) {
      const [x, y] = a.length >= 8 ? [a[4], a[5]] : [a[0], a[1]];
      calls.push({ tag: img.tag ?? '?', x, y });
    },
  };
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

describe('drawPowerHud', () => {
  it('barra, relógio m:ss, rosto e vitórias de cada vaga', () => {
    const round = createRound(1, defaultRules(), makeRng());
    round.clock.sec = 2 * 60 + 43;
    round.tick = 0;   // dois-pontos aceso
    const ctx = fakeCtx();
    drawPowerHud(ctx, round, fakePack(), [0, 1, 2, 0, 3]);
    expect(ctx.calls[0]).toEqual({ tag: 'hud:0', x: 0, y: 0 });
    expect(ctx.calls.slice(1, 5)).toEqual([
      { tag: 'relogio:2', x: 8, y: 4 }, { tag: 'relogio:10', x: 16, y: 4 }, { tag: 'relogio:4', x: 24, y: 4 }, { tag: 'relogio:3', x: 32, y: 4 },
    ]);
    for (const p of round.players) {
      const x = 50 + 21 * p.slot;
      expect(ctx.calls).toContainEqual({ tag: `bomber${p.slot}:68`, x, y: 5 });
      expect(ctx.calls).toContainEqual({ tag: `digitos:${[0, 1, 2, 0, 3][p.slot]}`, x: x + 9, y: 12 });
    }
  });
  it('dois-pontos piscam e o relógio congelado vira ∞', () => {
    const round = createRound(1, defaultRules(), makeRng());
    round.tick = 30;
    let ctx = fakeCtx();
    drawPowerHud(ctx, round, fakePack(), [0, 0, 0, 0, 0]);
    expect(ctx.calls[2].tag).toBe('relogio:12');
    round.clock.sec = 600;
    ctx = fakeCtx();
    drawPowerHud(ctx, round, fakePack(), [0, 0, 0, 0, 0]);
    expect(ctx.calls[1]).toEqual({ tag: 'relogio:13', x: 8, y: 4 });
    expect(ctx.calls[2].tag.startsWith('relogio')).toBe(false);
  });
});

describe('drawPowerBanners', () => {
  it('HURRY UP com as letras do Power e TIME UP centrado', () => {
    const ctx = fakeCtx();
    drawPowerBanners(ctx, fakePack(), { hurry: { x: 100, y: 120 }, timeUp: { y: 104 } });
    expect(ctx.calls.filter(c => c.tag.startsWith('hurry')).map(c => c.tag)).toEqual(['hurry:0', 'hurry:1', 'hurry:2', 'hurry:2', 'hurry:3', 'hurry:1', 'hurry:4']);
    expect(ctx.calls[0]).toEqual({ tag: 'hurry:0', x: 100 + 64 - 18, y: 120 + 8 - 24 });
    expect(ctx.calls.at(-1)).toEqual({ tag: 'time-up:0', x: 32, y: 104 + 8 - 64 });
  });
});
