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
  /** Etapa B: quadros de cada tira (HUD, relógio, dígitos, itens, moldura, surge, pega, item-queima, hurry, time-up). */
  tiras: Record<TiraId, PowerImg[]>;
  /** Etapa C: folha de cada Louie em células de 41×41 (`linha * 14 + coluna`). */
  louies: Record<LouieCor, PowerImg[]>;
  /** Sons (nome estável → URL) e músicas (com o laço em segundos), para o áudio do Power. */
  sons: Record<string, string>;
  musicas: Record<string, PowerMusic>;
}

export const TIRAS = ['hud', 'relogio', 'digitos', 'itens', 'moldura', 'surge', 'pega', 'item-queima', 'hurry', 'time-up',
  'ovo', 'ovo-choca', 'louie-ko', 'louie-alma'] as const;
/** Louies do lote 1, na ordem dos tipos 0x11..0x15. */
export const LOUIE_CORES = ['azul', 'rosa', 'verde', 'amarelo', 'roxo'] as const;
export type LouieCor = typeof LOUIE_CORES[number];
export const LOUIE_SHEET = { cell: 41, cols: 14, rows: 8 } as const;
export const louieRects = (): Rect[] => Array.from({ length: LOUIE_SHEET.cols * LOUIE_SHEET.rows }, (_, k) =>
  ({ x: (k % LOUIE_SHEET.cols) * LOUIE_SHEET.cell, y: Math.floor(k / LOUIE_SHEET.cols) * LOUIE_SHEET.cell, w: LOUIE_SHEET.cell, h: LOUIE_SHEET.cell }));
export type TiraId = typeof TIRAS[number];
export interface PowerMusic { url: string; laco: boolean; inicio: number; fim: number }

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

interface PackJson {
  versao: number; fundo: string; blocos: string; efeitos: string; classico: string[];
  tiras: Record<TiraId, { arquivo: string; w: number; h: number; quadros: number }>;
  louies: Record<LouieCor, string>;
  sons: Record<string, string>;
  musicas: Record<string, { arquivo: string; laco: boolean; inicio: number; fim: number }>;
}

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
    if (j.versao !== 3 || j.classico.length !== 5 || TIRAS.some(t => !j.tiras?.[t]) || LOUIE_CORES.some(c => !j.louies?.[c])) {
      throw new Error(`pacote.json inesperado (versão ${j.versao})`);
    }
    const tiraFiles = TIRAS.map(t => j.tiras[t].arquivo), louieFiles = LOUIE_CORES.map(c => j.louies[c]);
    const imgs = await Promise.all([j.fundo, j.blocos, j.efeitos, ...j.classico, ...tiraFiles, ...louieFiles].map(f => image(base + f)));
    const [fundo, blocos, efeitos] = imgs, classico = imgs.slice(3, 8), tiraImgs = imgs.slice(8, 8 + TIRAS.length);
    const louieImgs = imgs.slice(8 + TIRAS.length);
    const tiras = Object.fromEntries(TIRAS.map((t, k) => {
      const { w, h, quadros } = j.tiras[t];
      return [t, cut(tiraImgs[k], stripRects(quadros, w).map(r => ({ ...r, h })), w * quadros, h, tiraFiles[k])];
    })) as Record<TiraId, PowerImg[]>;
    powerState.pack = {
      fundo: cut(fundo, [{ x: 0, y: 0, w: POWER_W, h: 224 }], POWER_W, 224, j.fundo)[0],
      blocos: cut(blocos, stripRects(8, TILE), 8 * TILE, TILE, j.blocos),
      efeitos: cut(efeitos, stripRects(64, TILE), 64 * TILE, TILE, j.efeitos),
      classico: classico.map((s, k) => cut(s, sheetRects(), SHEET.cols * SHEET.cell, SHEET.rows * SHEET.cell, j.classico[k])),
      tiras,
      louies: Object.fromEntries(LOUIE_CORES.map((c, k) => [c, cut(louieImgs[k], louieRects(),
        LOUIE_SHEET.cols * LOUIE_SHEET.cell, LOUIE_SHEET.rows * LOUIE_SHEET.cell, louieFiles[k])])) as Record<LouieCor, PowerImg[]>,
      sons: Object.fromEntries(Object.entries(j.sons).map(([k, f]) => [k, base + f])),
      musicas: Object.fromEntries(Object.entries(j.musicas).map(([k, m]) => [k, { url: base + m.arquivo, laco: m.laco, inicio: m.inicio, fim: m.fim }])),
    };
    powerState.status = 'ok';
    return true;
  } catch (e) {
    powerState.status = 'error';
    console.warn('pacote Power indisponível; a fase Clássica PB usa o desenho da fase 1:', e);
    return false;
  }
}
