// Conversor do pacote Power (spec 2026-10-14-power-classica): lê a extração do Power Bomberman (UndertaleModTool) e
// grava web/public/power-pack/. Uso: node scripts/power-pack/build.mjs [pasta-da-extração]
// (ou POWER_EXTRAIDO). Arenas e personagens novos = novas entradas aqui.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.mjs';

export const TILE = 16;
/** Tilesets do Power: célula de 20 px = tile de 16 + margem de 2 em volta. */
const CELL = 20;

/** Canto do tile `i` num tileset de largura `w`. */
export function tileOrigin(w, i) {
  const n = Math.floor(w / CELL);
  return { x: (i % n) * CELL + 2, y: Math.floor(i / n) * CELL + 2 };
}

export const newImage = (width, height) => ({ width, height, data: new Uint8Array(width * height * 4) });

/** Desenha `src` (retângulo sx,sy,w,h) em `dst` (dx,dy) com alfa "por cima", cortando o que sai de `dst`. */
export function blit(dst, src, sx, sy, w, h, dx, dy) {
  for (let y = 0; y < h; y++) {
    const Y = dy + y;
    if (Y < 0 || Y >= dst.height) continue;
    for (let x = 0; x < w; x++) {
      const X = dx + x;
      if (X < 0 || X >= dst.width) continue;
      const s = ((sy + y) * src.width + sx + x) * 4, d = (Y * dst.width + X) * 4, sa = src.data[s + 3];
      if (sa === 0) continue;
      if (sa === 255) { dst.data.set(src.data.subarray(s, s + 4), d); continue; }
      const a = sa / 255, da = dst.data[d + 3] / 255, oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) dst.data[d + k] = Math.round((src.data[s + k] * a + dst.data[d + k] * da * (1 - a)) / oa);
      dst.data[d + 3] = Math.round(oa * 255);
    }
  }
}

/** Troca cada pixel opaco cuja cor é `keys[k]` por `targets[k]` (no lugar). */
export function recolor(img, keys, targets) {
  const map = new Map(keys.map((c, k) => [c.join(','), targets[k]]));
  for (let i = 0; i < img.data.length; i += 4) {
    if (!img.data[i + 3]) continue;
    const t = map.get(`${img.data[i]},${img.data[i + 1]},${img.data[i + 2]}`);
    if (t) img.data.set(t, i);
  }
  return img;
}

/** Cores [r,g,b] da coluna `col` da tabela de paletas, de cima para baixo. */
export const paletteColumn = (pal, col) =>
  Array.from({ length: pal.height }, (_, y) => [...pal.data.subarray((y * pal.width + col) * 4, (y * pal.width + col) * 4 + 3)]);

// ----------------------------------------------------------------------------------------------------- pacote
const W = 320, H = 224;
const ROOM = 'rm_battle_classic1c';
/** Room → tela: o campo da room em (64,64) cai em (56,40), onde o Crown Blast desenha a casa (2,1) com x + 32. */
const ROOM_DX = -8, ROOM_DY = -24;
/** Camadas da room que entram no fundo (as outras são Reversi, marcadores, lógica e controle). */
const DRAWN = new Set(['Border', 'Floor', 'Floor2']);
/** Onde a borda (`spr_map_classic_border_standard`) fica na room; a moldura `spr_map_classic_bg` tem o mesmo tamanho. */
const BORDER_AT = { x: 0, y: 48 };
/** Tiles de `tl_map_classic_soft`: parado, queima (6 quadros), pressão. */
const BLOCOS = [16, 2, 3, 4, 5, 6, 7, 24];
/** Coluna de `spr_p_normal` de cada vaga a partir da 2ª (a 1ª é o `spr_b_white` sem troca): preto, vermelho, azul, verde. */
const SLOT_COLUMNS = [3, 4, 5, 6];
const SHEET = { w: 330, h: 264 };

