import { stripRects, sheetRects, louieRects, TIRAS, LOUIE_CORES, type PowerPack, type TiraId } from '../../src/render/power/pack';

/** Tamanho e quadros de cada tira (os do pacote gerado). */
const TIRA_DIMS: Record<TiraId, [number, number, number]> = {
  hud: [320, 24, 1], relogio: [16, 16, 14], digitos: [8, 8, 12], itens: [16, 16, 128], moldura: [16, 16, 7],
  surge: [24, 24, 6], pega: [16, 32, 14], 'item-queima': [16, 32, 8], hurry: [36, 48, 5], 'time-up': [256, 128, 1],
  ovo: [20, 16, 8], 'ovo-choca': [32, 32, 5], 'louie-ko': [40, 40, 12], 'louie-alma': [32, 32, 8],
};

/** Pacote Power falso: cada quadro é um objeto com `tag` ("bloco3", "itens:64", "bomber2:60"…). */
export function fakePack(): PowerPack {
  const t = (tag: string, width = 16, height = 16) => ({ width, height, tag });
  return {
    fundo: t('fundo', 320, 224) as never,
    blocos: stripRects(8, 16).map((_, k) => t(`bloco${k}`)) as never,
    efeitos: stripRects(64, 16).map((_, k) => t(`efeito${k}`)) as never,
    classico: [0, 1, 2, 3, 4].map(s => sheetRects().map((_, k) => t(`bomber${s}:${k}`, 33, 33))) as never,
    tiras: Object.fromEntries(TIRAS.map(id => {
      const [w, h, n] = TIRA_DIMS[id];
      return [id, Array.from({ length: n }, (_, k) => t(`${id}:${k}`, w, h))];
    })) as never,
    louies: Object.fromEntries(LOUIE_CORES.map(c => [c, louieRects().map((_, k) => t(`louie-${c}:${k}`, 41, 41))])) as never,
    sons: {},
    musicas: {},
  };
}
