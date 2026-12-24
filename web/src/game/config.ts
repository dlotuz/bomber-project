import { CHAR_COUNT } from '../render/art/charskins';
import { defaultRules, type Rules } from './core-api';
import { STAGE_MAX, isPowerStage } from './stages';
import { hasPowerKey, type DeviceId, type KeyMap, type PadMap } from '../input/input';
import type { DevScenario } from './dev-scenario';

export type SlotKind = 'human' | 'cpu' | 'off';
/** Formato estrutural de `Setup` (app/settings.ts), para não depender da ordem de merge. */
export interface SetupLike {
  mode: 'ffa' | 'team'; slots: readonly SlotKind[]; teams: readonly number[];
  rules: { cpuLevel: 0 | 1 | 2; matches: number; timeIdx: number; suddenDeath: boolean; badBomber: boolean; racer: boolean };
  chars: readonly number[]; stage: number;
}
export interface GameConfig {
  rules: Rules; stage: number; chars: number[]; humans: boolean[]; devices: DeviceId[]; seed: number | null;
  /** Teste (?montaria=N, N em hexa 1–F): os jogadores humanos começam cada rodada montados nesse tipo. */
  devMount?: number;
  /** Teste (?limpo): cada rodada começa sem os blocos destrutíveis. */
  devClear?: boolean;
  /** Teste (?crono): cronômetro em cima de cada bomba e tempo da última explosão. */
  devClock?: boolean;
  /** Teste (?cenario=chute): cenário montado (game/dev-scenario.ts). */
  devScenario?: DevScenario;
}
const DEFAULT_DEVICES: DeviceId[] = ['kb', 'kb', 'gp0', 'gp1', 'gp2'];

export const activeCount = (slots: readonly SlotKind[]): number => slots.filter(k => k !== 'off').length;
export const canStart = (slots: readonly SlotKind[]): boolean => activeCount(slots) >= 2;

/** Regras extras que vêm das Opções (não do menu de regras). */
export type ExtraRules = Partial<Pick<Rules, 'gloveEscape' | 'throwStun' | 'sleepTicks' | 'allMounts' | 'powerKey'>>;

/** As regras extras a partir das Opções e dos controles atuais (início da partida e mudança na pausa). */
export function extrasFromSettings(o: { gloveEscape: number; throwStun: boolean; sleepSec: number; allMounts: boolean },
  devices: readonly DeviceId[], keymaps: readonly (KeyMap | undefined)[], padmaps: readonly (PadMap | undefined)[]): ExtraRules {
  return {
    gloveEscape: o.gloveEscape, throwStun: o.throwStun, sleepTicks: o.sleepSec * 60, allMounts: o.allMounts,
    powerKey: devices.map((d, i) => hasPowerKey(d, keymaps[i], padmaps[i])),
  };
}

export function configFromSetup(setup: SetupLike, randomSpawns: boolean, devices: readonly DeviceId[], seed: number | null = null,
  extras: ExtraRules = {}): GameConfig {
  const r = setup.rules;
  const rules: Rules = {
    ...defaultRules(), cpuLevel: r.cpuLevel, matches: r.matches, timeIdx: r.timeIdx, suddenDeath: r.suddenDeath,
    badBomber: r.badBomber, racer: r.racer, randomSpawns, ...extras, mode: setup.mode, teams: [...setup.teams],
    active: setup.slots.map(k => k !== 'off'),
    ...(isPowerStage(setup.stage) ? { louies: true } : {}),   // Clássica PB: ovos dos Louies do Power
  };
  return { rules, stage: setup.stage, chars: [...setup.chars], humans: setup.slots.map(k => k === 'human'),
    devices: [...devices], seed };
}

const int = (v: string | null, def: number, min: number, max: number): number => {
  const n = v === null ? NaN : Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
/** Partida rápida pela URL (?quick): stage, players, matches, time, level, mode, sd, bad, racer, spawns, chars, seed, humans,
 *  allmounts (0 = só os 7 tipos do Battle; padrão 13), montaria (tipo em hexa: humanos começam montados, para testes). */
export function parseConfig(search: string): GameConfig {
  const q = new URLSearchParams(search);
  // ?cenario=chute: montaria do chute (A) contra dois bonecos parados (game/dev-scenario.ts)
  if (q.get('cenario') === 'chute') {
    for (const [k, v] of [['players', '3'], ['humans', '1'], ['time', '4'], ['matches', '5'], ['montaria', 'a']]) if (!q.has(k)) q.set(k, v);
    q.set('limpo', '');
  }
  const players = int(q.get('players'), 5, 2, 5);
  const humansN = int(q.get('humans'), 5, 0, 5);
  const raw = (q.get('chars') ?? '').split(',').map(s => Number.parseInt(s, 10));
  const setup: SetupLike = {
    mode: q.get('mode') === 'team' ? 'team' : 'ffa',
    slots: [0, 1, 2, 3, 4].map(i => (i >= players ? 'off' : i < humansN ? 'human' : 'cpu')),
    teams: [0, 1, 0, 1, 0],
    rules: { cpuLevel: int(q.get('level'), 1, 0, 2) as 0 | 1 | 2, matches: int(q.get('matches'), 3, 1, 5), timeIdx: int(q.get('time'), 2, 0, 4),
      suddenDeath: q.get('sd') === '1', badBomber: q.get('bad') === '1', racer: q.get('racer') === '1' },
    chars: [0, 1, 2, 3, 4].map(i => (Number.isInteger(raw[i]) && raw[i] >= 0 && raw[i] < CHAR_COUNT ? raw[i] : i)),
    stage: int(q.get('stage'), 1, 1, STAGE_MAX),
  };
  const cfg = configFromSetup(setup, q.get('spawns') === '1', DEFAULT_DEVICES, q.has('seed') ? int(q.get('seed'), 0, 0, 0xffff) : null,
    { allMounts: q.get('allmounts') !== '0' });
  const m = Number.parseInt(q.get('montaria') ?? '', 16);
  if ((m >= 1 && m <= 15) || (m >= 0x11 && m <= 0x15)) cfg.devMount = m;   // 11..15 = Louies do Power
  if (q.has('limpo')) cfg.devClear = true;
  if (q.has('crono')) cfg.devClock = true;
  if (q.get('cenario') === 'chute') cfg.devScenario = 'chute';
  return cfg;
}
