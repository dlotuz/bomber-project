import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { coreStage, stageSkin, isPowerStage, POWER_STAGE, STAGE_MAX, VISIBLE_STAGES } from '../../src/game/stages';
import { STAGE_NAMES_PT } from '../../src/render/text/strings';
import { parseConfig } from '../../src/game/config';

describe('fase 19: Clássica PB', () => {
  it('o núcleo joga a fase 1 e a arena não troca de paleta', () => {
    expect(POWER_STAGE).toBe(19);
    expect(coreStage(19)).toBe(1);
    expect(stageSkin(19)).toBe(0);
    expect(isPowerStage(19)).toBe(true);
    expect(isPowerStage(1)).toBe(false);
    expect(isPowerStage(11)).toBe(false);
  });
  it('aparece na seleção, tem nome e vale na URL (?stage=19)', () => {
    expect(STAGE_MAX).toBe(19);
    expect(VISIBLE_STAGES).toContain(19);
    expect(STAGE_NAMES_PT[18]).toBe('Clássica PB');
    expect(parseConfig('?quick&stage=19').stage).toBe(19);
  });
  it('o servidor da sala aceita a fase 19 e a sorteia na partida rápida', () => {
    const src = readFileSync(fileURLToPath(new URL('../../server/sala.mjs', import.meta.url)), 'utf8');
    expect(src).toContain('const QUICK_STAGES = [1, 11, 12, 13, 14, 15, 16, 17, 18, 19];');
    expect(src).toContain('clampInt(n.stage, 1, 19, L.stage)');
  });
});
