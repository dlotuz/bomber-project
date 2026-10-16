// Áudio do Power na fase Clássica PB (spec 2026-10-15-power-partida-completa §2): eventos da partida → sons do Power
// e músicas/vozes do Crown Blast → arquivos do Power, tocados por um `SamplePlayer` (WebAudio, sample-player.ts).
import type { GameEvent } from '../core/types';
import { MUSIC, VOICE } from '../app/audio';

/** Quem toca as amostras (nomes estáveis do pacote: `sons` e `musicas` do pacote.json). */
export interface SamplePlayer {
  play(name: string): void;
  /** Toca a música `name` (null = cala na hora). */
  music(name: string | null): void;
  fadeMusic(): void;
  setVolume(music: number, sfx: number): void;
}

/** Caveiras: a coleta toca o som da caveira, não o do item. */
const SKULL_FIRST = 0x21, SKULL_LAST = 0x2c;
/** Morte: voz logo depois do acerto e o "KO" quando o bomber some (os mesmos atrasos do som da ROM). */
const DEATH_VOICE_AFTER = 2, DEATH_SFX_AFTER = 13;
const MUSIC_FILE: Readonly<Record<number, string>> = {
  [MUSIC.battleStart]: 'comeco', [MUSIC.battle]: 'batalha', [MUSIC.score]: 'placar', [MUSIC.victory]: 'vitoria', [MUSIC.draw]: 'empate',
};
const VOICE_FILE: Readonly<Record<number, string>> = {
  [VOICE.battleStart]: 'voz-comeco', [VOICE.victory]: 'voz-vencedor', [VOICE.draw]: 'voz-empate',
};

/** Louies (tipos 0x11..0x15): cor do grito ao ficar pronto e som da habilidade (o Roxo não tem som próprio: as bombas
 *  já tocam o delas). */
const LOUIE_SOUND: Readonly<Record<number, string>> = { 0x11: 'azul', 0x12: 'rosa', 0x13: 'verde', 0x14: 'amarelo', 0x15: 'roxo' };
const LOUIE_ABILITY_SOUND: Readonly<Record<string, string>> = { azul: 'louie-chute', rosa: 'louie-pulo', verde: 'louie-rola', amarelo: 'louie-chute' };

export class PowerAudio {
  private t = 0;
  private later: { at: number; name: string }[] = [];
  constructor(private player: SamplePlayer) {}

  /** Sons dos eventos de um tick; o mesmo som não repete no mesmo tick (várias explosões juntas). */
  handle(ev: readonly GameEvent[]): void {
    const now = new Set<string>();
    const play = (...names: string[]) => names.forEach(n => now.add(n));
    for (const e of ev) {
      switch (e.type) {
        case 'bomb_placed': play('bomba'); break;
        case 'explosion': play('explosao'); break;
        case 'item_picked': play(e.item >= SKULL_FIRST && e.item <= SKULL_LAST ? 'caveira' : 'item'); break;
        case 'disease_passed': play('contagio', 'voz-caveira'); break;
        case 'bomb_kicked': play('chute'); break;
        case 'punch': case 'p_punch': play('soco'); break;
        case 'throw': play('arremesso', 'voz-arremesso'); break;
        case 'bomb_bounce': play('quique'); break;
        case 'bomb_landed': play('pouso'); break;
        case 'player_hit':
          this.later.push({ at: this.t + DEATH_VOICE_AFTER, name: `voz-morte${(e.slot % 7) + 1}` });
          this.later.push({ at: this.t + DEATH_SFX_AFTER, name: 'morte' });
          break;
        case 'stunned': play('atordoado', `voz-atordoado${(e.slot % 4) + 1}`); break;
        case 'hurry': play('hurry', 'voz-hurry'); break;
        case 'pressure_step': play('pressao'); break;
        case 'victory_sfx': play('vitoria'); break;
        case 'time_up': this.player.music(null); play('tempo', 'voz-tempo'); break;
        case 'mount': {
          const cor = LOUIE_SOUND[(e as { mount?: number }).mount ?? -1];
          if (!cor) break;
          if (e.id === 'mount_start') play('louie-choca');
          else if (e.id === 'mount_ready') play(`louie-${cor}`);
          else if (e.id === 'mount_ability') { const a = LOUIE_ABILITY_SOUND[cor]; if (a) play(a); }
          else if (e.id === 'mount_lost') play('louie-morte');
          break;
        }
        default: break;
      }
    }
    now.forEach(n => this.player.play(n));
  }
  /** Um por tick do App: toca os sons atrasados que venceram. */
  tick(): void {
    this.t++;
    const due = this.later.filter(l => l.at <= this.t);
    if (!due.length) return;
    this.later = this.later.filter(l => l.at > this.t);
    due.forEach(l => this.player.play(l.name));
  }
  /** Música do Crown Blast com equivalente no Power: toca e devolve true; senão false (fica com a ROM). */
  music(id: number): boolean {
    const name = MUSIC_FILE[id];
    if (name) this.player.music(name);
    return !!name;
  }
  voice(id: number): boolean {
    const name = VOICE_FILE[id];
    if (name) this.player.play(name);
    return !!name;
  }
  stopMusic(): void { this.player.music(null); }
  fade(): void { this.player.fadeMusic(); }
  setVolume(music: number, sfx: number): void { this.player.setVolume(music, sfx); }
}
