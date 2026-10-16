// Louies do Power, lote 1 (spec 2026-10-15-power-louies-lote1).
import { mkRound, placePx, ride, run, BTN, cx, cy, flameAt } from '../mounts/helpers';
import { cellOf, rollEggType, LOUIE, LOUIE_TYPES, eggCodeOf } from '../../src/core/mounts/core-api';
import { revealEgg, stepOnEgg } from '../../src/core/mounts/eggs';
import { rider, mstate } from '../../src/core/mounts/types';
import { JUMP_STARTUP, JUMP_AIR } from '../../src/core/mounts/abilities/louies';
import { addBomb } from '../../src/core/bombs';
import { CODE, type RoundState } from '../../src/core/types';
import { configFromSetup } from '../../src/game/config';

const louieRound = (): RoundState => { const s = mkRound(); s.rules.louies = true; return s; };

describe('regra louies', () => {
  it('a Clássica PB liga os Louies; as outras fases não (e a regra nem aparece nelas)', () => {
    const setup = { mode: 'ffa' as const, slots: ['human', 'cpu'] as const, teams: [0, 1], chars: [0, 1],
      rules: { cpuLevel: 1 as const, matches: 3, timeIdx: 2, suddenDeath: false, badBomber: false, racer: false } };
    expect(configFromSetup({ ...setup, slots: [...setup.slots], stage: 14 }, false, ['kb', 'kb']).rules.louies).toBe(true);
    expect('louies' in configFromSetup({ ...setup, slots: [...setup.slots], stage: 1 }, false, ['kb', 'kb']).rules).toBe(false);
  });
  it('com louies o ovo sorteia só os 5 Louies (e o ovo guarda o tipo nos 4 bits)', () => {
    const s = louieRound(), seen = new Set<number>();
    for (let i = 0; i < 300; i++) seen.add(rollEggType(s));
    expect([...seen].sort((a, b) => a - b)).toEqual([...LOUIE_TYPES]);
    const c = cellOf(5, 3);
    revealEgg(s, c, []);
    expect(s.grid[c] & 0xfff0).toBe(0x0970);
  });
  it('pisar no ovo monta no Louie certo; montado, outro ovo fica no chão', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(5), cy(3)), c = cellOf(5, 3), d = cellOf(7, 3);
    s.grid[c] = eggCodeOf(LOUIE.GREEN);
    stepOnEgg(s, p, c, []);
    expect(rider(p)?.type).toBe(LOUIE.GREEN);
    rider(p)!.phase = 'riding';
    s.grid[d] = eggCodeOf(LOUIE.BLUE);
    stepOnEgg(s, p, d, []);
    expect(s.grid[d]).toBe(eggCodeOf(LOUIE.BLUE));
    expect(rider(p)!.reserves).toEqual([]);
  });
});

