import { PowerAudio, type SamplePlayer } from '../../src/audio/power-audio';
import { AudioDirector, MUSIC, VOICE, setGameEventAudio } from '../../src/app/audio';
import type { GameEvent } from '../../src/core/types';
import { RecordingSink } from '../screens/helpers';

class FakePlayer implements SamplePlayer {
  log: string[] = [];
  play(name: string): void { this.log.push(`som:${name}`); }
  music(name: string | null): void { this.log.push(`musica:${name}`); }
  fadeMusic(): void { this.log.push('fade'); }
  setVolume(m: number, s: number): void { this.log.push(`volume:${m}:${s}`); }
}

describe('PowerAudio: eventos da partida → sons do Power', () => {
  const one = (e: GameEvent): string[] => { const p = new FakePlayer(); new PowerAudio(p).handle([e]); return p.log; };
  it('cada evento toca o som certo (e a voz, quando o Power tem)', () => {
    expect(one({ type: 'bomb_placed', slot: 0, cell: 40 })).toEqual(['som:bomba']);
    expect(one({ type: 'explosion', cell: 40, owner: 0 })).toEqual(['som:explosao']);
    expect(one({ type: 'item_picked', slot: 0, item: 0x01 })).toEqual(['som:item']);
    expect(one({ type: 'item_picked', slot: 0, item: 0x23 })).toEqual(['som:caveira']);
    expect(one({ type: 'disease_passed', from: 0, to: 1 })).toEqual(['som:contagio', 'som:voz-caveira']);
    expect(one({ type: 'bomb_kicked', slot: 0 })).toEqual(['som:chute']);
    expect(one({ type: 'punch', slot: 0 })).toEqual(['som:soco']);
    expect(one({ type: 'throw', slot: 0 })).toEqual(['som:arremesso', 'som:voz-arremesso']);
    expect(one({ type: 'bomb_bounce', cell: 40 })).toEqual(['som:quique']);
    expect(one({ type: 'bomb_landed', cell: 40 })).toEqual(['som:pouso']);
    expect(one({ type: 'stunned', slot: 2 })).toEqual(['som:atordoado', 'som:voz-atordoado3']);
    expect(one({ type: 'hurry' })).toEqual(['som:hurry', 'som:voz-hurry']);
    expect(one({ type: 'pressure_step', cell: 40 })).toEqual(['som:pressao']);
    expect(one({ type: 'victory_sfx', slot: 0 })).toEqual(['som:vitoria']);
    expect(one({ type: 'time_up' })).toEqual(['musica:null', 'som:tempo', 'som:voz-tempo']);
    expect(one({ type: 'footstep', slot: 0 })).toEqual([]);
  });
  it('Louies: chocar, grito da cor, habilidade e nocaute; montarias do SB4 ficam caladas', () => {
    const m = (id: string, mount: number) => ({ type: 'mount', id, slot: 0, mount }) as GameEvent;
    expect(one(m('mount_start', 0x13))).toEqual(['som:louie-choca']);
    expect(one(m('mount_ready', 0x13))).toEqual(['som:louie-verde']);
    expect(one(m('mount_ability', 0x11))).toEqual(['som:louie-chute']);
    expect(one(m('mount_ability', 0x12))).toEqual(['som:louie-pulo']);
    expect(one(m('mount_ability', 0x13))).toEqual(['som:louie-rola']);
    expect(one(m('mount_ability', 0x15))).toEqual([]);
    expect(one(m('mount_lost', 0x14))).toEqual(['som:louie-morte']);
    expect(one(m('mount_start', 0xc))).toEqual([]);
  });
  it('várias explosões no mesmo tick tocam o som uma vez', () => {
    const p = new FakePlayer();
    new PowerAudio(p).handle([{ type: 'explosion', cell: 1, owner: 0 }, { type: 'explosion', cell: 2, owner: 1 }]);
    expect(p.log).toEqual(['som:explosao']);
  });
  it('morte: voz 2 ticks depois e o "KO" 13 ticks depois', () => {
    const p = new FakePlayer(), a = new PowerAudio(p);
    a.handle([{ type: 'player_hit', slot: 1 }]);
    const at: [number, string][] = [];
    for (let t = 1; t <= 14; t++) { const n = p.log.length; a.tick(); for (const s of p.log.slice(n)) at.push([t, s]); }
    expect(at).toEqual([[2, 'som:voz-morte2'], [13, 'som:morte']]);
  });
  it('músicas e vozes com equivalente no Power; as outras não', () => {
    const p = new FakePlayer(), a = new PowerAudio(p);
    expect([MUSIC.battleStart, MUSIC.battle, MUSIC.score, MUSIC.victory, MUSIC.draw].map(id => a.music(id))).toEqual([true, true, true, true, true]);
    expect(p.log).toEqual(['musica:comeco', 'musica:batalha', 'musica:placar', 'musica:vitoria', 'musica:empate']);
    expect(a.music(MUSIC.menus)).toBe(false);
    expect([VOICE.battleStart, VOICE.victory, VOICE.draw].map(id => a.voice(id))).toEqual([true, true, true]);
    expect(p.log.slice(5)).toEqual(['som:voz-comeco', 'som:voz-vencedor', 'som:voz-empate']);
  });
});

describe('AudioDirector com o áudio do Power', () => {
  afterEach(() => setGameEventAudio(() => {}));
  function setup() {
    const sink = new RecordingSink(), player = new FakePlayer(), d = new AudioDirector(sink);
    d.setPowerAudio(new PowerAudio(player));
    return { sink, player, d };
  }
  it('fase Power: música de batalha e eventos vão para o Power, e a ROM só para', () => {
    const { sink, player, d } = setup();
    const rom: unknown[] = [];
    setGameEventAudio((_s, ev) => rom.push(...ev));
    d.setPowerStage(true);
    d.music(MUSIC.battle);
    d.playEvents([{ type: 'bomb_placed', slot: 0, cell: 40 }]);
    expect(player.log).toEqual(['musica:batalha', 'som:bomba']);
    expect(sink.of('music')).toEqual([]);
    expect(sink.of('stop')).toHaveLength(1);
    expect(rom).toEqual([]);
  });
  it('música sem equivalente (menus) vai para a ROM e cala a do Power', () => {
    const { sink, player, d } = setup();
    d.setPowerStage(true);
    d.music(MUSIC.menus);
    expect(sink.of('music').map(c => c.id)).toEqual([MUSIC.menus]);
    expect(player.log).toEqual(['musica:null']);
  });
  it('fora da fase Power tudo segue para a ROM', () => {
    const { sink, player, d } = setup();
    const rom: unknown[] = [];
    setGameEventAudio((_s, ev) => rom.push(...ev));
    d.music(MUSIC.battle);
    d.voice(VOICE.battleStart);
    d.playEvents([{ type: 'bomb_placed', slot: 0, cell: 40 }]);
    expect(sink.of('music').map(c => c.id)).toEqual([MUSIC.battle]);
    expect(sink.of('voice').map(c => c.id)).toEqual([VOICE.battleStart]);
    expect(rom).toHaveLength(1);
    expect(player.log).toEqual(['musica:null']);
  });
  it('fade e volume chegam ao Power', () => {
    const { player, d } = setup();
    d.setVolume(0.5, 0.8);
    d.fade();
    expect(player.log).toEqual(['volume:0.5:0.8', 'fade']);
  });
});
