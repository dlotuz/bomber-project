// Louies do Power no desenhista da fase Clássica PB (spec 2026-10-15-power-louies-lote1 §3): o Louie montado (com a
// cabeça do bomber), a habilidade, o pulo e a rolada, o chocar do ovo, o nocaute com a alma, o ovo no chão e o bloco
// destrutível deslizando. Coordenadas da base de 256, menos os blocos deslizando (base de 320, junto da arena).
import { GRID_W, px, type Player, type RoundState } from '../../core';
import { isLouie, rider, type MountRider, type MountState, type Slider } from '../../core/mounts/types';
import { MOUNTING_TICKS } from '../../core/mounts/types';
import { JUMP_STARTUP } from '../../core/mounts/abilities/louies';
import { BLOCO, LOUIE_CORES, LOUIE_SHEET, POWER_FIELD_DX, type PowerImg, type PowerPack } from './pack';
import { FACE_ROW } from './anim';

/** Canto da célula 41×41 do Louie em relação ao centro do jogador (pés na linha 39 da célula). */
export const LOUIE_DX = -20, LOUIE_DY = -32;
/** Cabeça do bomber montado: célula da folha do bomber (linha * 10 + coluna) por face, e onde fica em relação à
 *  célula do Louie (dy por face; nos lados, dx puxa a cabeça para as costas do Louie). */
const HEAD_CELL: Readonly<Record<number, number>> = { 4: 68, 2: 69, 0: 78, 6: 79 };
/** Base da cabeça (linha 31 da célula do bomber) a 26 px dos pés do Louie de frente, 24 nos lados e 20 de costas. */
const HEAD_DY: Readonly<Record<number, number>> = { 4: -27, 2: -25, 0: -21, 6: -25 };
const HEAD_DX: Readonly<Record<number, number>> = { 4: 0, 2: -3, 0: 0, 6: 3 };
/** Linha de comemoração de cada cor (as folhas não seguem a mesma ordem). */
const WIN_ROW = [6, 6, 6, 6, 7];
/** Ticks por quadro: andar, habilidade (5 quadros), atordoado/comemoração. */
const WALK_TICKS = 6, ABILITY_TICKS = 3, LOOP_TICKS = 8;
/** Chocar: o ovo estoura nos primeiros ticks do montar; depois o bomber sobe no Louie. */
const HATCH_TICKS = 15;
/** Nocaute ao perder o Louie: pisca entre a pose e o clarão; depois a alma sobe. */
const KO_TICKS = 24, SOUL_TICKS = 16;

const corOf = (type: number): number => type - 0x11;
const sheetOf = (pack: PowerPack, type: number): PowerImg[] => pack.louies[LOUIE_CORES[corOf(type)]];

/** Célula (linha, coluna) do Louie montado neste tick. */
export function louieCell(p: Player, r: MountRider, tick: number, walk: number): { row: number; col: number } {
  const row = FACE_ROW[p.face] ?? 0;
  const t = tick - p.actT0;
  if (r.jump) return { row, col: tick - r.jump.t0 < JUMP_STARTUP ? 6 : 5 };
  if (r.dash) return { row, col: 9 + (Math.floor(tick / ABILITY_TICKS) % 5) };
  if (r.louieT !== undefined && tick - r.louieT < 5 * ABILITY_TICKS) return { row, col: 9 + Math.floor((tick - r.louieT) / ABILITY_TICKS) };
  if (p.act === 'stunned') return { row: 4, col: Math.floor(t / LOOP_TICKS) % 8 };
  if (p.act === 'victory' || p.act === 'dance') return { row: WIN_ROW[corOf(r.type)] ?? 6, col: Math.floor(t / LOOP_TICKS) % 8 };
  if (walk > 0 && p.moveDir !== 8) return { row, col: 1 + (Math.floor(walk / WALK_TICKS) % 4) };
  return { row, col: 0 };
}

