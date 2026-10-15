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
