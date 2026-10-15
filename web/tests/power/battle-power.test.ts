import { battleScreen } from '../../src/screens/battle';
import { createMatchSession, resetCarry } from '../../src/game/match-session';
import { parseConfig } from '../../src/game/config';
import { powerState } from '../../src/render/power/pack';
import { fakePack } from './fake-pack';
import { mkApp } from '../screens/helpers';

function withPack(on: boolean): void { powerState.pack = on ? fakePack() : null; }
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