function build(extr, out) {
  const need = p => { if (!existsSync(p)) throw new Error(`falta na extração: ${p}`); return p; };
  const sprite = (name, i = 0) => decodePng(readFileSync(need(`${extr}/sprites/${name}/${name}_${i}.png`)));
  const tileset = name => decodePng(readFileSync(need(`${extr}/backgrounds/${name}.png`)));
  const meta = new Map(JSON.parse(readFileSync(need(`${extr}/sprites.json`), 'utf8')).map(s => [s.name, s]));
  const room = JSON.parse(readFileSync(need(`${extr}/rooms/${ROOM}.json`), 'utf8'));
  const save = (file, img) => writeFileSync(`${out}/${file}`, encodePng(img));
  mkdirSync(out, { recursive: true });

  // fundo: preto, a moldura de faixas (mesmo tamanho e lugar da borda, room (0,48)) e depois as camadas da room
  const fundo = newImage(W, H);
  for (let i = 3; i < fundo.data.length; i += 4) fundo.data[i] = 255;
  const bg = sprite('spr_map_classic_bg');
  blit(fundo, bg, 0, 0, bg.width, bg.height, BORDER_AT.x + ROOM_DX, BORDER_AT.y + ROOM_DY);
  for (const l of room.layers.filter(l => DRAWN.has(l.name)).sort((a, b) => b.depth - a.depth)) {
    if (l.tiles) {
      const ts = tileset(l.tiles.tileset);
      l.tiles.data.forEach((row, ty) => row.forEach((v, tx) => {
        if (v >>> 19) throw new Error(`${ROOM}/${l.name}: tile ${v} espelhado ou girado (não suportado)`);
        if (!v) return;
        const o = tileOrigin(ts.width, v);
        blit(fundo, ts, o.x, o.y, TILE, TILE, tx * TILE + ROOM_DX, ty * TILE + ROOM_DY);
      }));
    }
    for (const a of l.assets ?? []) {
      const s = sprite(a.sprite), m = meta.get(a.sprite);
      blit(fundo, s, 0, 0, s.width, s.height, a.x - m.originX + ROOM_DX, a.y - m.originY + ROOM_DY);
    }
  }
  save('classica-fundo.png', fundo);

  const soft = tileset('tl_map_classic_soft'), blocos = newImage(TILE * BLOCOS.length, TILE);
  BLOCOS.forEach((t, k) => { const o = tileOrigin(soft.width, t); blit(blocos, soft, o.x, o.y, TILE, TILE, k * TILE, 0); });
  save('classica-blocos.png', blocos);

  const frames = [...[0, 1, 2, 3].map(i => sprite('spr_bomb_normal', i)), ...Array.from({ length: 60 }, (_, i) => sprite('spr_explosion', i))];
  const efeitos = newImage(TILE * frames.length, TILE);
  frames.forEach((f, k) => blit(efeitos, f, 0, 0, TILE, TILE, k * TILE, 0));
  save('efeitos.png', efeitos);

  const white = sprite('spr_b_white'), black = sprite('spr_b_black'), pal = sprite('spr_p_normal');
  for (const s of [white, black]) if (s.width !== SHEET.w || s.height !== SHEET.h) throw new Error(`folha do bomber com ${s.width}×${s.height}, esperado ${SHEET.w}×${SHEET.h}`);
  const keys = paletteColumn(pal, 0);
  const sheets = [white, ...SLOT_COLUMNS.map(c => recolor({ ...black, data: black.data.slice() }, keys, paletteColumn(pal, c)))];
  sheets.forEach((s, k) => save(`classico-${k}.png`, s));

  const pacote = { versao: 1, fundo: 'classica-fundo.png', blocos: 'classica-blocos.png', efeitos: 'efeitos.png',
    classico: sheets.map((_, k) => `classico-${k}.png`) };
  writeFileSync(`${out}/pacote.json`, `${JSON.stringify(pacote, null, 2)}\n`);
  return pacote;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const extr = process.argv[2] ?? process.env.POWER_EXTRAIDO ?? 'D:/Projetos IA/power-bomber-extraido';
  const out = fileURLToPath(new URL('../../public/power-pack', import.meta.url));
  build(extr, out);
  console.log(`pacote Power gravado em ${out}`);
}
