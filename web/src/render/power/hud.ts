// HUD e faixas do Power na fase Clássica PB (spec 2026-10-15-power-partida-completa §2), na base de 320×224.
import { CLOCK_FROZEN_FROM, type RoundState } from '../../core';
import { hudCrying } from '../hud-cry';
import type { PowerPack } from './pack';

/** Relógio (`spr_battle_hud_numbers_2`, origem (4,0)): minuto, dois-pontos, dezena e unidade dos segundos. */
const CLOCK_X = [12, 20, 28, 36], CLOCK_Y = 4, CLOCK_ORIGIN = 4;
const COLON = 10, BLANK = 12, INFINITY = 13;
/** Rosto: célula (coluna 8, linha 6) da folha do bomber, área 16×14 a partir de (8,18); um por vaga. */
const HEAD = { cell: 6 * 10 + 8, sx: 8, sy: 18, w: 16, h: 14, x0: 50, step: 21, y: 5 };
/** Vitórias (`spr_battle_hud_numbers`, 8×8) no canto do rosto. */
const WINS_DX = 9, WINS_Y = 12;
/** Os dois-pontos piscam a cada meio segundo. */
const BLINK_TICKS = 30;

export function drawPowerHud(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack, crowns: readonly number[]): void {
  const t = pack.tiras;
  ctx.drawImage(t.hud[0], 0, 0);
  const sec = round.clock.sec;
  const glyphs = sec >= CLOCK_FROZEN_FROM ? [INFINITY]
    : [Math.min(9, Math.floor(sec / 60)), Math.floor(round.tick / BLINK_TICKS) % 2 ? BLANK : COLON, Math.floor((sec % 60) / 10), sec % 10];
  glyphs.forEach((g, k) => ctx.drawImage(t.relogio[g], CLOCK_X[k] - CLOCK_ORIGIN, CLOCK_Y));
  for (const p of round.players) {
    if (!p.present) continue;
    const x = HEAD.x0 + HEAD.step * p.slot;
    if (hudCrying(round, p)) ctx.globalAlpha = 0.45;   // o Power não tem rosto chorando: o rosto apaga
    ctx.drawImage(pack.classico[p.slot % pack.classico.length][HEAD.cell], HEAD.sx, HEAD.sy, HEAD.w, HEAD.h, x, HEAD.y, HEAD.w, HEAD.h);
    ctx.globalAlpha = 1;
    ctx.drawImage(t.digitos[Math.min(9, crowns[p.slot] ?? 0)], x + WINS_DX, WINS_Y);
  }
}

/** Faixas do Power: "HURRY UP" (letras de `spr_text_hurry`, H U R Y P) e "TIME UP". Posições das faixas do Crown Blast
 *  (base de 256) levadas para a de 320. */
const HURRY_WORD = [0, 1, 2, 2, 3, -1, 1, 4], HURRY_STEP = 26, HURRY_ORIGIN = { x: 18, y: 24 };
export interface PowerBanners { hurry: { x: number; y: number } | null; timeUp: { y: number } | null }
export function drawPowerBanners(ctx: CanvasRenderingContext2D, pack: PowerPack, b: PowerBanners): void {
  const t = pack.tiras;
  if (b.hurry) HURRY_WORD.forEach((f, k) => {
    if (f >= 0) ctx.drawImage(t.hurry[f], b.hurry!.x + 64 + k * HURRY_STEP - HURRY_ORIGIN.x, b.hurry!.y + 8 - HURRY_ORIGIN.y);
  });
  if (b.timeUp) ctx.drawImage(t['time-up'][0], 160 - 128, b.timeUp.y + 8 - 64);
}
