// Louies do Power, lote 1 (fase Clássica PB, `rules.louies`; spec 2026-10-15-power-louies-lote1). O Power é compilado
// (YYC) e não publica números: tempos e velocidades daqui são calibrados, não medidos.
import { BURN, CODE, type GameEvent, type Player, type RoundState } from '../../types';
import { faceStep, inField } from '../../units';
import { playerCell } from '../../state';
import { bombAt, bombOccupies } from '../../bombs';
import { kickable, playerOn } from '../../kick';
import { punchBomb } from '../../flyers';
import { LOUIE, mstate, type MountAbility, type MountRider, type Slider } from '../types';
import { cellAt, centerX, centerY, colOf, linOf, placeBombAt } from '../core-api';
import { mev } from '../events';
import { ABILITY_4 } from './type4';

/** Pulo do Rosa: preparação (vulnerável, parado), voo (invencível) e altura máxima. */
export const JUMP_STARTUP = 8, JUMP_AIR = 24, JUMP_PEAK = 20;
/** Rolada do Verde: não para sozinha (só ao bater); o teto só evita laço infinito. */
const ROLL_TICKS = 600;
/** Bloco chutado pelo Amarelo: px por tick. */
export const SLIDE_SPEED = 4;
const TILE = 16;

const used = (s: RoundState, p: Player, r: MountRider, ev: GameEvent[]): void => {
  r.louieT = s.tick;
  ev.push(mev({ id: 'mount_ability', slot: p.slot, mount: r.type }));
};

/** Azul: soca a bomba da frente (como o tipo 9 do SB4 e o item Soco). */
export const LOUIE_BLUE: MountAbility = {
  type: LOUIE.BLUE,
  yEndsTick: true,
  onY(s, p, r, ev) { if (punchBomb(s, p, ev, true)) used(s, p, r, ev); return true; },
};

/** Roxo: todas as bombas disponíveis em linha a partir da própria casa (como o tipo C do SB4 e o item Linha). */
export const LOUIE_PURPLE: MountAbility = {
  type: LOUIE.PURPLE,
  onY(s, p, r, ev) {
    if (p.disease === 0x24 || p.disease === 0x25) return true;
    let cell = cellAt(p.x, p.y), n = 0;
    while (p.bombsFree > 0 && cell >= 0 && cell < s.grid.length && s.grid[cell] === CODE.FLOOR) {
      if (!placeBombAt(s, p, cell, ev)) break;
      cell = faceStep(cell, p.face); n++;
    }
    if (n > 0) used(s, p, r, ev);
    return true;
  },
};

/** Verde: rola na direção da face até não conseguir andar, sem controle (a investida do tipo 4 sem o teto). Os itens
 *  do caminho são pegos normalmente (a coleta roda depois do movimento). */
export const LOUIE_GREEN: MountAbility = {
  type: LOUIE.GREEN,
  yEndsTick: true,
  onY(s, p, r, ev) {
    if (r.dash) return true;
    r.dash = true; r.dashLeft = ROLL_TICKS; r.dashT = s.tick;
    used(s, p, r, ev);
    return true;
  },
  drive: ABILITY_4.drive,
};

/** Destino do pulo: 2 casas à frente; fora do campo ou sólido (bloco, pilar, pressão — bomba pode) = pula no lugar. */
function jumpTarget(s: RoundState, from: number, face: number): number {
  const to = faceStep(faceStep(from, face), face);
  if (!inField(colOf(to), linOf(to))) return from;
  const v = s.grid[to];
  return (v & 0x8000) !== 0 && v !== CODE.BOMB ? from : to;
}

/** Rosa: pula 2 casas por cima de 1 obstáculo ou de chamas. Parado e vulnerável na preparação; invencível no ar. */
export const LOUIE_PINK: MountAbility = {
  type: LOUIE.PINK,
  yEndsTick: true,
  onY(s, p, r, ev) {
    if (r.jump) return true;
    const from = playerCell(p);
    if (from < 0) return true;
    p.x = centerX(colOf(from)); p.y = centerY(linOf(from));
    r.jump = { t0: s.tick, from, to: jumpTarget(s, from, p.face) };
    used(s, p, r, ev);
    return true;
  },
  drive(s, p, r) {
    const j = r.jump;
    if (!j) return false;
    p.moveDir = 8;
    const a = s.tick - j.t0 - JUMP_STARTUP;
    if (a < 0) return true;                                          // preparação: parado
    const x0 = centerX(colOf(j.from)), y0 = centerY(linOf(j.from)), x1 = centerX(colOf(j.to)), y1 = centerY(linOf(j.to));
    if (a >= JUMP_AIR) {                                             // pouso
      p.x = x1; p.y = y1; p.z = 0; r.jump = undefined;
      return true;
    }
    p.x = x0 + Math.trunc(((x1 - x0) * a) / JUMP_AIR);
    p.y = y0 + Math.trunc(((y1 - y0) * a) / JUMP_AIR);
    p.z = Math.round((JUMP_PEAK * 4 * a * (JUMP_AIR - a)) / (JUMP_AIR * JUMP_AIR));
    return true;
  },
};
/** No ar (fora do chão, depois da preparação): a chama não pega. */
export const louieInAir = (p: Player, r: MountRider | null): boolean => !!r?.jump && p.z > 0;

