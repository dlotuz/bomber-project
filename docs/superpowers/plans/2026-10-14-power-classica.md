# Visual Power, etapa A (fase Clássica PB): plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou
> superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** a fase 14 "Clássica PB" joga as regras da fase 1 com tudo na tela vindo do Power Bomberman (arena
clássica, blocos, bomba, explosão e o bomber clássico na cor da vaga), em 320×224.

**Arquitetura:** um conversor (Node) gera `web/public/power-pack/` a partir da extração do Power. Um desenhista novo
(`web/src/render/power/`) desenha a arena num canvas de 320×224 e reaproveita o desenho sem ROM (`drawRound`) num canvas
de 256×224 sobreposto em x = 32 para itens, bombas, montarias e HUD; os jogadores são desenhados por cima com as folhas
do Power. A base da tela passa a ter largura variável por tela. O núcleo não muda.

**Tecnologias:** TypeScript 7, Vite 8, Vitest 5, Node 24 (`node:zlib` para PNG, sem dependências novas).

**Spec:** `docs/superpowers/specs/2026-10-14-power-classica-design.md`

## Restrições globais

- Branch `power-bomber`; nenhum push sem pedido do usuário.
- O núcleo (`web/src/core`) não muda e não importa `render/`.
- Comentários e textos visíveis em PT-BR, no estilo do código vizinho.
- Commits em PT-BR no estilo `feat(power): ...`, terminando com a linha
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Nada de dependências novas no `package.json`.
- Pasta da extração do Power: `D:/Projetos IA/power-bomber-extraido` (argumento do conversor ou `POWER_EXTRAIDO`).
- Base do Power: 320×224; o campo fica deslocado 32 px para a direita em relação à base de 256 (`POWER_FIELD_DX = 32`).
- Nome da fase 14: `Clássica PB` (a fonte da ROM não tem "w").
- Comandos de teste, sempre dentro de `web/`: `npx vitest run <arquivo>` (focado), `npx vitest run` (suíte) e
  `npx tsc --noEmit`.
- **Falhas pré-existentes** (antes deste plano, no Windows): `tests/hdart/catalog.test.ts` ("arquivos gerados em dia",
  fim de linha CRLF) e `tests/core/ai/sim.test.ts` (tempo-limite de 5 s). Não são regressões deste plano; qualquer
  outra falha é.

## Ondas

- **Onda 1 (arquivos disjuntos, podem rodar em paralelo):** Tarefa 1 (conversor e pacote), Tarefa 2 (base de tela
  variável), Tarefa 3 (fase 14), Tarefa 4 (desenhista Power).
- **Onda 2:** Tarefa 5 (ligar o desenhista na batalha, carregar o pacote, nomes online) e verificação visual.

---

### Tarefa 1: conversor e pacote `power-pack`

**Possui:** `web/scripts/power-pack/png.mjs`, `web/scripts/power-pack/build.mjs`, `web/public/power-pack/*`,
`web/tests/power/png.test.ts`, `web/tests/power/pack-files.test.ts`.

**Interfaces:**
- Produz o pacote: `pacote.json` = `{ "versao": 1, "fundo": "classica-fundo.png", "blocos": "classica-blocos.png",
  "efeitos": "efeitos.png", "classico": ["classico-0.png", …, "classico-4.png"] }`.
- Tamanhos: fundo 320×224; blocos 128×16 (8 quadros); efeitos 1024×16 (64 quadros: bomba 0–3, explosão 4–63);
  classico-N 330×264 (10×8 células de 33×33).
- Ordem dos blocos: 0 parado (tile 16), 1–6 queima (tiles 2–7), 7 pressão (tile 24) de `tl_map_classic_soft`.

- [ ] **Passo 1: escrever o teste do PNG (falha)**

`web/tests/power/png.test.ts`:

```ts
// @ts-expect-error módulo .mjs sem tipos
import { decodePng, encodePng } from '../../scripts/power-pack/png.mjs';
// @ts-expect-error módulo .mjs sem tipos
import { tileOrigin, blit, newImage, recolor, paletteColumn } from '../../scripts/power-pack/build.mjs';

type Img = { width: number; height: number; data: Uint8Array };
const px = (img: Img, x: number, y: number): number[] => [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];

describe('png.mjs', () => {
  it('codifica e decodifica RGBA ida e volta', () => {
    const img: Img = newImage(3, 2);
    img.data.set([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0, 10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255]);
    const back: Img = decodePng(encodePng(img));
    expect(back.width).toBe(3);
    expect(back.height).toBe(2);
    expect([...back.data]).toEqual([...img.data]);
  });
  it('recusa o que não é PNG', () => {
    expect(() => decodePng(Buffer.from('abc'))).toThrow(/não é PNG/);
  });
});

describe('build.mjs', () => {
  it('tile i do tileset do Power: células de 20 px com margem de 2', () => {
    expect(tileOrigin(220, 0)).toEqual({ x: 2, y: 2 });
    expect(tileOrigin(220, 12)).toEqual({ x: 22, y: 22 });   // 11 colunas: 12 = coluna 1, linha 1
    expect(tileOrigin(120, 24)).toEqual({ x: 2, y: 82 });    // 6 colunas: 24 = coluna 0, linha 4
  });
  it('blit: alfa 0 não pinta, alfa 255 copia, meio-termo mistura, fora da imagem é cortado', () => {
    const dst: Img = newImage(2, 1);
    dst.data.set([100, 100, 100, 255, 100, 100, 100, 255]);
    const src: Img = newImage(3, 1);
    src.data.set([0, 0, 0, 0, 200, 0, 0, 255, 0, 0, 0, 128]);
    blit(dst, src, 0, 0, 3, 1, -1, 0);   // a 1ª coluna de src cai fora (x = −1)
    expect(px(dst, 0, 0)).toEqual([200, 0, 0, 255]);
    expect(px(dst, 1, 0)).toEqual([50, 50, 50, 255]);
  });
  it('recolor troca só as cores-chave e mantém o alfa', () => {
    const img: Img = newImage(2, 1);
    img.data.set([68, 68, 68, 255, 1, 2, 3, 255]);
    recolor(img, [[68, 68, 68]], [[170, 9, 4]]);
    expect(px(img, 0, 0)).toEqual([170, 9, 4, 255]);
    expect(px(img, 1, 0)).toEqual([1, 2, 3, 255]);
  });
  it('paletteColumn lê uma coluna da tabela de cores', () => {
    const pal: Img = newImage(2, 2);
    pal.data.set([1, 1, 1, 255, 2, 2, 2, 255, 3, 3, 3, 255, 4, 4, 4, 255]);
    expect(paletteColumn(pal, 1)).toEqual([[2, 2, 2], [4, 4, 4]]);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `cd web && npx vitest run tests/power/png.test.ts`
Expected: FAIL (módulos `png.mjs`/`build.mjs` não existem).

- [ ] **Passo 3: escrever `web/scripts/power-pack/png.mjs`**

```js
// PNG mínimo para o conversor do pacote Power: lê RGBA/RGB/cinza/paleta de 8 bits sem entrelaçamento (o que o
// UndertaleModTool exporta) e grava RGBA de 8 bits. Sem dependências: só node:zlib.
import { deflateSync, inflateSync } from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = b => {
  let c = -1;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** @param {Buffer} buf @returns {{ width: number, height: number, data: Uint8Array }} RGBA, 4 bytes por pixel */
export function decodePng(buf) {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new Error('não é PNG');
  let i = 8, w = 0, h = 0, depth = 0, type = 0, lace = 0, plte = null, trns = null;
  const idat = [];
  while (i < buf.length) {
    const len = buf.readUInt32BE(i), kind = buf.toString('ascii', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + len);
    i += 12 + len;
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; lace = d[12]; }
    else if (kind === 'PLTE') plte = d;
    else if (kind === 'tRNS') trns = d;
    else if (kind === 'IDAT') idat.push(d);
    else if (kind === 'IEND') break;
  }
  const ch = CHANNELS[type];
  if (depth !== 8 || lace !== 0 || !ch) throw new Error(`PNG não suportado (tipo ${type}, ${depth} bits, entrelaçado ${lace})`);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride), o = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[o], line = Uint8Array.from(raw.subarray(o + 1, o + 1 + stride));
    o += 1 + stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? line[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0;
      if (f === 1) line[x] = (line[x] + a) & 255;
      else if (f === 2) line[x] = (line[x] + b) & 255;
      else if (f === 3) line[x] = (line[x] + ((a + b) >> 1)) & 255;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        line[x] = (line[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
    }
    for (let x = 0; x < w; x++) {
      const d = (y * w + x) * 4, s = x * ch;
      if (type === 6) out.set(line.subarray(s, s + 4), d);
      else if (type === 2) out.set([line[s], line[s + 1], line[s + 2], 255], d);
      else if (type === 0) out.set([line[s], line[s], line[s], 255], d);
      else if (type === 4) out.set([line[s], line[s], line[s], line[s + 1]], d);
      else {
        const k = line[s];
        out.set([plte[k * 3], plte[k * 3 + 1], plte[k * 3 + 2], trns && k < trns.length ? trns[k] : 255], d);
      }
    }
    prev = line;
  }
  return { width: w, height: h, data: out };
}

