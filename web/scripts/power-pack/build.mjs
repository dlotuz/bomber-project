// Conversor do pacote Power (spec 2026-10-14-power-classica): lê a extração do Power Bomberman (UndertaleModTool) e
// grava web/public/power-pack/. Uso: node scripts/power-pack/build.mjs [pasta-da-extração] [pasta-do-jogo]
// (ou POWER_EXTRAIDO / POWER_JOGO; a pasta do jogo dá os sons e as músicas). Arenas e personagens novos = novas
// entradas aqui.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

/** Tiras da etapa B: arquivo → sprite do Power (todos os quadros, lado a lado). */
const TIRAS = [
  ['hud.png', 'spr_battle_hud'], ['relogio.png', 'spr_battle_hud_numbers_2'], ['digitos.png', 'spr_battle_hud_numbers'],
  ['itens.png', 'spr_item'], ['moldura.png', 'spr_item_frame'], ['surge.png', 'spr_item_spawn'],
  ['pega.png', 'spr_item_pick'], ['item-queima.png', 'spr_burnt_item'], ['hurry.png', 'spr_text_hurry'],
  ['time-up.png', 'spr_text_time_up'],
  // etapa C: Louies (ovo, chocar, nocaute — quadro = Louie —, alma)
  ['ovo.png', 'spr_egg'], ['ovo-choca.png', 'spr_picked_egg'], ['louie-ko.png', 'spr_louie_knockout'], ['louie-alma.png', 'spr_louie_soul'],
];
/** Folhas dos Louies (574×328, células de 41×41): cor → sprite do Power. */
const LOUIES = { azul: 'spr_s_nlouie_blue', rosa: 'spr_s_nlouie_pink', verde: 'spr_s_nlouie_green', amarelo: 'spr_s_nlouie_yellow', roxo: 'spr_s_nlouie_purple' };
/** Sons da partida (conjunto Power, que completa o Saturn) e vozes clássicas: nome estável → arquivo no jogo. */
const SONS = {
  bomba: 'sound/sfx_power/bomb.wav', explosao: 'sound/sfx_power/explosion.wav', item: 'sound/sfx_power/item.wav',
  caveira: 'sound/sfx_power/skull.wav', contagio: 'sound/sfx_saturn/infect.wav', chute: 'sound/sfx_power/kick.wav',
  soco: 'sound/sfx_power/punch.wav', arremesso: 'sound/sfx_saturn/throw.wav', quique: 'sound/sfx_power/bounce.wav',
  pouso: 'sound/bombland.wav', morte: 'sound/sfx_saturn/ko.wav', atordoado: 'sound/stun.wav',
  hurry: 'sound/sfx_saturn/hurryup.wav', pressao: 'sound/sfx_power/pressure.wav', vitoria: 'sound/win.wav',
  tempo: 'sound/timeup.wav',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(n => [`voz-morte${n}`, `sound/voice/death${n}.wav`])),
  ...Object.fromEntries([1, 2, 3, 4].map(n => [`voz-atordoado${n}`, `sound/voice/stun${n}.wav`])),
  'voz-hurry': 'sound/voice/hurryup.wav', 'voz-tempo': 'sound/voice/timeup.wav', 'voz-comeco': 'sound/voice/start.wav',
  'voz-vencedor': 'sound/voice/winner.wav', 'voz-empate': 'sound/voice/draw.wav', 'voz-caveira': 'sound/voice/infected.wav',
  'voz-arremesso': 'sound/voice/throw.wav',
  'louie-choca': 'sound/rooey.wav', 'louie-pulo': 'sound/rooey_jump.wav', 'louie-chute': 'sound/rooey_kick.wav',
  'louie-rola': 'sound/rooey_run.wav', 'louie-morte': 'sound/rooey_death.wav',
  ...Object.fromEntries(Object.entries({ azul: 'blue', rosa: 'pink', verde: 'green', amarelo: 'yellow', roxo: 'purple' })
    .map(([pt, en]) => [`louie-${pt}`, `sound/rooey_call_${en}.wav`])),
};
/** Músicas: batalha (Super Bomberman, com laço) e vinhetas. */
const MUSICAS = {
  batalha: 'music/battle/super1__8333_1072203_N.ogg', comeco: 'music/battle_start.ogg',
  placar: 'music/battle_scoreboard.ogg', vitoria: 'music/battle_victory.ogg', empate: 'music/battle_draw.ogg',
};
/** Músicas que repetem (as outras são vinhetas: tocam uma vez). */
const LACO = new Set(['batalha', 'vitoria']);

