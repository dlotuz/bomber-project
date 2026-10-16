import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error módulo .mjs sem tipos
import { loopOf } from '../../scripts/power-pack/build.mjs';

const DIR = fileURLToPath(new URL('../../public/power-pack/', import.meta.url));
/** Largura e altura do cabeçalho IHDR. */
const size = (file: string): [number, number] => {
  const b = readFileSync(DIR + file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('pacote Power versionado (web/public/power-pack)', () => {
  const pacote = JSON.parse(readFileSync(DIR + 'pacote.json', 'utf8'));
  it('pacote.json na versão 3 com os arquivos da fase Clássica PB', () => {
    expect(pacote.versao).toBe(3);
    expect([pacote.fundo, pacote.blocos, pacote.efeitos]).toEqual(['classica-fundo.png', 'classica-blocos.png', 'efeitos.png']);
    expect(pacote.classico).toEqual(['classico-0.png', 'classico-1.png', 'classico-2.png', 'classico-3.png', 'classico-4.png']);
  });
  it('cada imagem tem o tamanho que o desenhista espera', () => {
    expect(size(pacote.fundo)).toEqual([320, 224]);
    expect(size(pacote.blocos)).toEqual([128, 16]);
    expect(size(pacote.efeitos)).toEqual([1024, 16]);
    for (const f of pacote.classico) expect(size(f)).toEqual([330, 264]);
  });
  it('tiras do HUD, dos itens e das faixas: quadros do tamanho do sprite do Power, lado a lado', () => {
    const want: Record<string, [number, number, number]> = {
      hud: [320, 24, 1], relogio: [16, 16, 14], digitos: [8, 8, 12], itens: [16, 16, 128], moldura: [16, 16, 7],
      surge: [24, 24, 6], pega: [16, 32, 14], 'item-queima': [16, 32, 8], hurry: [36, 48, 5], 'time-up': [256, 128, 1],
      ovo: [20, 16, 8], 'ovo-choca': [32, 32, 5], 'louie-ko': [40, 40, 12], 'louie-alma': [32, 32, 8],
    };
    expect(Object.keys(pacote.tiras).sort()).toEqual(Object.keys(want).sort());
    for (const [k, [w, h, n]] of Object.entries(want)) {
      expect(pacote.tiras[k]).toEqual({ arquivo: `${k}.png`, w, h, quadros: n });
      expect(size(pacote.tiras[k].arquivo)).toEqual([w * n, h]);
    }
  });
  it('folhas dos 5 Louies: 14 × 8 células de 41 px', () => {
    expect(Object.keys(pacote.louies)).toEqual(['azul', 'rosa', 'verde', 'amarelo', 'roxo']);
    for (const f of Object.values(pacote.louies) as string[]) expect(size(f)).toEqual([574, 328]);
  });
  it('todo som e toda música do mapa estão na pasta som/', () => {
    for (const f of Object.values(pacote.sons) as string[]) expect(existsSync(DIR + f), f).toBe(true);
    for (const m of Object.values(pacote.musicas) as { arquivo: string }[]) expect(existsSync(DIR + m.arquivo), m.arquivo).toBe(true);
    expect(pacote.musicas.batalha.laco).toBe(true);
    expect(pacote.musicas.comeco.laco).toBe(false);
  });
  it('laço da música pelo nome do Power, em segundos', () => {
    expect(loopOf('super1__8333_1072203_N.ogg', 44100)).toEqual({ inicio: 8333 / 44100, fim: 1072203 / 44100 });
    expect(loopOf('battle_start.ogg', 44100)).toEqual({ inicio: 0, fim: 0 });
    expect(pacote.musicas.batalha.inicio).toBeCloseTo(8333 / 44100, 6);
  });
});
