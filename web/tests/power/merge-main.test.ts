// A Clássica PB com o que veio da main: TROCAR MAPA na pausa, menu da pausa, MÚSICA PRÓPRIA e ALEATÓRIO.
import { battleScreen } from '../../src/screens/battle';
import { beginRound, createMatchSession, nextRoundIsPower, resetCarry } from '../../src/game/match-session';
import { parseConfig } from '../../src/game/config';
import { POWER_STAGE } from '../../src/game/stages';
import { AudioDirector, MUSIC, type OwnMusicPlayer } from '../../src/app/audio';
import { PowerAudio, type SamplePlayer } from '../../src/audio/power-audio';
import { BTN } from '../../src/game/core-api';
import { idleInput } from '../../src/input/input';
import { mkApp, press, settle, RecordingSink } from '../screens/helpers';

class FakePlayer implements SamplePlayer {
  log: string[] = [];
  play(n: string): void { this.log.push(`som:${n}`); }
  music(n: string | null): void { this.log.push(`musica:${n}`); }
  fadeMusic(): void { this.log.push('fade'); }
  setVolume(): void {}
}
const fakeOwn = (log: string[]): OwnMusicPlayer => ({
  count: 1, play: () => { log.push('play'); }, pause: () => { log.push('pause'); }, fade: () => { log.push('fade'); },
  setVolume: () => {}, pick: () => {}, clear: async () => {},
});

beforeEach(() => resetCarry());

describe('TROCAR MAPA de/para a Clássica PB', () => {
  it('os Louies entram e saem com a fase, na próxima rodada', () => {
    const ms = createMatchSession(parseConfig('?players=3&humans=1&stage=1'));
    expect(beginRound(ms).rules.louies).toBeFalsy();
    ms.nextStage = POWER_STAGE;
    expect(nextRoundIsPower(ms)).toBe(true);
    expect(beginRound(ms).rules.louies).toBe(true);
    ms.nextStage = 14;
    expect(nextRoundIsPower(ms)).toBe(false);
    expect(beginRound(ms).rules.louies).toBeFalsy();
  });
});

describe('áudio do Power com o resto', () => {
  it('voltar das Opções na pausa retoma a música do Power', () => {
    const { app, sink } = mkApp(), p = new FakePlayer();
    app.audio.setPowerAudio(new PowerAudio(p));
    const b = battleScreen(app, createMatchSession(parseConfig(`?players=3&humans=1&stage=${POWER_STAGE}`)));
    app.audio.bank(0x2f); app.audio.music(MUSIC.battle);
    app.go(b);
    while (b.round.phase === 'intro') app.update(idleInput());
    press(app, BTN.START);
    while (b.pauseMenu!.items[b.pauseMenu!.cursor] !== 'options') press(app, BTN.DOWN);
    press(app, BTN.A); settle(app);
    expect(app.screen.id).toBe('options');
    p.log = []; sink.clear();
    press(app, BTN.B); settle(app);
    expect(app.screen).toBe(b);
    expect(p.log).toContain('musica:batalha');
    expect(sink.of('music')).toEqual([]);
  });
  it('MÚSICA PRÓPRIA toca no lugar da do Power e para no TEMPO ESGOTADO', () => {
    const sink = new RecordingSink(), p = new FakePlayer(), own: string[] = [], d = new AudioDirector(sink);
    d.setPowerAudio(new PowerAudio(p)); d.setOwnMusic(fakeOwn(own), true); d.setPowerStage(true);
    d.music(MUSIC.battle);
    expect(own).toEqual(['play']);
    expect(p.log).not.toContain('musica:batalha');
    d.playEvents([{ type: 'time_up' }]);
    expect(own.at(-1)).toBe('pause');
  });
  it('o som da ROM que chega depois não repete a música que está no Power', () => {
    const d = new AudioDirector(), late = new RecordingSink();
    d.setPowerAudio(new PowerAudio(new FakePlayer())); d.setPowerStage(true);
    d.music(MUSIC.battle);
    d.setSink(late);
    expect(late.of('music')).toEqual([]);
  });
});