function chunk(kind, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(kind, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** @param {{ width: number, height: number, data: Uint8Array }} img RGBA @returns {Buffer} */
export function encodePng({ width, height, data }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))]);
}
```

- [ ] **Passo 4: escrever `web/scripts/power-pack/build.mjs`**

```js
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

  // fundo: decoração repetida (alinhada à instância obj_map_classic_bg, room (16,0)), depois as camadas da room
  const fundo = newImage(W, H);
  const bg = sprite('spr_map_classic_bg');
  const mod = (a, n) => ((a % n) + n) % n;
  for (let y = mod(ROOM_DY, bg.height) - bg.height; y < H; y += bg.height)
    for (let x = mod(16 + ROOM_DX, bg.width) - bg.width; x < W; x += bg.width) blit(fundo, bg, 0, 0, bg.width, bg.height, x, y);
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
```

- [ ] **Passo 5: rodar o teste do PNG e ver passar**

Run: `cd web && npx vitest run tests/power/png.test.ts`
Expected: PASS (6 testes).

- [ ] **Passo 6: gerar o pacote**

Run: `cd web && node scripts/power-pack/build.mjs "D:/Projetos IA/power-bomber-extraido"`
Expected: `pacote Power gravado em ...\web\public\power-pack` e os 9 arquivos na pasta (fundo, blocos, efeitos,
classico-0..4, pacote.json). Abra `classica-fundo.png` e confira a olho: a arena clássica (piso verde, pilares, borda de
pedra, faixa de tijolos embaixo) com o campo começando em (56,40).

- [ ] **Passo 7: escrever o teste do pacote gerado**

`web/tests/power/pack-files.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../../public/power-pack/', import.meta.url));
/** Largura e altura do cabeçalho IHDR. */
const size = (file: string): [number, number] => {
  const b = readFileSync(DIR + file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('pacote Power versionado (web/public/power-pack)', () => {
  const pacote = JSON.parse(readFileSync(DIR + 'pacote.json', 'utf8'));
  it('pacote.json na versão 1 com os arquivos da fase Clássica PB', () => {
    expect(pacote).toEqual({ versao: 1, fundo: 'classica-fundo.png', blocos: 'classica-blocos.png', efeitos: 'efeitos.png',
      classico: ['classico-0.png', 'classico-1.png', 'classico-2.png', 'classico-3.png', 'classico-4.png'] });
  });
  it('cada imagem tem o tamanho que o desenhista espera', () => {
    expect(size(pacote.fundo)).toEqual([320, 224]);
    expect(size(pacote.blocos)).toEqual([128, 16]);
    expect(size(pacote.efeitos)).toEqual([1024, 16]);
    for (const f of pacote.classico) expect(size(f)).toEqual([330, 264]);
  });
});
```

- [ ] **Passo 8: rodar os testes da tarefa**

Run: `cd web && npx vitest run tests/power`
Expected: PASS.

- [ ] **Passo 9: commit**

```bash
git add web/scripts/power-pack web/public/power-pack web/tests/power/png.test.ts web/tests/power/pack-files.test.ts
git commit -m "feat(power): conversor e pacote da fase Clássica PB (arena, blocos, bomba, explosão e bomber clássico)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 2: base de tela com largura variável

**Possui:** `web/src/render/display.ts`, `web/src/render/fx/present.ts`, `web/src/app/app.ts`, `web/src/main.ts`,
`web/tests/client/display-fit.test.ts`.

**Interfaces:**
- `fitScale(w, h, o, bw = SCREEN_W, bh = SCREEN_H)` e `screenLayout(w, h, o, bw = SCREEN_W, bh = SCREEN_H)`; a
  proporção 4:3 da TV (`TV_ASPECT`) só vale para `bw === SCREEN_W`; nas outras bases o pixel é quadrado.
- `ScreenLayout` ganha `bw` e `bh` (tamanho da base).
- `Display` ganha `setBaseWidth(w: number): void`.
- `Screen` (em `app/app.ts`) ganha `baseWidth?(): number` (ausente = 256). A Tarefa 5 implementa na batalha.

- [ ] **Passo 1: escrever os testes (falham)**

Acrescente ao fim de `web/tests/client/display-fit.test.ts`:

```ts
describe('base de largura variável (Power, 320×224)', () => {
  it('pixel quadrado fora da base de 256, mesmo com tv: 1080p → escala 4,82', () => {
    const { sx, sy } = fitScale(1920, 1080, { fill: true, tv: true }, 320, 224);
    expect(sy).toBeCloseTo(1080 / 224, 6);
    expect(sx).toBe(sy);
  });
  it('a base de 256 continua com a proporção da TV', () => {
    expect(fitScale(1920, 1080, { fill: true, tv: true }, 256, 224)).toEqual(fitScale(1920, 1080, { fill: true, tv: true }));
  });
  it('screenLayout centraliza a base de 320 e informa o tamanho dela', () => {
    expect(screenLayout(1920, 1080, { fill: false, tv: false }, 320, 224)).toMatchObject({ gw: 1280, gh: 896, ox: 320, oy: 92, bw: 320, bh: 224 });
  });
  it('screenLayout sem base informada é a de 256×224', () => {
    expect(screenLayout(1920, 1080, fitOptionsFor('classic'))).toMatchObject({ bw: 256, bh: 224 });
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `cd web && npx vitest run tests/client/display-fit.test.ts`
Expected: FAIL (pixel não quadrado na base de 320; `bw`/`bh` ausentes).

- [ ] **Passo 3: implementar em `web/src/render/display.ts`**

Troque `fitScale`, `ScreenLayout` e `screenLayout` por:

```ts
/** Escalas (sx, sy) para a base `bw × bh` caber em `w × h` pixels de dispositivo. A proporção da TV é a do SNES: só
 *  vale para a base de 256; nas outras (Power, 320×224) o pixel é quadrado. Pura (testes). */
export function fitScale(w: number, h: number, o: FitOptions, bw = SCREEN_W, bh = SCREEN_H): { sx: number; sy: number } {
  const ax = o.tv && bw === SCREEN_W ? TV_ASPECT : 1;
  let sy = Math.min(h / bh, w / (bw * ax));
  if (!o.fill) sy = Math.floor(sy);
  sy = Math.max(1, sy);
  return { sx: sy * ax, sy };
}
```

```ts
/** O #screen ocupa a janela toda (`w × h` px de dispositivo); a imagem do jogo (`gw × gh`, escalas `sx`/`sy`) fica
 *  centrada nele, a partir de (`ox`, `oy`). O resto (laterais no 16:9) é a borda: preta ou o fundo borrado.
 *  `bw × bh` = tamanho da base desenhada (256×224, ou 320×224 na fase Clássica PB). */
export interface ScreenLayout { w: number; h: number; sx: number; sy: number; gw: number; gh: number; ox: number; oy: number; bw: number; bh: number }

/** Layout para uma janela de `w × h` px de dispositivo e uma base `bw × bh`. Pura (testes). */
export function screenLayout(w: number, h: number, o: FitOptions, bw = SCREEN_W, bh = SCREEN_H): ScreenLayout {
  const { sx, sy } = fitScale(w, h, o, bw, bh);
  const gw = Math.round(bw * sx), gh = Math.round(bh * sy);
  const cw = Math.max(Math.round(w), gw), ch = Math.max(Math.round(h), gh);
  return { w: cw, h: ch, sx, sy, gw, gh, ox: Math.floor((cw - gw) / 2), oy: Math.floor((ch - gh) / 2), bw, bh };
}
```

Na interface `Display`, depois de `refit(): void;`, acrescente:

```ts
  /** Troca a largura da base (256 = SNES, 320 = Power); barato se não mudou, pode ser chamado a cada quadro. */
  setBaseWidth(w: number): void;
```

Em `createDisplay`, troque as linhas `let lay = screenLayout(SCREEN_W, SCREEN_H, opts);` e o `lay = screenLayout(...)`
de dentro de `fit` para usar a largura atual, e acrescente `setBaseWidth`:

```ts
  let bw = SCREEN_W;
  let lay = screenLayout(SCREEN_W, SCREEN_H, opts, bw);
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    opts = getOpts();
    lay = screenLayout(window.innerWidth * dpr, window.innerHeight * dpr, opts, bw);
```

```ts
  const setBaseWidth = (w: number) => {
    if (w === bw) return;
    bw = w;
    b.width = w;   // redimensionar o canvas reseta o contexto
    ctx.imageSmoothingEnabled = false;
    fit();
  };
  return { ctx, out, scale: () => lay.sy, scaleX: () => lay.sx, layout: () => lay, refit, setBaseWidth };
```

- [ ] **Passo 4: `web/src/render/fx/present.ts` usa o tamanho real da base**

Em `sharpBase`, troque o bloco do `mid` por:

```ts
  const bw = d.ctx.canvas.width, bh = d.ctx.canvas.height;
  if (!mid || mid.canvas.width !== bw * k || mid.canvas.height !== bh * k) {
    const c = document.createElement('canvas');
    c.width = bw * k; c.height = bh * k;
    mid = c.getContext('2d')!;
  }
```

Em `present`, troque `out.beginPath(); out.rect(0, 0, SCREEN_W, SCREEN_H); out.clip();` por
`out.beginPath(); out.rect(0, 0, L.bw, L.bh); out.clip();` e tire `SCREEN_H, SCREEN_W` do import se ficarem sem uso.

- [ ] **Passo 5: `web/src/app/app.ts`**

Na interface `Screen`, depois de `fx?(): FxFrame | null;`, acrescente:

```ts
  /** Largura da base desta tela (padrão 256; a batalha na fase Clássica PB usa 320). */
  baseWidth?(): number;
```

Em `App.draw`, troque `ctx.fillRect(0, 0, 256, 224);` por
`ctx.fillRect(0, 0, ctx.canvas?.width ?? 256, ctx.canvas?.height ?? 224);` (o contexto falso dos testes não tem canvas).

- [ ] **Passo 6: `web/src/main.ts` aplica a largura da tela atual a cada quadro**

No `render`, logo depois de `display.refit();`, acrescente:

```ts
  display.setBaseWidth(app.screen.baseWidth?.() ?? SCREEN_W);   // fase Clássica PB: base de 320
```

e acrescente `SCREEN_W` ao import de `./render/display`.

- [ ] **Passo 7: rodar testes e tipos**

Run: `cd web && npx vitest run tests/client tests/screens/app-shell.test.ts && npx tsc --noEmit`
Expected: PASS e tsc limpo.

- [ ] **Passo 8: commit**

```bash
git add web/src/render/display.ts web/src/render/fx/present.ts web/src/app/app.ts web/src/main.ts web/tests/client/display-fit.test.ts
git commit -m "feat(tela): base com largura variável por tela (320×224 para o visual Power)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 3: fase 14 "Clássica PB"

**Possui:** `web/src/game/stages.ts`, `web/src/render/text/strings.ts`, `web/server/sala.mjs`,
`web/tests/power/stage14.test.ts`.

**Interfaces:**
- Produz `POWER_STAGE = 14` e `isPowerStage(stage: number): boolean` em `game/stages.ts`.

- [ ] **Passo 1: escrever o teste (falha)**

`web/tests/power/stage14.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { coreStage, stageSkin, isPowerStage, POWER_STAGE, STAGE_MAX, VISIBLE_STAGES } from '../../src/game/stages';
import { STAGE_NAMES_PT } from '../../src/render/text/strings';
import { parseConfig } from '../../src/game/config';

describe('fase 14: Clássica PB', () => {
  it('o núcleo joga a fase 1 e a arena não troca de paleta', () => {
    expect(POWER_STAGE).toBe(14);
    expect(coreStage(14)).toBe(1);
    expect(stageSkin(14)).toBe(0);
    expect(isPowerStage(14)).toBe(true);
    expect(isPowerStage(1)).toBe(false);
    expect(isPowerStage(11)).toBe(false);
  });
  it('aparece na seleção, tem nome e vale na URL (?stage=14)', () => {
    expect(STAGE_MAX).toBe(14);
    expect(VISIBLE_STAGES).toContain(14);
    expect(STAGE_NAMES_PT[13]).toBe('Clássica PB');
    expect(parseConfig('?quick&stage=14').stage).toBe(14);
  });
  it('o servidor da sala aceita a fase 14 e a sorteia na partida rápida', () => {
    const src = readFileSync(fileURLToPath(new URL('../../server/sala.mjs', import.meta.url)), 'utf8');
    expect(src).toContain('const QUICK_STAGES = [1, 11, 12, 13, 14];');
    expect(src).toContain('clampInt(n.stage, 1, 14, L.stage)');
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `cd web && npx vitest run tests/power/stage14.test.ts`
Expected: FAIL (`isPowerStage` não existe).

- [ ] **Passo 3: `web/src/game/stages.ts`**

```ts
/** Cópias com outra paleta: fase da interface → fase base do núcleo. A 14 (Clássica PB) joga a 1 com o desenho do
 *  Power (render/power). */
const COPIES: Readonly<Record<number, number>> = { 11: 1, 12: 1, 13: 1, 14: 1 };
/** Maior número de fase da interface. */
export const STAGE_MAX = 14;
/** Fase desenhada com a arte do Power Bomberman (spec 2026-10-14-power-classica). */
export const POWER_STAGE = 14;
export const isPowerStage = (stage: number): boolean => stage === POWER_STAGE;
```

e `export const VISIBLE_STAGES: readonly number[] = [1, 11, 12, 13, 14];`.

`stageSkin(14)` tem que continuar 0 (sem troca de paleta): troque
`export const stageSkin = (stage: number): number => (COPIES[stage] ? stage : 0);` por

```ts
/** Paleta da arena: 0 = a original; senão, o número da cópia (a 14 é desenhada pelo Power, sem paleta da ROM). */
export const stageSkin = (stage: number): number => (COPIES[stage] && !isPowerStage(stage) ? stage : 0);
```

(`isPowerStage` precisa estar declarado antes de `stageSkin`.)

- [ ] **Passo 4: nome em `web/src/render/text/strings.ts`**

```ts
export const STAGE_NAMES_PT = ['O Clássico', 'Rápido e Devagar', 'Bombardeio Orbital', 'Não Me Empurre', 'Escola de Choques',
  'Piso Traiçoeiro', 'Esconde-Explode', 'Caça-Níquel', 'Gangorra', 'Alfaiataria',
  // 11 em diante: cópias com outra paleta (game/stages.ts); a 14 é a arena clássica do Power Bomberman
  'O Clássico Noturno', 'O Clássico Gelado', 'O Clássico em Brasa', 'Clássica PB'] as const;
```

- [ ] **Passo 5: servidor `web/server/sala.mjs`**

Troque `const QUICK_STAGES = [1, 11, 12, 13];` por `const QUICK_STAGES = [1, 11, 12, 13, 14];` e
`L.stage = clampInt(n.stage, 1, 13, L.stage);   // 11 a 13: cópias da 1 com outras cores (src/game/stages.ts)` por
`L.stage = clampInt(n.stage, 1, 14, L.stage);   // 11 a 14: cópias da 1 (a 14 com o visual Power; src/game/stages.ts)`.

- [ ] **Passo 6: rodar os testes da fase e os de telas/glifos**

Run: `cd web && npx vitest run tests/power/stage14.test.ts tests/screens/stage.test.ts tests/screens/glyph-coverage.test.ts tests/net && npx tsc --noEmit`
Expected: PASS e tsc limpo.

- [ ] **Passo 7: commit**

```bash
git add web/src/game/stages.ts web/src/render/text/strings.ts web/server/sala.mjs web/tests/power/stage14.test.ts
git commit -m "feat(fases): fase 14 Clássica PB (regras da fase 1, visual do Power)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 4: desenhista Power (pacote em tempo de execução, animações e desenho)

**Possui:** `web/src/render/power/pack.ts`, `web/src/render/power/anim.ts`, `web/src/render/power/draw.ts`,
`web/tests/power/anim.test.ts`, `web/tests/power/draw.test.ts`.

**Interfaces:**
- `pack.ts`: `PowerImg`, `PowerPack { fundo; blocos: PowerImg[]; efeitos: PowerImg[]; classico: PowerImg[][] }`,
  `POWER_W = 320`, `POWER_FIELD_DX = 32`, `BLOCO`, `EFEITO`, `SHEET`, `stripRects(count, size)`, `sheetRects()`,
  `powerState: { pack: PowerPack | null; status: 'idle' | 'loading' | 'ok' | 'error' }`,
  `bootPowerPack(base: string): Promise<boolean>`.
- `anim.ts`: `classicCell(p: { act: PlayerAct; face: 0 | 2 | 4 | 6; actT0: number }, tick: number, walk: number): { col: number; row: number }`
  e `FACE_ROW`.
- `draw.ts`: `drawPowerArena(ctx, round, pack)`, `drawPowerActors(actors, round, view, pack, bank, chars, frame, crowns)`,
  `powerBank(bank, pack)`, `PLAYER_DX = -16`, `PLAYER_DY = -23`.

- [ ] **Passo 1: escrever os testes de animação (falham)**

`web/tests/power/anim.test.ts`:

```ts
import { classicCell, FACE_ROW } from '../../src/render/power/anim';
import type { PlayerAct } from '../../src/core/types';

const ACTS: PlayerAct[] = ['idle', 'walk', 'lift', 'carryIdle', 'carryWalk', 'throw', 'punch', 'pPunch', 'detonate', 'stunned',
  'dying', 'victory', 'mounting', 'dismount', 'launched', 'pushed', 'shocked', 'dance', 'bad', 'held', 'dropped'];
const FACES = [0, 2, 4, 6] as const;
const at = (act: PlayerAct, face: 0 | 2 | 4 | 6 = 4, t = 0, walk = 0) => classicCell({ act, face, actT0: 100 }, 100 + t, walk);

describe('classicCell: ação do núcleo → célula da folha do Power', () => {
  it('direções: face 0 cima, 2 direita, 4 baixo, 6 esquerda → linhas 2, 1, 0, 3', () => {
    expect(FACE_ROW).toEqual({ 0: 2, 2: 1, 4: 0, 6: 3 });
    expect(at('idle', 0)).toEqual({ col: 0, row: 2 });
    expect(at('idle', 6)).toEqual({ col: 0, row: 3 });
  });
  it('toda ação, em toda direção e em vários tempos, cai dentro da folha 10×8', () => {
    for (const act of ACTS) for (const face of FACES) for (const t of [0, 5, 21, 40, 200]) for (const walk of [0, 9, 17]) {
      const c = at(act, face, t, walk);
      expect(c.col, `${act}/${face}/${t}`).toBeGreaterThanOrEqual(0);
      expect(c.col).toBeLessThan(10);
      expect(c.row).toBeGreaterThanOrEqual(0);
      expect(c.row).toBeLessThan(8);
    }
  });
  it('andando: colunas pela sequência de passos (walkFrame 1, 0, 2, 0)', () => {
    expect([0, 1, 9, 17, 25].map(w => at('walk', 4, 0, w).col)).toEqual([0, 1, 0, 2, 0]);
  });
  it('soco, detonar, levantar, carregar', () => {
    expect(at('punch').col).toBe(3);
    expect(at('pPunch').col).toBe(3);
    expect(at('detonate').col).toBe(5);
    expect(at('lift').col).toBe(6);
    expect(at('throw').col).toBe(6);
    expect(at('carryIdle').col).toBe(7);
    expect([0, 1, 9].map(w => at('carryWalk', 4, 0, w).col)).toEqual([7, 8, 7]);
  });
  it('morte: linha 4, colunas 0 a 8 em 22 ticks', () => {
    expect(at('dying', 4, 0)).toEqual({ col: 0, row: 4 });
    expect(at('dying', 4, 21)).toEqual({ col: 8, row: 4 });
    expect(at('dying', 4, 60)).toEqual({ col: 8, row: 4 });
  });
  it('chocado, atordoado, vitória e dança', () => {
    expect([0, 8, 16, 24].map(t => at('shocked', 4, t).col)).toEqual([0, 1, 2, 0]);
    expect([0, 6, 12, 18, 24].map(t => at('stunned', 4, t))).toEqual([6, 7, 8, 9, 6].map(col => ({ col, row: 5 })));
    expect(at('victory', 4, 8 * 9)).toEqual({ col: 1, row: 6 });
    expect(at('dance', 4, 8)).toEqual({ col: 1, row: 7 });
  });
});
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `cd web && npx vitest run tests/power/anim.test.ts`
Expected: FAIL (módulo não existe).

- [ ] **Passo 3: escrever `web/src/render/power/anim.ts`**

```ts
// Animações do bomber clássico do Power (spec 2026-10-14-power-classica §4): ação do núcleo → célula da folha 10×8
// (33×33 por célula). Linhas 0–3 = baixo, direita, cima, esquerda; 4 morte; 5 chocado/atordoado; 6–7 vitória/dança.
import type { PlayerAct } from '../../core/types';
import { walkFrame } from '../view';

/** `face` do núcleo (0 cima, 2 direita, 4 baixo, 6 esquerda) → linha da folha. */
export const FACE_ROW: Readonly<Record<number, number>> = { 0: 2, 2: 1, 4: 0, 6: 3 };
/** Ticks da animação de morte (o núcleo pisca até o 21 e some). */
const DEATH_TICKS = 22;

export interface CellRef { col: number; row: number }

/** Célula da folha para a pose de `p` no `tick`; `walk` = contador de passos da visão (`ViewState.walk`). */
export function classicCell(p: { act: PlayerAct; face: 0 | 2 | 4 | 6; actT0: number }, tick: number, walk: number): CellRef {
  const row = FACE_ROW[p.face] ?? 0, t = Math.max(0, tick - p.actT0);
  const dir = (col: number): CellRef => ({ col, row });
  const loop = (r: number, first: number, n: number, ticks: number): CellRef => ({ col: first + (Math.floor(t / ticks) % n), row: r });
  switch (p.act) {
    case 'walk': case 'bad': return dir(walkFrame(walk));
    case 'punch': case 'pPunch': return dir(3);
    case 'detonate': return dir(5);
    case 'lift': case 'throw': return dir(6);
    case 'carryIdle': return dir(7);
    case 'carryWalk': return dir(walkFrame(walk) === 0 ? 7 : 8);
    case 'dying': return { col: Math.min(8, Math.floor((t * 9) / DEATH_TICKS)), row: 4 };
    case 'shocked': return loop(5, 0, 3, 8);
    case 'stunned': return loop(5, 6, 4, 6);
    case 'victory': return loop(6, 0, 8, 8);
    case 'dance': return loop(7, 0, 8, 8);
    default: return dir(0);   // idle, held, launched, pushed, dropped, mounting, dismount
  }
}
```

- [ ] **Passo 4: rodar e ver passar**

Run: `cd web && npx vitest run tests/power/anim.test.ts`
Expected: PASS.

- [ ] **Passo 5: escrever `web/src/render/power/pack.ts`**

```ts
// Pacote Power em tempo de execução (web/public/power-pack, gerado por web/scripts/power-pack/build.mjs): baixa o
// pacote.json e as imagens e corta cada quadro num canvas próprio. Chega em segundo plano; até lá (ou se falhar) a fase
// Clássica PB usa o desenho da fase 1.

export type PowerImg = CanvasImageSource & { width: number; height: number };

export interface PowerPack {
  /** Fundo pronto de 320×224: decoração, borda, piso e pilares. */
  fundo: PowerImg;
  /** Quadros de 16×16 dos blocos (índices em `BLOCO`). */
  blocos: PowerImg[];
  /** Quadros de 16×16 da bomba e da explosão (índices em `EFEITO`). */
  efeitos: PowerImg[];
  /** Por vaga (0..4): as 80 células da folha do bomber, `linha * 10 + coluna`. */
  classico: PowerImg[][];
}

/** Largura da base na fase Clássica PB e deslocamento do campo de 256 dentro dela. */
export const POWER_W = 320;
export const POWER_FIELD_DX = 32;
export const BLOCO = { parado: 0, queima: [1, 2, 3, 4, 5, 6], pressao: 7 } as const;
export const EFEITO = { bomba: 0, explosao: 4 } as const;
export const SHEET = { cell: 33, cols: 10, rows: 8 } as const;
const TILE = 16;

export interface Rect { x: number; y: number; w: number; h: number }
/** `count` quadros de `size`×`size` lado a lado numa tira. */
export const stripRects = (count: number, size: number): Rect[] =>
  Array.from({ length: count }, (_, k) => ({ x: k * size, y: 0, w: size, h: size }));
/** As células da folha do bomber, `linha * 10 + coluna`. */
export const sheetRects = (): Rect[] =>
  Array.from({ length: SHEET.cols * SHEET.rows }, (_, k) => ({ x: (k % SHEET.cols) * SHEET.cell, y: Math.floor(k / SHEET.cols) * SHEET.cell, w: SHEET.cell, h: SHEET.cell }));

interface PackJson { versao: number; fundo: string; blocos: string; efeitos: string; classico: string[] }

export const powerState: { pack: PowerPack | null; status: 'idle' | 'loading' | 'ok' | 'error' } = { pack: null, status: 'idle' };

async function image(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return createImageBitmap(await res.blob());
}
function cut(img: ImageBitmap, rects: Rect[], w: number, h: number, name: string): PowerImg[] {
  if (img.width !== w || img.height !== h) throw new Error(`${name}: ${img.width}×${img.height}, esperado ${w}×${h}`);
  return rects.map(r => {
    const c = document.createElement('canvas');
    c.width = r.w; c.height = r.h;
    c.getContext('2d')!.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return c;
  });
}

/** Carrega o pacote de `base` (com a barra final). false = falhou (aviso no console, uma vez). */
export async function bootPowerPack(base: string): Promise<boolean> {
  powerState.status = 'loading';
  try {
    const res = await fetch(`${base}pacote.json`);
    if (!res.ok) throw new Error(`pacote.json: HTTP ${res.status}`);
    const j = (await res.json()) as PackJson;
    if (j.versao !== 1 || j.classico.length !== 5) throw new Error(`pacote.json inesperado (versão ${j.versao})`);
    const [fundo, blocos, efeitos, ...classico] = await Promise.all([j.fundo, j.blocos, j.efeitos, ...j.classico].map(f => image(base + f)));
    powerState.pack = {
      fundo: cut(fundo, [{ x: 0, y: 0, w: POWER_W, h: 224 }], POWER_W, 224, j.fundo)[0],
      blocos: cut(blocos, stripRects(8, TILE), 8 * TILE, TILE, j.blocos),
      efeitos: cut(efeitos, stripRects(64, TILE), 64 * TILE, TILE, j.efeitos),
      classico: classico.map((s, k) => cut(s, sheetRects(), SHEET.cols * SHEET.cell, SHEET.rows * SHEET.cell, j.classico[k])),
    };
    powerState.status = 'ok';
    return true;
  } catch (e) {
    powerState.status = 'error';
    console.warn('pacote Power indisponível; a fase Clássica PB usa o desenho da fase 1:', e);
    return false;
  }
}
```

- [ ] **Passo 6: escrever o teste do desenho (falha)**

`web/tests/power/draw.test.ts`:

```ts
import { drawPowerArena, drawPowerActors, powerBank, PLAYER_DX, PLAYER_DY } from '../../src/render/power/draw';
import { stripRects, sheetRects, BLOCO, EFEITO, POWER_FIELD_DX, type PowerPack } from '../../src/render/power/pack';
import { createView, updateView } from '../../src/render/view';
import { createRound, makeRng, defaultRules, CODE, cellOf, px, FLAME_PIECE } from '../../src/core';
import type { SpriteBank } from '../../src/render/sprite-bank';

const tagged = (tag: string) => ({ width: 16, height: 16, tag });
function fakePack(): PowerPack {
  return {
    fundo: { width: 320, height: 224, tag: 'fundo' } as never,
    blocos: stripRects(8, 16).map((_, k) => tagged(`bloco${k}`)) as never,
    efeitos: stripRects(64, 16).map((_, k) => tagged(`efeito${k}`)) as never,
    classico: [0, 1, 2, 3, 4].map(s => sheetRects().map((_, k) => ({ width: 33, height: 33, tag: `bomber${s}:${k}` }))) as never,
  };
}
function fakeBank(): SpriteBank {
  const plain = { width: 16, height: 16 };
  const tiles = { floor: plain, floorAlt: plain, hard: plain, wall: plain, soft: plain, burning: [plain, plain], bg: '#000' };
  return {
    bomber: () => ({ width: 16, height: 24, tag: 'fallback-bomber' }), head: () => plain, headCry: () => plain,
    bomb: () => ({ width: 16, height: 16, tag: 'fallback-bomb' }), item: () => plain, flame: () => plain, crown: () => plain,
    trophy: () => plain, clock: () => plain,
    text: (s: string) => ({ width: s.length * 6, height: 12, tag: `text:${s}` }),
    plainText: (s: string) => ({ width: s.length * 6, height: 10, tag: `plain:${s}` }),
    tiles: () => tiles,
  } as unknown as SpriteBank;
}
interface Call { tag: string; x: number; y: number }
function fakeCtx() {
  const calls: Call[] = [];
  const ctx = {
    calls, fillStyle: '', globalAlpha: 1,
    fillRect() {}, clearRect() {},
    drawImage(img: { tag?: string }, x: number, y: number) { calls.push({ tag: img.tag ?? '?', x, y }); },
  };
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

describe('drawPowerArena', () => {
  it('fundo em (0,0) e cada bloco no lugar da casa, deslocado 32 px', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const ctx = fakeCtx();
    drawPowerArena(ctx, round, fakePack());
    expect(ctx.calls[0]).toEqual({ tag: 'fundo', x: 0, y: 0 });
    const softs = round.grid.filter(v => v === CODE.SOFT).length;
    expect(softs).toBeGreaterThan(0);
    expect(ctx.calls.filter(c => c.tag === `bloco${BLOCO.parado}`)).toHaveLength(softs);
    const c = round.grid.indexOf(CODE.SOFT), col = c % 17, lin = Math.floor(c / 17);
    expect(ctx.calls).toContainEqual({ tag: `bloco${BLOCO.parado}`, x: 16 * col - 8 + POWER_FIELD_DX, y: 16 * lin + 24 });
  });
  it('queima avança 1 quadro a cada 4 ticks; chama usa a peça do Power', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const burn = cellOf(4, 1), flame = cellOf(5, 3);
    round.grid[burn] = CODE.BURNING; round.cellT0[burn] = round.tick - 9; round.cellAux[burn] = 0;
    round.grid[flame] = CODE.FLAME; round.cellT0[flame] = round.tick - 10; round.cellAux[flame] = FLAME_PIECE.TIP_UP;
    const ctx = fakeCtx();
    drawPowerArena(ctx, round, fakePack());
    expect(ctx.calls).toContainEqual({ tag: `bloco${BLOCO.queima[2]}`, x: 16 * 4 - 8 + 32, y: 16 * 1 + 24 });
    expect(ctx.calls).toContainEqual({ tag: `efeito${EFEITO.explosao + 20}`, x: 16 * 5 - 8 + 32, y: 16 * 3 + 24 });
  });
});

describe('drawPowerActors', () => {
  it('desenha os 5 jogadores com a folha da própria vaga, na pose parada, e a etiqueta nP', () => {
    const round = createRound(1, defaultRules(), makeRng());
    const view = createView();
    updateView(view, round, []);
    const ctx = fakeCtx();
    drawPowerActors(ctx, round, view, fakePack(), fakeBank(), [0, 1, 2, 3, 4], 0, [0, 0, 0, 0, 0]);
    for (const p of round.players) {
      const row = ({ 0: 2, 2: 1, 4: 0, 6: 3 } as Record<number, number>)[p.face];
      expect(ctx.calls).toContainEqual({ tag: `bomber${p.slot}:${row * 10}`, x: px(p.x) + PLAYER_DX, y: px(p.y) + PLAYER_DY });
      expect(ctx.calls.some(c => c.tag === `text:${p.slot + 1}P`)).toBe(true);
    }
    expect(ctx.calls.some(c => c.tag === 'fallback-bomber')).toBe(false);
  });
  it('powerBank troca só a bomba pela do Power', () => {
    const b = powerBank(fakeBank(), fakePack());
    expect((b.bomb(0) as unknown as { tag: string }).tag).toBe(`efeito${EFEITO.bomba}`);
    expect((b.bomb(1) as unknown as { tag: string }).tag).toBe(`efeito${EFEITO.bomba + 2}`);
    expect((b.item(3) as unknown as { width: number }).width).toBe(16);
  });
});
```

- [ ] **Passo 7: rodar e ver falhar**

Run: `cd web && npx vitest run tests/power/draw.test.ts`
Expected: FAIL (módulo `draw.ts` não existe).

- [ ] **Passo 8: escrever `web/src/render/power/draw.ts`**

```ts
// Desenhista Power da fase Clássica PB (spec 2026-10-14-power-classica §5). A arena vai na base de 320×224; o resto
// (itens, bombas, montarias, HUD) sai do desenho sem ROM (`drawRound`) num canvas de 256×224 que a batalha sobrepõe em
// x = POWER_FIELD_DX, e os jogadores do Power vão por cima, nesse mesmo canvas.
import { BURN, CODE, GRID_H, GRID_W, cellOf, invisibleVisible, px, type RoundState } from '../../core';
import type { SpriteBank } from '../sprite-bank';
import { drawRound, PLAYER_COLORS } from '../draw-game';
import { flameShrink, type ViewState } from '../view';
import type { HdSkip } from '../hdart/cover';
import { BLOCO, EFEITO, POWER_FIELD_DX, type PowerPack } from './pack';
import { classicCell, FACE_ROW } from './anim';

/** Canto da célula 33×33 do bomber em relação ao centro (`px(x)`, `px(y)`): corpo em x 8–23, pés em y≈30. */
export const PLAYER_DX = -16;
export const PLAYER_DY = -23;
/** O que `drawRound` pula: a arena e as chamas são do Power (na base) e os jogadores também (aqui). */
const POWER_SKIP: HdSkip = new Set(['arena', 'flames', 'players']);
const TEAM_TAG_COLORS = ['#ff5f5f', '#ffffff'];
const HUD_BOTTOM = 24;
const DEATH_TICKS = 22;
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
      const k = round.cellAux[c] === BURN.SOFT ? Math.min(BLOCO.queima.length - 1, Math.floor((round.tick - round.cellT0[c]) / 4)) : BLOCO.queima.length - 1;
      ctx.drawImage(pack.blocos[BLOCO.queima[k]], x, y);
    } else if (v === CODE.FLAME) {
      const f = PIECE_FRAME[round.cellAux[c]] ?? 0, s = SHRINK_FRAME[flameShrink(round.tick - round.cellT0[c])];
      ctx.drawImage(pack.efeitos[EFEITO.explosao + f + s], x, y);
    } else if (v === CODE.FALLING) { ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(x + 2, y + 10, 12, 5); }
  }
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
  bank: SpriteBank, chars: number[], frame: number, crowns: number[]): void {
  drawRound(actors, round, view, powerBank(bank, pack), chars, frame, crowns, { skip: POWER_SKIP });
  drawPowerPlayers(actors, round, view, pack, bank);
}

function drawPowerPlayers(ctx: CanvasRenderingContext2D, round: RoundState, view: ViewState, pack: PowerPack, bank: SpriteBank): void {
  const shown = round.players.filter(p => p.present && (p.state === 'alive' || p.state === 'dying'))
    .sort((p, q) => p.y - q.y || p.z - q.z || p.slot - q.slot);
  for (const p of shown) {
    if (p.state === 'dying' && round.tick - p.hitT0 >= DEATH_TICKS) continue;
    if (p.state === 'alive' && (!invisibleVisible(p) || (p.inv & 2) !== 0)) continue;
    const { col, row } = classicCell(p, round.tick, view.walk[p.slot]);
    const x = px(p.x) + PLAYER_DX, y = px(p.y) + PLAYER_DY - p.z;
    ctx.drawImage(pack.classico[p.slot % pack.classico.length][row * 10 + col], x, y);
    if (p.state === 'alive') {
      const color = round.rules.mode === 'team' ? TEAM_TAG_COLORS[p.team] : PLAYER_COLORS[p.slot];
      const tag = bank.text(`${p.slot + 1}P`, color);
      ctx.drawImage(tag, px(p.x) + 1 - Math.floor(tag.width / 2), Math.max(HUD_BOTTOM, y + 7 - tag.height - 1));
    }
  }
  // Bomber Vingador: o bomber do Power semitransparente, parado na direção dele
  ctx.globalAlpha = 0.7;
  for (const b of round.bad) ctx.drawImage(pack.classico[b.slot % pack.classico.length][(FACE_ROW[b.face] ?? 0) * 10], b.x - 1 + PLAYER_DX, b.y + PLAYER_DY);
  ctx.globalAlpha = 1;
}
```

Notas para o implementador: confira que `BURN`, `CODE`, `GRID_H`, `GRID_W`, `cellOf`, `invisibleVisible`, `px` e
`FLAME_PIECE` saem de `src/core/index.ts` (o `draw-game.ts` já importa os mesmos de `'../core'`). A ordem de
`FLAME_PIECE` é CENTER 0, ARM_UP 1, ARM_RIGHT 2, ARM_DOWN 3, ARM_LEFT 4, TIP_UP 5, TIP_RIGHT 6, TIP_DOWN 7, TIP_LEFT 8;
`PIECE_FRAME` segue essa ordem (centro 0, meio vertical 8, meio horizontal 4, ponta de cima 20, direita 12, baixo 24,
esquerda 16).

- [ ] **Passo 9: rodar os testes da tarefa e os tipos**

Run: `cd web && npx vitest run tests/power/anim.test.ts tests/power/draw.test.ts && npx tsc --noEmit`
Expected: PASS e tsc limpo.

- [ ] **Passo 10: commit**

```bash
git add web/src/render/power web/tests/power/anim.test.ts web/tests/power/draw.test.ts
git commit -m "feat(power): desenhista da fase Clássica PB (arena, blocos, explosão e bomber clássico)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 5: ligar o desenhista na batalha (onda 2)

**Possui:** `web/src/screens/battle.ts`, `web/src/main.ts` (só a carga do pacote), `web/src/net/online.ts`,
`web/tests/power/battle-power.test.ts`.

**Interfaces:**
- Consome: `isPowerStage` (Tarefa 3), `Screen.baseWidth` e `Display.setBaseWidth` (Tarefa 2), `powerState`,
  `bootPowerPack`, `POWER_W`, `POWER_FIELD_DX`, `drawPowerArena`, `drawPowerActors` (Tarefa 4).
- Produz: `BattleScreen.fieldDx(): number` (0, ou 32 na fase Clássica PB).

- [ ] **Passo 1: escrever o teste (falha)**

`web/tests/power/battle-power.test.ts`:

```ts
import { battleScreen } from '../../src/screens/battle';
import { createMatchSession, resetCarry } from '../../src/game/match-session';
import { parseConfig } from '../../src/game/config';
import { powerState, stripRects, sheetRects } from '../../src/render/power/pack';
import { mkApp } from '../screens/helpers';

const img = (w: number, h: number) => ({ width: w, height: h });
function withPack(on: boolean): void {
  powerState.pack = on ? {
    fundo: img(320, 224) as never,
    blocos: stripRects(8, 16).map(() => img(16, 16)) as never,
    efeitos: stripRects(64, 16).map(() => img(16, 16)) as never,
    classico: [0, 1, 2, 3, 4].map(() => sheetRects().map(() => img(33, 33))) as never,
  } : null;
}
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
```

- [ ] **Passo 2: rodar e ver falhar**

Run: `cd web && npx vitest run tests/power/battle-power.test.ts`
Expected: FAIL (`fieldDx` não existe).

- [ ] **Passo 3: `web/src/screens/battle.ts`**

Imports novos:

```ts
import { isPowerStage } from '../game/stages';
import { powerState, POWER_W, POWER_FIELD_DX, type PowerPack } from '../render/power/pack';
import { drawPowerArena, drawPowerActors } from '../render/power/draw';
import { SCREEN_W, SCREEN_H } from '../render/display';
```

(junte `SCREEN_W, SCREEN_H` ao import de `../render/display` que já traz `sampleBase`.)

No tipo `BattleScreen`, acrescente `fieldDx(): number;` junto de `banners(): Banners;`.

Dentro de `battleScreen`, depois de `const humanGp = ...`, acrescente:

```ts
  /** Pacote Power quando a fase é a Clássica PB e ele já carregou; senão null (desenho da fase 1). */
  const power = (): PowerPack | null => (isPowerStage(ms.cfg.stage) ? powerState.pack : null);
  /** Canvas de 256×224 dos atores na fase Clássica PB, sobreposto à base de 320 em x = POWER_FIELD_DX. */
  let actors: CanvasRenderingContext2D | null = null;
  const actorsCtx = (): CanvasRenderingContext2D => {
    if (!actors) {
      const c = document.createElement('canvas');
      c.width = SCREEN_W; c.height = SCREEN_H;
      actors = c.getContext('2d')!;
      actors.imageSmoothingEnabled = false;
    }
    return actors;
  };
```

No objeto devolvido, acrescente (perto de `banners`):

```ts
    baseWidth: () => (power() ? POWER_W : SCREEN_W),
    fieldDx: () => (power() ? POWER_FIELD_DX : 0),
```

Troque `fx: () => { fxShown = app.settings.options.fx; return fxShown ? fxFrame : null; },` por:

```ts
    // Clássica PB: os efeitos de pixel dependem do quadro da ROM e ficam desligados nesta etapa
    fx: () => { fxShown = app.settings.options.fx && !power(); return fxShown ? fxFrame : null; },
```

No começo de `draw(ctx, bank, frame)`, depois de `last = { bank, frame };`, acrescente:

```ts
      const pack = power();
      if (pack) {
        const crowns = [...crownsOf(ms.match)], a = actorsCtx();
        pixels = null;
        drawPowerArena(ctx, round, pack);
        drawPowerActors(a, round, view, pack, bank, ms.cfg.chars, frame, crowns);
        drawBombLevels(a, bank, round);
        drawBattleOverlays(a, bank, { paused, disconnected, ...banners() });
        ctx.drawImage(a.canvas, POWER_FIELD_DX, 0);
        return;
      }
```

- [ ] **Passo 4: `web/src/main.ts` carrega o pacote no boot**

Logo depois da linha `if (!romTraceUrl) void bootPack(`${import.meta.env.BASE_URL}rom-pack.dat`);`, acrescente:

```ts
// Visual Power (fase Clássica PB): o pacote chega em segundo plano; até lá a fase usa o desenho da fase 1.
void bootPowerPack(`${import.meta.env.BASE_URL}power-pack/`);
```

e o import `import { bootPowerPack } from './render/power/pack';`.

- [ ] **Passo 5: `web/src/net/online.ts` desloca os nomes junto com o campo**

Em `drawNames`, troque `const x = L.ox + entX(p.x) * L.sx;` por:

```ts
      const x = L.ox + (entX(p.x) + dx) * L.sx;
```

e, antes do `for (const p of round.players)`, acrescente:

```ts
    const dx = (this.app.screen as { fieldDx?: () => number }).fieldDx?.() ?? 0;   // Clássica PB: campo 32 px à direita
```

- [ ] **Passo 6: rodar o teste, a suíte inteira, os tipos e o build**

Run: `cd web && npx vitest run tests/power && npx vitest run && npx tsc --noEmit && npm run build`
Expected: os testes de `tests/power` passam; na suíte, só as 2 falhas pré-existentes (ver Restrições globais); tsc
limpo; build sem erro.

- [ ] **Passo 7: commit**

```bash
git add web/src/screens/battle.ts web/src/main.ts web/src/net/online.ts web/tests/power/battle-power.test.ts
git commit -m "feat(power): fase Clássica PB desenhada pelo desenhista Power na batalha" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Passo 8: verificação visual**

1. `cd web && npx vite --port 5199` (em segundo plano).
2. Abra `http://localhost:5199/?quick&stage=14&players=5&humans=0&seed=7` no navegador do Playwright
   (`playwright-core`, já nas dependências de desenvolvimento; o Chrome/Edge instalado serve como `executablePath`) e
   tire uma captura depois de ~4 s (rodada em jogo, com CPUs andando e explosões).
3. Monte a referência: a arena da room `rm_battle_classic1c` composta com as mesmas camadas (é o próprio
   `classica-fundo.png`) e confira, lado a lado com a captura:
   - o campo do jogo cai exatamente no campo da arena (blocos alinhados às casas, nada meio-tile deslocado);
   - os bombers ficam de pé nas casas (pés na casa, não flutuando); se não, ajuste `PLAYER_DX`/`PLAYER_DY`;
   - bomba e explosão no lugar das casas; queima dos blocos visível.
4. Se ajustar constantes, rode `npx vitest run tests/power` de novo e faça um commit
   `fix(power): ajuste de posição do bomber clássico` com a linha `Co-Authored-By`.
5. Mande as duas imagens ao usuário.

---

## Aceite do plano

- `cd web && npx vitest run tests/power` passa (png, pack-files, stage14, anim, draw, battle-power).
- `cd web && npx vitest run` sem falhas novas (só as 2 pré-existentes listadas nas Restrições globais).
- `cd web && npx tsc --noEmit` limpo e `npm run build` sem erro.
- `?quick&stage=14` mostra a arena clássica do Power em 320×224, com os blocos, a bomba, a explosão e os 5 bombers
  clássicos coloridos por vaga; as fases 1, 11, 12 e 13 continuam iguais.

## Riscos

- **Recorte vertical:** o HUD do Crown Blast ocupa os 24 px do topo, então a arena fica 16 px mais baixa que na tela do
  Power e a faixa de tijolos de baixo sai cortada em ~8 px. Visível na verificação; corrigir fica para a etapa do HUD do
  Power.
- **Posição do bomber:** `PLAYER_DX`/`PLAYER_DY` vêm da medida da folha; o ajuste fino é feito na verificação visual.
- **Ritmo das animações:** as durações seguem as do Crown Blast; o Power pode ser mais rápido ou mais lento (código YYC,
  sem fonte). Ajuste só em `anim.ts`.
- **Personagem escolhido:** na Clássica PB todos são o bomber clássico; o rosto no HUD ainda é o do personagem escolhido
  na seleção do SB4 (HUD do Power fica para depois).
- **Sala online:** quem estiver numa versão antiga do jogo não tem a fase 14; como hoje, todos precisam da mesma versão.
