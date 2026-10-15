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
