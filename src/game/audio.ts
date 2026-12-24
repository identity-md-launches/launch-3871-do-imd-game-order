// Every sound is made here from oscillators and noise. Nothing is created before the first click.
import type { EventName } from './sim.ts';

export class Sound {
  muted = false;
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private wing!: { osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode };
  private beat = 0;
  private nextBeat = 0;
  private voice = 1;

  /** Call from a click, tap or key press. */
  unlock(): void {
    if (!this.ac) {
      try {
        this.ac = new AudioContext();
      } catch {
        return;
      }
      const ac = this.ac;
      this.out = ac.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      const lim = ac.createDynamicsCompressor();
      this.out.connect(lim).connect(ac.destination);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const osc = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();
      const pan = ac.createStereoPanner();
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      osc.frequency.value = 520;
      osc2.frequency.value = 527;
      filter.type = 'bandpass';
      filter.frequency.value = 1300;
      filter.Q.value = 1.1;
      gain.gain.value = 0;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(pan).connect(this.out);
      osc.start();
      osc2.start();
      this.wing = { osc, osc2, gain, pan, filter };
    }
    if (this.ac.state === 'suspended') void this.ac.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.02);
  }
  setVoice(v: number): void {
    this.voice = v;
  }
  suspend(): void {
    if (this.ac?.state === 'running') void this.ac.suspend();
  }
  resume(): void {
    if (this.ac?.state === 'suspended') void this.ac.resume();
  }

  /** The wing hum follows speed, weight and how close the ear is. */
  hum(on: boolean, speed: number, belly: number, near: number, x: number): void {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    const f = 470 + speed * 190 - belly * 170 + near * 120;
    this.wing.osc.frequency.setTargetAtTime(f, t, 0.05);
    this.wing.osc2.frequency.setTargetAtTime(f * (1.014 + 0.01 * Math.sin(t * 23)), t, 0.05);
    this.wing.gain.gain.setTargetAtTime(on ? 0.025 + speed * 0.04 + near * 0.13 : 0, t, 0.06);
    this.wing.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, x * 1.6 - 0.8)), t, 0.05);
  }

  /** A sneaky plucked bass line that gets nervous with the sleeper. */
  music(on: boolean, tension: number): void {
    if (!this.ac || !on) return;
    const t = this.ac.currentTime;
    if (this.nextBeat < t) this.nextBeat = t + 0.05;
    const step = tension >= 1 ? 0.135 : 0.27 - tension * 0.05;
    while (this.nextBeat < t + 0.12) {
      const at = this.nextBeat;
      const calm = [0, null, 3, null, 7, null, 6, 3, 0, null, 3, null, 8, 7, null, null];
      const wild = [0, 0, 12, 0, 1, 1, 13, 1, 3, 3, 15, 3, 1, 1, 13, 7];
      const n = (tension >= 1 ? wild : calm)[this.beat % 16];
      if (n !== null) this.tone(98 * 2 ** (n / 12), at, 0.2, 0.13, 'triangle');
      if (this.beat % 4 === 2) this.hiss(at, 0.03, 0.02, 7000, 'highpass');
      if (this.beat % 32 === 28 && tension < 1) this.tone(98 * 2 ** (27 / 12), at, 0.3, 0.03, 'sine');
      this.beat++;
      this.nextBeat += step;
    }
  }

  private tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine', to = f): void {
    const ac = this.ac;
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f), at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + Math.min(0.012, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.out);
    o.start(at);
    o.stop(at + len + 0.03);
  }

  private hiss(at: number, len: number, vol: number, freq: number, type: BiquadFilterType = 'bandpass', to = freq, q = 0.9): void {
    const ac = this.ac;
    if (!ac) return;
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    s.buffer = this.noise;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, at);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + Math.min(0.03, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(this.out);
    s.start(at, Math.random() * 0.5);
    s.stop(at + len + 0.03);
  }

  /** Nonsense syllables: the sleeper's voice. */
  private mumble(count: number, loud: number, pitch: number): void {
    const ac = this.ac;
    if (!ac) return;
    let t = ac.currentTime;
    for (let i = 0; i < count; i++) {
      const len = 0.09 + Math.random() * 0.09;
      const f0 = 150 * this.voice * pitch * (0.85 + Math.random() * 0.4);
      const o = ac.createOscillator();
      const f = ac.createBiquadFilter();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f0 * (0.8 + Math.random() * 0.4), t + len);
      f.type = 'bandpass';
      f.Q.value = 5;
      f.frequency.setValueAtTime(400 + Math.random() * 900, t);
      f.frequency.linearRampToValueAtTime(400 + Math.random() * 900, t + len);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f).connect(g).connect(this.out);
      o.start(t);
      o.stop(t + len + 0.02);
      t += len + 0.02;
    }
  }

  click(): void {
    if (this.ac) this.tone(660, this.ac.currentTime, 0.07, 0.12, 'triangle', 880);
  }

  play(e: EventName, n = 0): void {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    switch (e) {
      case 'buzz':
        [0, 4, 7].forEach((k, i) => this.tone(520 * 2 ** ((k + n * 2) / 12), t + i * 0.06, 0.12, 0.13, 'square'));
        break;
      case 'land':
        this.tone(900, t, 0.06, 0.1, 'sine', 500);
        break;
      case 'sip':
        this.tone(300 + Math.random() * 80, t, 0.11, 0.14, 'sine', 620);
        break;
      case 'enough':
        [0, 7, 12].forEach((k, i) => this.tone(440 * 2 ** (k / 12), t + i * 0.09, 0.2, 0.13, 'triangle'));
        break;
      case 'full':
        this.tone(170, t, 0.32, 0.22, 'sawtooth', 85);
        break;
      case 'hungry':
        this.tone(130, t, 0.28, 0.2, 'triangle', 210);
        this.tone(200, t + 0.3, 0.2, 0.2, 'triangle', 110);
        break;
      case 'restless':
        this.mumble(3, 0.16, 0.9);
        break;
      case 'talk':
        this.mumble(4 + Math.floor(n * 4), 0.13, 1);
        break;
      case 'wake':
        [0, 1].forEach((i) => this.tone(i ? 466 : 440, t, 0.55, 0.14, 'sawtooth', i ? 932 : 880));
        this.mumble(7, 0.3, 1.6);
        break;
      case 'doze':
        this.tone(330, t, 0.5, 0.12, 'sine', 160);
        break;
      case 'hidden':
        this.tone(240, t, 0.12, 0.09, 'sine', 180);
        break;
      case 'alarm':
        for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1320 : 1560, t + i * 0.1, 0.08, 0.13, 'square');
        break;
      case 'warn':
        this.hiss(t, 0.5, 0.09, 300, 'bandpass', 1300);
        break;
      case 'slam':
      case 'selfslap':
        this.hiss(t, 0.14, 0.75, 2300, 'bandpass', 700);
        this.tone(150, t, 0.2, 0.5, 'sine', 48);
        if (e === 'selfslap') {
          this.tone(700, t + 0.1, 0.4, 0.1, 'sine', 260);
          this.mumble(2, 0.24, 1.35);
        }
        break;
      case 'throw':
        this.hiss(t, 0.45, 0.24, 500, 'bandpass', 2400, 3);
        break;
      case 'zap-on':
        for (let i = 0; i < 7; i++) this.tone(80 + Math.random() * 60, t + i * 0.07, 0.05, 0.12, 'sawtooth');
        this.hiss(t, 0.55, 0.12, 5200, 'highpass');
        break;
      case 'dodge':
        this.tone(620, t, 0.08, 0.1, 'triangle', 1240);
        break;
      case 'inhale':
        this.hiss(t, 1.5, 0.16, 180, 'bandpass', 620, 2.5);
        for (let i = 0; i < 16; i++) this.tone(72 + (i % 2) * 14, t + i * 0.085, 0.07, 0.11, 'sawtooth');
        break;
      case 'exhale':
        this.hiss(t, 1.3, 0.16, 1400, 'bandpass', 400, 2);
        this.tone(980, t + 0.1, 1.0, 0.04, 'sine', 640);
        break;
      case 'cough':
        this.hiss(t, 0.16, 0.5, 900);
        this.hiss(t + 0.22, 0.2, 0.6, 700);
        break;
      case 'peek-cue':
        this.tone(1175, t, 0.12, 0.13, 'sine');
        this.tone(1568, t + 0.13, 0.22, 0.13, 'sine');
        break;
      case 'peek':
        this.tone(400, t, 0.14, 0.09, 'square', 800);
        break;
      case 'seen':
        this.tone(1000, t, 0.1, 0.1, 'square');
        break;
      case 'foot-in':
      case 'foot-out':
        this.hiss(t, 0.2, 0.16, e === 'foot-in' ? 1500 : 700, 'bandpass', e === 'foot-in' ? 600 : 1700);
        break;
      case 'crouch':
        this.tone(230, t, 0.75, 0.07, 'sawtooth', 200);
        break;
      case 'leap':
        this.tone(480, t, 0.42, 0.18, 'sawtooth', 1050);
        break;
      case 'cat-miss':
        this.tone(760, t, 0.35, 0.12, 'sawtooth', 320);
        this.tone(90, t, 0.12, 0.25, 'sine', 50);
        break;
      case 'win':
        [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => this.tone(392 * 2 ** (k / 12), t + i * 0.11, 0.22, 0.16, 'triangle'));
        break;
      default:
        break;
    }
  }

  dead(cause: string): void {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    if (cause === 'racket') {
      for (let i = 0; i < 12; i++) this.tone(60 + Math.random() * 1400, t + i * 0.045, 0.05, 0.17, 'sawtooth');
      this.hiss(t, 0.6, 0.35, 5000, 'highpass');
    } else if (cause === 'cat') {
      this.hiss(t, 0.1, 0.5, 700);
      this.tone(120, t + 0.75, 0.4, 0.28, 'sawtooth', 62);
    } else if (cause === 'smoke') this.tone(900, t, 1.1, 0.17, 'sine', 110);
    else this.hiss(t, 0.22, 0.6, 520, 'lowpass', 180);
    [7, 6, 5, 0].forEach((k, i) => this.tone(196 * 2 ** (k / 12), t + 0.5 + i * 0.2, i === 3 ? 0.6 : 0.2, 0.15, 'triangle', i === 3 ? 120 : undefined));
  }
}