/** O Louie com a cabeça do bomber (montado ou terminando de montar). */
function drawRiding(ctx: CanvasRenderingContext2D, pack: PowerPack, p: Player, r: MountRider, tick: number, walk: number, headLift: number): void {
  const { row, col } = louieCell(p, r, tick, walk);
  const lx = px(p.x) + LOUIE_DX, ly = px(p.y) + LOUIE_DY - p.z;
  const louie = sheetOf(pack, r.type)[row * LOUIE_SHEET.cols + col];
  const head = pack.classico[p.slot % pack.classico.length][HEAD_CELL[p.face] ?? 68];
  const hx = lx + 4 + (HEAD_DX[p.face] ?? 0), hy = ly + 9 + (HEAD_DY[p.face] ?? -22) - headLift;
  const front = p.face === 0;   // de costas, a cabeça vai na frente do Louie
  if (!front) ctx.drawImage(head, hx, hy);
  ctx.drawImage(louie, lx, ly);
  if (front) ctx.drawImage(head, hx, hy);
}

/** Desenha o jogador montado num Louie (ou chocando o ovo dele). Devolve false quando o jogador não está num Louie:
 *  aí quem chama desenha o bomber normal. O nocaute ao perder o Louie sai em `drawLouieKo`. */
export function drawLouieRider(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack, p: Player, walk: number): boolean {
  const r = rider(p);
  if (!r || !isLouie(r.type)) return false;
  const k = round.tick - r.t0;
  if (r.phase === 'riding') { drawRiding(ctx, pack, p, r, round.tick, walk, 0); return true; }
  if (r.phase === 'mounting') {
    if (k < HATCH_TICKS) return false;   // o bomber em pé (quem chama) e o ovo estourando (drawLouieFx)
    const a = (k - HATCH_TICKS) / Math.max(1, MOUNTING_TICKS - HATCH_TICKS);
    drawRiding(ctx, pack, p, r, round.tick, 0, Math.round(14 * 4 * a * (1 - a)));   // o bomber pula para o Louie
    return true;
  }
  return false;   // desmontando: o bomber normal (o Louie nocauteado sai em drawLouieFx)
}

/** Efeitos dos Louies por cima: o ovo estourando ao chocar e o Louie nocauteado (pisca e a alma sobe). */
export function drawLouieFx(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack): void {
  for (const p of round.players) {
    const r = rider(p);
    if (!r || !isLouie(r.type) || p.state !== 'alive') continue;
    const k = round.tick - r.t0, x = px(p.x), y = px(p.y);
    if (r.phase === 'mounting' && k < HATCH_TICKS) {
      const f = pack.tiras['ovo-choca'];
      ctx.drawImage(f[Math.min(f.length - 1, Math.floor((k * f.length) / HATCH_TICKS))], x - 16, y - 20);
    } else if (r.phase === 'dismount') {
      if (k < KO_TICKS) ctx.drawImage(pack.tiras['louie-ko'][(k >> 1) & 1 ? 0 : 1 + corOf(r.type)], x - 20, y - 32);
      else if (k < KO_TICKS + SOUL_TICKS) {
        const a = k - KO_TICKS, f = pack.tiras['louie-alma'];
        ctx.drawImage(f[Math.min(f.length - 1, a >> 1)], x - 15, y - 15 - a);
      }
    }
  }
}

/** Ovo do Power no chão, balançando (âncora no pé da casa). */
export function drawPowerEgg(ctx: CanvasRenderingContext2D, pack: PowerPack, x: number, y: number, tick: number): void {
  const f = pack.tiras.ovo;
  ctx.drawImage(f[Math.floor(tick / 4) % f.length], x - 2, y - 4);
}

const DIR_DX = [0, 0, 1, 0, 0, 0, -1], DIR_DY = [-1, 0, 0, 0, 1, 0, 0];
/** Blocos destrutíveis chutados pelo Louie Amarelo, na base de 320 (com a arena). */
export function drawPowerSliders(ctx: CanvasRenderingContext2D, round: RoundState, pack: PowerPack): void {
  const sliders: Slider[] = (round.mountState as MountState | null)?.sliders ?? [];
  for (const b of sliders) {
    const col = b.cell % GRID_W, lin = Math.floor(b.cell / GRID_W);
    ctx.drawImage(pack.blocos[BLOCO.parado], 16 * col - 8 + POWER_FIELD_DX + DIR_DX[b.dir] * b.off, 16 * lin + 24 + DIR_DY[b.dir] * b.off);
  }
}