describe('habilidades', () => {
  it('Roxo: todas as bombas em linha e o evento da habilidade', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(5), cy(1));
    p.face = 2; p.bombsCap = 3; p.bombsFree = 3;
    ride(s, 0, LOUIE.PURPLE);
    const ev = run(s, 1, { 0: BTN.Y });
    expect([5, 6, 7, 8].map(c => s.grid[cellOf(c, 1)])).toEqual([CODE.BOMB, CODE.BOMB, CODE.BOMB, CODE.FLOOR]);
    expect(ev).toContainEqual({ type: 'mount', id: 'mount_ability', slot: 0, mount: LOUIE.PURPLE });
    expect(rider(p)!.louieT).toBe(s.tick);
  });
  it('Azul: soca a bomba da frente', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(5), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.BLUE);
    addBomb(s, 1, cellOf(6, 1), { fire: 1, type: 0 });
    const ev = run(s, 1, { 0: BTN.Y });
    expect(s.flyers.some(f => f.kind === 'bomb')).toBe(true);
    expect(ev).toContainEqual({ type: 'mount', id: 'mount_ability', slot: 0, mount: LOUIE.BLUE });
  });
  it('Verde: rola sem parar até bater e ignora o direcional', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(2), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.GREEN);
    run(s, 1, { 0: BTN.Y });
    run(s, 20, { 0: BTN.LEFT });       // o direcional não manda: continua rolando para a direita
    expect(p.x / 256).toBeGreaterThan(cx(6));
    run(s, 40);
    expect(p.x / 256).toBe(cx(14));    // parou na borda da direita do campo
    expect(rider(p)!.dash).toBe(false);
  });
  it('Rosa: pula por cima do bloco 2 casas à frente, invencível no ar', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(4), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.PINK);
    s.grid[cellOf(5, 1)] = CODE.SOFT;
    run(s, 1, { 0: BTN.Y });
    run(s, JUMP_STARTUP + 4);
    expect(p.z).toBeGreaterThan(0);
    flameAt(s, cellOf(5, 1));
    s.grid[cellOf(5, 1)] = CODE.FLAME;
    p.x = cx(5) * 256;
    run(s, 1);
    expect(p.state).toBe('alive');
    expect(rider(p)!.phase).toBe('riding');
    run(s, JUMP_AIR);
    expect([p.x / 256, p.y / 256, p.z]).toEqual([cx(6), cy(1), 0]);
    expect(rider(p)!.jump).toBeUndefined();
  });
  it('Rosa: destino sólido = pula no lugar', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(4), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.PINK);
    s.grid[cellOf(6, 1)] = CODE.SOFT;
    run(s, 1, { 0: BTN.Y });
    run(s, JUMP_STARTUP + JUMP_AIR + 1);
    expect([p.x / 256, p.y / 256]).toEqual([cx(4), cy(1)]);
  });
  it('Amarelo: o bloco desliza até bater, levando o item escondido', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(2), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.YELLOW);
    s.grid[cellOf(3, 1)] = CODE.SOFT;
    s.hidden = [[cellOf(3, 1), 0x01]];
    s.grid[cellOf(9, 1)] = CODE.HARD;
    const ev = run(s, 1, { 0: BTN.Y });
    expect(ev).toContainEqual({ type: 'mount', id: 'mount_ability', slot: 0, mount: LOUIE.YELLOW });
    expect(s.grid[cellOf(3, 1)]).toBe(CODE.FLOOR);
    run(s, 40);
    expect(s.grid[cellOf(8, 1)]).toBe(CODE.SOFT);
    expect(s.hidden).toEqual([[cellOf(8, 1), 0x01]]);
    expect(mstate(s).sliders).toEqual([]);
  });
  it('Amarelo: bloco que bate em bloco para e passa o embalo (reação em cadeia)', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(2), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.YELLOW);
    s.grid[cellOf(3, 1)] = CODE.SOFT;
    s.grid[cellOf(6, 1)] = CODE.SOFT;
    s.grid[cellOf(10, 1)] = CODE.HARD;
    run(s, 1, { 0: BTN.Y });
    run(s, 60);
    expect([3, 4, 5, 6, 7, 8, 9].map(c => s.grid[cellOf(c, 1)] === CODE.SOFT)).toEqual([false, false, true, false, false, false, true]);
  });
  it('Amarelo: chama na casa do bloco deslizando queima o bloco ali', () => {
    const s = louieRound();
    const p = placePx(s, 0, cx(2), cy(1));
    p.face = 2;
    ride(s, 0, LOUIE.YELLOW);
    s.grid[cellOf(3, 1)] = CODE.SOFT;
    run(s, 1, { 0: BTN.Y });
    run(s, 4);
    const b = mstate(s).sliders![0];
    flameAt(s, b.cell);
    run(s, 1);
    expect(mstate(s).sliders).toEqual([]);
    expect(s.grid[b.cell]).toBe(CODE.BURNING);
  });
});
