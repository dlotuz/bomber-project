// Desenhista Power da fase Clássica PB (spec 2026-10-14-power-classica §5). A arena vai na base de 320×224; o resto
// (itens, bombas, montarias, HUD) sai do desenho sem ROM (`drawRound`) num canvas de 256×224 que a batalha sobrepõe em
// x = POWER_FIELD_DX, e os jogadores do Power vão por cima, nesse mesmo canvas.
import { BURN, CODE, GRID_H, GRID_W, cellOf, invisibleVisible, px, type RoundState } from '../../core';
import type { SpriteBank } from '../sprite-bank';
import { drawRound } from '../draw-game';
import { flameShrink, type ViewState } from '../view';
import type { HdSkip } from '../hdart/cover';
import { BLOCO, EFEITO, POWER_FIELD_DX, type PowerPack } from './pack';
import { classicCell, FACE_ROW } from './anim';
import { drawPowerItems, type PowerFx } from './items';
import { drawLouieFx, drawLouieRider, drawPowerSliders } from './louie';

/** Canto da célula 33×33 do bomber em relação ao centro (`px(x)`, `px(y)`): corpo em x 8–23, pés em y≈30. */
export const PLAYER_DX = -16;
export const PLAYER_DY = -23;
/** O que `drawRound` pula: arena, chamas, itens, ovos e HUD são do Power (na base ou aqui), e os jogadores também. */
const POWER_SKIP: HdSkip = new Set(['arena', 'flames', 'players', 'items', 'eggs', 'hud']);
/** Item queimado (`spr_burnt_item`, 16×32, origem (0,16)): 8 quadros nos 24 ticks da queima. */
const ITEM_BURN_TICKS = 3;
const TEAM_TAG_COLORS = ['#ff5f5f', '#ffffff'];
/** Etiqueta "nP" na cor do bomber do Power de cada vaga (branco, preto em cinza para ler no piso, vermelho, azul, verde). */
export const POWER_TAG_COLORS = ['#ffffff', '#a8a8a8', '#ff5f5f', '#5fa8ff', '#5fe07a'];
const HUD_BOTTOM = 24;
const DEATH_TICKS = 22;
/** Montado, a cabeça fica mais alta: a etiqueta sobe junto. */
const RIDER_TAG_UP = 14;
/** Peça de chama do núcleo (`FLAME_PIECE`) → 1º quadro da peça em `spr_explosion`. */
const PIECE_FRAME = [0, 8, 4, 8, 4, 20, 12, 24, 16];
/** Afinamento do desenho sem ROM (0 cheio .. 2 fino) → quadro da peça no Power (0 grossa .. 3 fina). */
const SHRINK_FRAME = [0, 1, 3];

/** Arena da rodada na base de 320×224: fundo pronto, blocos, chamas. */
export function drawPowerArena(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack): void {
  ctx.drawImage(pack.fundo, 0, 0);
  for (let lin = 1; lin < GRID_H - 1; lin++) for (let col = 2; col < GRID_W - 2; col++) {
    const c = cellOf(col, lin), v = round.grid[c];
    const x = 16 * col - 8 + POWER_FIELD_DX, y = 16 * lin + 24;
    if (v === CODE.SOFT) ctx.drawImage(pack.blocos[BLOCO.parado], x, y);
    else if (v === CODE.PRESSURE) ctx.drawImage(pack.blocos[BLOCO.pressao], x, y);
    else if (v === CODE.BURNING) {
      const age = round.tick - round.cellT0[c];
      if (round.cellAux[c] === BURN.SOFT) ctx.drawImage(pack.blocos[BLOCO.queima[Math.min(BLOCO.queima.length - 1, Math.floor(age / 4))]], x, y);
      else {
        const f = pack.tiras['item-queima'];
        ctx.drawImage(f[Math.max(0, Math.min(f.length - 1, Math.floor(age / ITEM_BURN_TICKS)))], x, y - 16);
      }
    } else if (v === CODE.FLAME) {
      const f = PIECE_FRAME[round.cellAux[c]] ?? 0, s = SHRINK_FRAME[flameShrink(round.tick - round.cellT0[c])];
      ctx.drawImage(pack.efeitos[EFEITO.explosao + f + s], x, y);
    } else if (v === CODE.FALLING) { ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(x + 2, y + 10, 12, 5); }
  }
  drawPowerSliders(ctx, round, pack);   // blocos chutados pelo Louie Amarelo
}

/** O banco do desenho sem ROM com a bomba do Power (o resto continua o mesmo). */
export function powerBank(bank: SpriteBank, pack: PowerPack): SpriteBank {
  const b = Object.create(bank) as SpriteBank;
  b.bomb = (f: number) => pack.efeitos[EFEITO.bomba + ((f * 2) & 3)] as HTMLCanvasElement;
  return b;
}

/** Itens, bombas, montarias e HUD (desenho sem ROM, sem arena/chamas/jogadores) e os jogadores do Power, no canvas
 *  de 256×224 que a batalha sobrepõe em x = POWER_FIELD_DX. */
export function drawPowerActors(actors: CanvasRenderingContext2D, round: RoundState, view: ViewState, pack: PowerPack,
  bank: SpriteBank, chars: number[], frame: number, crowns: number[], fx: PowerFx | null = null): void {
  drawRound(actors, round, view, powerBank(bank, pack), chars, frame, crowns, { skip: POWER_SKIP });
  drawPowerItems(actors, round, pack, fx);
  drawPowerPlayers(actors, round, view, pack, bank);
}

function drawPowerPlayers(ctx: CanvasRenderingContext2D, round: RoundState, view: ViewState, pack: PowerPack, bank: SpriteBank): void {
  const shown = round.players.filter(p => p.present && (p.state === 'alive' || p.state === 'dying'))
    .sort((p, q) => p.y - q.y || p.z - q.z || p.slot - q.slot);
  for (const p of shown) {
    if (p.state === 'dying' && round.tick - p.hitT0 >= DEATH_TICKS) continue;
    if (p.state === 'alive' && (!invisibleVisible(p) || (p.inv & 2) !== 0)) continue;
    const x = px(p.x) + PLAYER_DX;
    let y = px(p.y) + PLAYER_DY - p.z;
    if (p.state === 'alive' && drawLouieRider(ctx, round, pack, p, view.walk[p.slot])) y -= RIDER_TAG_UP;   // montado num Louie
    else {
      const { col, row } = classicCell(p, round.tick, view.walk[p.slot]);
      ctx.drawImage(pack.classico[p.slot % pack.classico.length][row * 10 + col], x, y);
    }
    if (p.state === 'alive') {
      const color = round.rules.mode === 'team' ? TEAM_TAG_COLORS[p.team] : POWER_TAG_COLORS[p.slot % POWER_TAG_COLORS.length];
      const tag = bank.text(`${p.slot + 1}P`, color);
      ctx.drawImage(tag, px(p.x) + 1 - Math.floor(tag.width / 2), Math.max(HUD_BOTTOM, y + 7 - tag.height - 1));
    }
  }
  drawLouieFx(ctx, round, pack);   // ovo estourando ao chocar, Louie nocauteado e a alma
  // Bomber Vingador: o bomber do Power semitransparente, parado na direção dele
  ctx.globalAlpha = 0.7;
  for (const b of round.bad) ctx.drawImage(pack.classico[b.slot % pack.classico.length][(FACE_ROW[b.face] ?? 0) * 10], b.x - 1 + PLAYER_DX, b.y + PLAYER_DY);
  ctx.globalAlpha = 1;
}
