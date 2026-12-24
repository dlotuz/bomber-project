// Tocador de amostras do Power (WAV/OGG do power-pack) com WebAudio. Contexto próprio, criado no 1º gesto
// (`resume`); os arquivos são decodificados sob demanda e guardados. Uma música por vez, com o laço do Power.
import type { SamplePlayer } from './power-audio';
import type { AudioOutput } from './output';
import type { PowerMusic } from '../render/power/pack';

interface Urls { sons: Record<string, string>; musicas: Record<string, PowerMusic> }
/** Fade da música: constante de tempo e quando a fonte é parada de vez. */
const FADE_TAU = 0.15, FADE_STOP = 0.8;

export class WebSamplePlayer implements SamplePlayer {
  private ctx: AudioContext | null = null;
  /** Soma de sons e música, já no volume das Opções (o CLIPE grava daqui). */
  private master: GainNode | null = null;
  private readonly outputListeners: ((o: AudioOutput) => void)[] = [];
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** Música pedida antes do gesto (ou do pacote): toca quando der. */
  private wanted: string | null = null;
  private token = 0;
  private vol: [number, number] = [1, 1];
  private warned = false;

  constructor(private urls: () => Urls | null) {}

  /** A saída do Power (nasce no 1º gesto); null antes disso. */
  get output(): AudioOutput | null { return this.ctx && this.master ? { ctx: this.ctx, node: this.master } : null; }
  /** Avisa quando a saída nasce; se já existe, avisa na hora. */
  onOutput(f: (o: AudioOutput) => void): void {
    this.outputListeners.push(f);
    if (this.output) f(this.output);
  }

  /** A cada gesto: cria/retoma o contexto e pré-carrega os sons (a 1ª explosão não espera o download). */
  resume(): void {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);
      this.musicGain.connect(this.master);
      this.setVolume(...this.vol);
      for (const f of this.outputListeners) f(this.output!);
    }
    void this.ctx.resume();
    const u = this.urls();
    if (u) for (const url of Object.values(u.sons)) void this.load(url);
    if (this.wanted && !this.current) this.music(this.wanted);
  }

  private load(url: string): Promise<AudioBuffer | null> {
    let b = this.buffers.get(url);
    if (!b) {
      const ctx = this.ctx!;
      b = fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: HTTP ${r.status}`))))
        .then(a => ctx.decodeAudioData(a))
        .catch(e => {
          if (!this.warned) { this.warned = true; console.warn('Crown Blast: som do Power indisponível:', e); }
          return null;
        });
      this.buffers.set(url, b);
    }
    return b;
  }

  play(name: string): void {
    const ctx = this.ctx, url = this.urls()?.sons[name];
    if (!ctx || !url || ctx.state !== 'running') return;
    void this.load(url).then(buf => {
      if (!buf || !this.sfxGain) return;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(this.sfxGain);
      s.start();
    });
  }

  music(name: string | null): void {
    const token = ++this.token;
    this.wanted = name;
    if (this.current) { try { this.current.src.stop(); } catch { /* já parou */ } this.current = null; }
    const ctx = this.ctx, m = name ? this.urls()?.musicas[name] : null;
    if (!name || !ctx || !m || !this.musicGain) return;
    void this.load(m.url).then(buf => {
      if (!buf || token !== this.token || !this.musicGain) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buf;
      src.loop = m.laco;
      if (m.laco && m.fim > m.inicio) { src.loopStart = m.inicio; src.loopEnd = m.fim; }
      src.connect(gain).connect(this.musicGain);
      src.onended = () => { if (this.current?.src === src) { this.current = null; this.wanted = null; } };
      src.start();
      this.current = { src, gain };
    });
  }

  fadeMusic(): void {
    const ctx = this.ctx, cur = this.current;
    ++this.token;
    this.wanted = null;
    if (!ctx || !cur) return;
    cur.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_TAU);
    try { cur.src.stop(ctx.currentTime + FADE_STOP); } catch { /* já parou */ }
    this.current = null;
  }

  setVolume(music: number, sfx: number): void {
    this.vol = [music, sfx];
    if (this.musicGain) this.musicGain.gain.value = music;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
  }
}
