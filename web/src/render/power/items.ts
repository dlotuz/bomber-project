// Itens do Power na fase Clássica PB (spec 2026-10-15-power-partida-completa §2): ícone de `spr_item` sobre a moldura
// animada `spr_item_frame`, surgimento (`spr_item_spawn`) e coleta (`spr_item_pick`). Coordenadas da base de 256.
import { GRID_H, GRID_W, ITEM, cellOf, isEggCode, isItemCode, itemOfCode, px, type GameEvent, type RoundState } from '../../core';
import type { PowerPack } from './pack';
import { drawPowerEgg } from './louie';

/** Item do Crown Blast → quadro de `spr_item` (id do item no Power + 1; 0 = "?"). */
const FRAME: Readonly<Record<number, number>> = {
  [ITEM.BOMB]: 1, [ITEM.FIRE]: 2, [ITEM.SPEED]: 3, [ITEM.PASS_BOMB]: 10, [ITEM.PASS_SOFT]: 11, [ITEM.HEART]: 12,
  [ITEM.VEST]: 15, [ITEM.REMOTE]: 16, [ITEM.PIERCE]: 17, [ITEM.KICK]: 64, [ITEM.PUNCH]: 66, [ITEM.GLOVE]: 67,
  [ITEM.P]: 70, [ITEM.FULL_FIRE]: 100,
};
const SKULL_FRAME = 13, EGG_FRAME = 113;
export const powerItemFrame = (id: number): number =>
  id >= 0x21 && id <= 0x2f ? SKULL_FRAME : id >= ITEM.EGG && id <= 0x3f ? EGG_FRAME : FRAME[id] ?? 0;

/** Ticks por quadro: moldura girando, surgimento (6 quadros) e coleta (14 quadros a 60 fps). */
const FRAME_TICKS = 4, SPAWN_TICKS = 3, SPAWN_FRAMES = 6, PICK_FRAMES = 14;

/** Efeitos de item que o núcleo não guarda: a coleta (na casa de quem pegou). */
export interface PowerFx { picks: { x: number; y: number; t0: number }[] }
export const createPowerFx = (): PowerFx => ({ picks: [] });

/** Depois de cada tick: registra as coletas e esquece as que já terminaram. */
export function powerFxUpdate(fx: PowerFx, round: RoundState, ev: readonly GameEvent[]): void {
  fx.picks = fx.picks.filter(p => round.tick - p.t0 < PICK_FRAMES);
  for (const e of ev) {
    if (e.type !== 'item_picked') continue;
    const p = round.players[e.slot];
    if (p) fx.picks.push({ x: px(p.x) - 7, y: px(p.y) - 7, t0: round.tick });
  }
}

function drawItem(ctx: CanvasRenderingContext2D, pack: PowerPack, id: number, x: number, y: number, tick: number): void {
  const moldura = pack.tiras.moldura;
  ctx.drawImage(moldura[Math.floor(tick / FRAME_TICKS) % (moldura.length - 1)], x, y);   // o último quadro é o clarão
  ctx.drawImage(pack.tiras.itens[powerItemFrame(id)], x, y);
}

/** Itens na grade (com o surgimento), itens voando e o efeito de coleta. */
export function drawPowerItems(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack, fx: PowerFx | null): void {
  for (let lin = 1; lin < GRID_H - 1; lin++) for (let col = 2; col < GRID_W - 2; col++) {
    const c = cellOf(col, lin), v = round.grid[c];
    if (!isItemCode(v) && !isEggCode(v)) continue;
    const x = 16 * col - 8, y = 16 * lin + 24, t = round.tick - round.cellT0[c];
    if (isEggCode(v)) drawPowerEgg(ctx, pack, x, y, round.tick);   // ovo de Louie: o ovo do Power, balançando
    else drawItem(ctx, pack, itemOfCode(v), x, y, round.tick);
    if (t >= 0 && t < SPAWN_TICKS * SPAWN_FRAMES) ctx.drawImage(pack.tiras.surge[Math.floor(t / SPAWN_TICKS)], x - 4, y - 2);
  }
  for (const f of round.flyers) if (f.kind === 'item') drawItem(ctx, pack, f.ref, px(f.x) - 7, px(f.y) + f.z - 7, round.tick);
  for (const p of fx?.picks ?? []) {
    const k = round.tick - p.t0;
    if (k >= 0 && k < PICK_FRAMES) ctx.drawImage(pack.tiras.pega[k], p.x, p.y - 16);
  }
}
