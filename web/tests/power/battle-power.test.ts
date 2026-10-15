import { battleScreen } from '../../src/screens/battle';
import { createMatchSession, resetCarry } from '../../src/game/match-session';
import { parseConfig } from '../../src/game/config';
import { powerState, stripRects, sheetRects } from '../../src/render/power/pack';
import { mkApp } from '../screens/helpers';

const img = (w: number, h: number) => ({ width: w, height: h });
function withPack(on: boolean): void {
  powerState.pack = on ? {
    fundo: img(320, 224) as never,
    blocos: stripRects(8, 16).map(() => img(16, 16)) as never,
    efeitos: stripRects(64, 16).map(() => img(16, 16)) as never,
    classico: [0, 1, 2, 3, 4].map(() => sheetRects().map(() => img(33, 33))) as never,
  } : null;
}
const start = (q: string) => {
  const env = mkApp();
  return battleScreen(env.app, createMatchSession(parseConfig(q)));
};

beforeEach(() => resetCarry());
afterEach(() => withPack(false));

describe('batalha na fase Clássica PB', () => {
  it('com o pacote: base de 320, campo deslocado 32 px e sem os efeitos de pixel', () => {
    withPack(true);
    const b = start('?quick&stage=14&players=3&humans=1');
    expect(b.baseWidth?.()).toBe(320);
    expect(b.fieldDx()).toBe(32);
    expect(b.fx?.()).toBeNull();
  });
  it('sem o pacote: cai no desenho da fase 1 (base de 256, sem deslocamento)', () => {
    withPack(false);
    const b = start('?quick&stage=14&players=3&humans=1');
    expect(b.baseWidth?.()).toBe(256);
    expect(b.fieldDx()).toBe(0);
  });
  it('as outras fases não mudam', () => {
    withPack(true);
    const b = start('?quick&stage=1&players=3&humans=1');
    expect(b.baseWidth?.()).toBe(256);
    expect(b.fieldDx()).toBe(0);
  });
});