function build(extr, jogo, out) {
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

  // etapa B: HUD, itens e faixas, cada um numa tira de quadros do mesmo tamanho
  const tiras = {};
  for (const [file, name] of TIRAS) {
    const frames = Array.from({ length: meta.get(name)?.frames ?? 0 }, (_, i) => sprite(name, i));
    if (!frames.length) throw new Error(`sprite sem quadros: ${name}`);
    const { width: w, height: h } = frames[0], tira = newImage(w * frames.length, h);
    frames.forEach((f, k) => blit(tira, f, 0, 0, w, h, k * w, 0));
    save(file, tira);
    tiras[file.replace('.png', '')] = { arquivo: file, w, h, quadros: frames.length };
  }

  const louies = {};
  for (const [cor, name] of Object.entries(LOUIES)) {
    const img = sprite(name);
    if (img.width !== 574 || img.height !== 328) throw new Error(`folha do Louie ${name} com ${img.width}×${img.height}, esperado 574×328`);
    save(`louie-${cor}.png`, img);
    louies[cor] = `louie-${cor}.png`;
  }

  // sons e músicas do jogo (pasta original), com nome estável em som/
  mkdirSync(`${out}/som`, { recursive: true });
  const sons = {};
  for (const [nome, rel] of Object.entries(SONS)) {
    const dst = `som/${nome}${rel.slice(rel.lastIndexOf('.'))}`;
    copyFileSync(need(`${jogo}/${rel}`), `${out}/${dst}`);
    sons[nome] = dst;
  }
  const musicas = {};
  for (const [nome, rel] of Object.entries(MUSICAS)) {
    const dst = `som/${nome}.ogg`, buf = readFileSync(need(`${jogo}/${rel}`));
    writeFileSync(`${out}/${dst}`, buf);
    musicas[nome] = { arquivo: dst, laco: LACO.has(nome), ...loopOf(rel, oggRate(buf)) };
  }

  const pacote = { versao: 3, fundo: 'classica-fundo.png', blocos: 'classica-blocos.png', efeitos: 'efeitos.png',
    classico: sheets.map((_, k) => `classico-${k}.png`), tiras, louies, sons, musicas };
  writeFileSync(`${out}/pacote.json`, `${JSON.stringify(pacote, null, 2)}\n`);
  return pacote;
}

/** Taxa de amostragem do cabeçalho de identificação Vorbis (`\x01vorbis`, versão, canais, taxa). */
export function oggRate(buf) {
  const i = buf.indexOf(Buffer.from('\x01vorbis', 'latin1'));
  if (i < 0) throw new Error('Ogg sem cabeçalho Vorbis');
  return buf.readUInt32LE(i + 12);
}
/** Laço da música pelo nome do Power (`nome__inicio_fim[_N].ogg`, em amostras) → segundos; sem números = a faixa toda. */
export function loopOf(file, rate) {
  const m = /__(\d+)_(\d+)/.exec(file);
  return m ? { inicio: Number(m[1]) / rate, fim: Number(m[2]) / rate } : { inicio: 0, fim: 0 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const extr = process.argv[2] ?? process.env.POWER_EXTRAIDO ?? 'D:/Projetos IA/power-bomber-extraido';
  const jogo = process.argv[3] ?? process.env.POWER_JOGO ?? 'D:/Downloads/powerbomberman078c';
  const out = fileURLToPath(new URL('../../public/power-pack', import.meta.url));
  build(extr, jogo, out);
  console.log(`pacote Power gravado em ${out}`);
}
