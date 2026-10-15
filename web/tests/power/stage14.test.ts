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
