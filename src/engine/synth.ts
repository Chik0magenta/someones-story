/**
 * 음원 파일이 없을 때 쓰는 합성 임시 사운드 (Web Audio API).
 * 외부 음원을 내려받지 않고, 실제 파일이 들어오면 자동으로 파일이 우선합니다.
 */

type Ctx = AudioContext;

function envGain(ctx: Ctx, dest: AudioNode, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dest);
  return g;
}

function tone(ctx: Ctx, dest: AudioNode, freq: number, t: number, opts: { type?: OscillatorType; peak?: number; attack?: number; decay?: number; glideTo?: number } = {}) {
  const { type = 'sine', peak = 0.2, attack = 0.005, decay = 0.25, glideTo } = opts;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + attack + decay);
  osc.connect(envGain(ctx, dest, t, peak, attack, decay));
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: Ctx, dest: AudioNode, t: number, dur: number, peak: number, filter: { type: BiquadFilterType; freq: number; to?: number; q?: number }) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter.type;
  f.frequency.setValueAtTime(filter.freq, t);
  if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, t + dur);
  f.Q.value = filter.q ?? 1;
  src.connect(f);
  f.connect(envGain(ctx, dest, t, peak, 0.01, dur));
  src.start(t);
  src.stop(t + dur + 0.05);
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export function playSynthSfx(ctx: Ctx, dest: AudioNode, id: string): void {
  const t = ctx.currentTime + 0.01;
  switch (id) {
    case 'sfx_click':
      tone(ctx, dest, 880, t, { peak: 0.08, decay: 0.06 });
      break;
    case 'sfx_page':
      noise(ctx, dest, t, 0.28, 0.12, { type: 'bandpass', freq: 1800, to: 4200, q: 0.8 });
      break;
    case 'sfx_scrap':
      noise(ctx, dest, t, 0.12, 0.08, { type: 'highpass', freq: 2500 });
      tone(ctx, dest, midi(79), t + 0.08, { type: 'triangle', peak: 0.1, decay: 0.25 });
      tone(ctx, dest, midi(84), t + 0.16, { type: 'triangle', peak: 0.09, decay: 0.35 });
      break;
    case 'sfx_stamp':
      tone(ctx, dest, 140, t, { peak: 0.35, attack: 0.003, decay: 0.18, glideTo: 70 });
      noise(ctx, dest, t, 0.09, 0.1, { type: 'lowpass', freq: 900 });
      break;
    case 'sfx_complete':
      [72, 76, 79, 84].forEach((n, i) => tone(ctx, dest, midi(n), t + i * 0.11, { type: 'triangle', peak: 0.11, decay: 0.7 }));
      break;
    case 'sfx_correct':
      noise(ctx, dest, t, 0.12, 0.04, { type: 'highpass', freq: 3000 });
      tone(ctx, dest, midi(88), t + 0.06, { peak: 0.08, decay: 0.5 });
      break;
    case 'sfx_retry':
      tone(ctx, dest, midi(69), t, { type: 'triangle', peak: 0.08, decay: 0.18 });
      tone(ctx, dest, midi(65), t + 0.14, { type: 'triangle', peak: 0.07, decay: 0.25 });
      break;
    case 'sfx_hint':
      [91, 96].forEach((n, i) => tone(ctx, dest, midi(n), t + i * 0.07, { peak: 0.05, decay: 0.35 }));
      break;
    case 'sfx_typing':
      noise(ctx, dest, t, 0.025, 0.05, { type: 'bandpass', freq: 3200, q: 2 });
      break;
    case 'sfx_send':
      tone(ctx, dest, 520, t, { peak: 0.12, attack: 0.004, decay: 0.12, glideTo: 1100 });
      break;
    case 'sfx_receive':
      tone(ctx, dest, midi(81), t, { peak: 0.09, decay: 0.15 });
      tone(ctx, dest, midi(88), t + 0.12, { peak: 0.08, decay: 0.3 });
      break;
    default:
      break;
  }
}

/**
 * 오르골풍 임시 BGM. 따뜻하고 조금 향수를 자극하는 8마디 루프.
 */
export class MusicBox {
  private ctx: Ctx;
  private out: GainNode;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private readonly bpm = 76;

  // 8마디 코드 (MIDI): Fmaj7 Em7 Dm7 Cmaj7 / Fmaj7 Em7 Dm7 G
  private readonly chords = [
    [53, 57, 60, 64],
    [52, 55, 59, 62],
    [50, 53, 57, 60],
    [48, 52, 55, 59],
    [53, 57, 60, 64],
    [52, 55, 59, 62],
    [50, 53, 57, 60],
    [43, 50, 55, 59],
  ];
  // 한 마디 8개의 8분음표 아르페지오 패턴 (코드 구성음 인덱스, +12는 옥타브)
  private readonly pattern = [0, 2, 3, 14, 1, 2, 3, 2];
  // 멜로디 (마디별 [8분음표 위치, MIDI])
  private readonly melody: [number, number][][] = [
    [[0, 76], [4, 74]],
    [[0, 74], [3, 72], [4, 71]],
    [[0, 72], [4, 69]],
    [[0, 71], [2, 72], [4, 67]],
    [[0, 76], [2, 77], [4, 79]],
    [[0, 79], [3, 77], [4, 76]],
    [[0, 74], [2, 72], [4, 69]],
    [[0, 71], [4, 74]],
  ];

  constructor(ctx: Ctx, dest: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  start(fadeMs: number, level: number) {
    if (this.timer !== null) return;
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(0.0001, now);
    this.out.gain.linearRampToValueAtTime(level, now + Math.max(0.05, fadeMs / 1000));
    this.nextTime = now + 0.1;
    this.step = 0;
    this.timer = window.setInterval(() => this.schedule(), 80);
    this.schedule();
  }

  setLevel(level: number) {
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(level, now, 0.08);
  }

  stop(fadeMs: number) {
    if (this.timer === null) return;
    const now = this.ctx.currentTime;
    const end = now + Math.max(0.03, fadeMs / 1000);
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0.0001, end);
    window.clearInterval(this.timer);
    this.timer = null;
  }

  private schedule() {
    const eighth = 60 / this.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.35) {
      const bar = Math.floor(this.step / 8) % this.chords.length;
      const pos = this.step % 8;
      const chord = this.chords[bar];
      const idx = this.pattern[pos];
      const note = chord[idx % 4] + (idx >= 4 ? 12 : 0) + 12;
      this.bell(midi(note), this.nextTime, 0.045, 1.4);
      if (pos === 0) this.bass(midi(chord[0] - 12), this.nextTime, eighth * 8);
      for (const [p, n] of this.melody[bar]) if (p === pos) this.bell(midi(n + 12), this.nextTime, 0.06, 2.2);
      this.nextTime += eighth;
      this.step++;
    }
  }

  private bell(freq: number, t: number, peak: number, decay: number) {
    tone(this.ctx, this.out, freq, t, { peak, attack: 0.004, decay });
    tone(this.ctx, this.out, freq * 2.01, t, { peak: peak * 0.25, attack: 0.003, decay: decay * 0.4 });
  }

  private bass(freq: number, t: number, dur: number) {
    tone(this.ctx, this.out, freq, t, { type: 'triangle', peak: 0.05, attack: 0.05, decay: dur });
  }
}