const sliderAt = (s: RoundState, cell: number): boolean => (mstate(s).sliders ?? []).some(b => b.cell === cell);

/** Tira o bloco destrutível da casa e o põe deslizando (com o item escondido dele). */
function kickSoft(s: RoundState, cell: number, dir: 0 | 2 | 4 | 6): void {
  s.grid[cell] = CODE.FLOOR;
  const i = s.hidden.findIndex(h => h[0] === cell);
  const item = i >= 0 ? s.hidden.splice(i, 1)[0][1] : -1;
  (mstate(s).sliders ??= []).push({ cell, dir, off: 0, item });
}

/** O bloco volta a ser bloco na casa onde parou (o item escondido também). */
function settle(s: RoundState, b: Slider): void {
  s.grid[b.cell] = CODE.SOFT;
  if (b.item >= 0) s.hidden.push([b.cell, b.item]);
}

/** Amarelo: chuta o bloco destrutível da frente (desliza até bater; bloco que bate em bloco passa o embalo). Bomba
 *  parada na frente: chuta a bomba. */
export const LOUIE_YELLOW: MountAbility = {
  type: LOUIE.YELLOW,
  yEndsTick: true,
  onY(s, p, r, ev) {
    const here = playerCell(p);
    if (here < 0) return true;
    const front = faceStep(here, p.face);
    if (s.grid[front] === CODE.SOFT && !sliderAt(s, front)) {
      kickSoft(s, front, p.face);
      used(s, p, r, ev);
    } else if (s.grid[front] === CODE.BOMB) {
      const b = bombAt(s, front);
      if (b && b.state === 'idle' && kickable(s, p, b)) {
        b.state = 'kicked'; b.dir = p.face; b.step = 0; b.kickedBy = p.slot; b.turn = -1;
        ev.push({ type: 'bomb_kicked', slot: p.slot });
        used(s, p, r, ev);
      }
    }
    return true;
  },
};

/** Um tick dos blocos chutados: chama na casa queima o bloco ali; na casa, decide se segue, passa o embalo ou para. */
export function tickSliders(s: RoundState): void {
  const ms = s.mountState as { sliders?: Slider[] } | null;
  if (!ms?.sliders?.length) return;
  const next: Slider[] = [];
  const queue = [...ms.sliders];
  ms.sliders = next;
  for (const b of queue) {
    if ((s.grid[b.cell] & CODE.FLAME) !== 0) {                       // a explosão pega o bloco: queima onde está
      s.grid[b.cell] = CODE.BURNING; s.cellT0[b.cell] = s.tick; s.cellAux[b.cell] = BURN.SOFT;
      if (b.item >= 0) s.hidden.push([b.cell, b.item]);
      continue;
    }
    if (b.off === 0) {
      const n = faceStep(b.cell, b.dir);
      const v = inField(colOf(n), linOf(n)) ? s.grid[n] : CODE.HARD;
      if (v === CODE.SOFT && !next.some(o => o.cell === n) && !queue.some(o => o !== b && o.cell === n)) {
        settle(s, b);                                                // bate em outro bloco: para e passa o embalo
        kickSoft(s, n, b.dir);
        continue;
      }
      if (v !== CODE.FLOOR || bombOccupies(s, n) || playerOn(s, n) || next.some(o => o.cell === n)) { settle(s, b); continue; }
    }
    b.off += SLIDE_SPEED;
    if (b.off >= TILE) { b.cell = faceStep(b.cell, b.dir); b.off = 0; }
    next.push(b);
  }
}

export const LOUIE_ABILITIES: Record<number, MountAbility> = {
  [LOUIE.BLUE]: LOUIE_BLUE, [LOUIE.PINK]: LOUIE_PINK, [LOUIE.GREEN]: LOUIE_GREEN, [LOUIE.YELLOW]: LOUIE_YELLOW, [LOUIE.PURPLE]: LOUIE_PURPLE,
};
