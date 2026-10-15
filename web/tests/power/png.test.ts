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
