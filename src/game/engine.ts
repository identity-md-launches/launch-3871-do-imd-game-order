// Runs the clock, reads mouse, touch and keys, draws the frame and reports to the interface.
import { drawCat, drawCoil, drawFan, drawPuffs, drawRoom, drawWindowCue } from './art-room.ts';
import { drawSleeper } from './art-sleeper.ts';
import { drawHiddenEyes, drawMosquito, drawSquashed } from './art-mosquito.ts';
import { drawAttacks, drawNoise, drawPhoneGlow, drawSnore, drawWarnings } from './art-attacks.ts';
import { Sound } from './audio.ts';
import { makeLayout } from './layout.ts';
import type { Layout } from './layout.ts';
import { TITLE_SCENE } from './levels.ts';
import { box, FONT, INK, line, oval, star, text } from './pen.ts';
import type { Ctx } from './pen.ts';
import { COOL, EAR_R, MAX_MULT, Sim, SPOT_R } from './sim.ts';
import type { SimEvent } from './sim.ts';
import type { Input, Level, Line, Result } from './types.ts';

export type Hint = 'move' | 'bite' | 'drinking' | 'enough' | 'stuffed' | 'awake' | 'hidden' | 'hungry' | 'buzz' | 'restless' | 'dawn' | 'peek' | 'smoke' | 'none';

export interface Hud {
  wake: number;
  phase: 'asleep' | 'restless' | 'awake';
  belly: number;
  goal: number;
  score: number;
  mult: number;
  cool: number;
  clock: string;
  hint: Hint;
}

export interface Callbacks {
  hud(h: Hud): void;
  end(r: Result, side: 'left' | 'right'): void;
}

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  size: number;
  color: string;
  shape: 'star' | 'dot' | 'z' | 'note';
  spin: number;
}
interface Popup {
  s: string;
  x: number;
  y: number;
  t: number;
  color: string;
}

const FINGER_LIFT = 58;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export class Engine {
  sound = new Sound();
  private cv: HTMLCanvasElement;
  private c: Ctx;
  private cb: Callbacks;
  private room = document.createElement('canvas');
  private nightArt = document.createElement('canvas');
  private lampArt = document.createElement('canvas');
  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private S = 1;
  private topPx = 0;
  private stage = { x: 0, y: 0, w: 1, h: 1 };
  private L!: Layout;
  private sim!: Sim;
  private mode: 'title' | 'play' | 'paused' = 'title';
  private input: Input = { kind: 'none', x: 0, y: 0, dx: 0, dy: 0, hold: false, touch: false };
  private keys = new Set<string>();
  private pointer: number | null = null;
  /** the finger on the glass, in CSS pixels from the corner of the canvas */
  private finger: { x: number; y: number } | null = null;
  private last = 0;
  private time = 0;
  private freeze = 0;
  private shake = 0;
  private flash = 0;
  private lit = 0;
  private cam = { x: 0, y: 0, z: 1, ax: 0, ay: 0 };
  private dots: Dot[] = [];
  private pops: Popup[] = [];
  private bubble: { line: Line; t: number; loud: boolean } | null = null;
  private zT = 0;
  private hint: Hint = 'move';
  private hintT = 0;
  private hungryT = 0;
  private everBit = false;
  private everBuzzed = false;
  private ended = false;
  private calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private raf = 0;
  private slow = 0;
  private maxDpr = 2;
  private off: (() => void)[] = [];

  constructor(cv: HTMLCanvasElement, cb: Callbacks) {
    this.cv = cv;
    this.c = cv.getContext('2d', { alpha: false }) as Ctx;
    this.cb = cb;
    this.listen();
    this.resize();
    this.title();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const f of this.off) f();
    this.sound.suspend();
  }

  // ---- what the interface can ask for ----

  title(): void {
    this.mode = 'title';
    this.begin(TITLE_SCENE);
  }

  start(level: Level): void {
    this.sound.setVoice(level.sleeper.voice);
    this.mode = 'play';
    this.begin(level);
  }

  pause(on: boolean): void {
    if (this.mode === 'title') return;
    this.mode = on ? 'paused' : 'play';
    this.keys.clear();
    this.input.hold = false;
    this.finger = null;
    this.input.dx = this.input.dy = 0;
    if (on) this.sound.suspend();
    else this.sound.resume();
  }

  /** Part of the screen the title scene should aim at, in CSS pixels. */
  setStage(r: { x: number; y: number; w: number; h: number }): void {
    this.stage = r;
  }
  setTop(px: number): void {
    if (Math.abs(px - this.topPx) < 1) return;
    this.topPx = px;
    this.resize();
  }

  // ---- setup ----

  private begin(level: Level): void {
    this.layoutFor();
    this.sim = new Sim(level, this.L);
    this.dots = [];
    this.pops = [];
    this.bubble = null;
    this.ended = false;
    this.freeze = this.shake = this.flash = this.lit = 0;
    this.everBit = this.everBuzzed = false;
    this.hint = 'move';
    this.hintT = this.hungryT = 0;
    this.pointer = null;
    this.finger = null;
    this.keys.clear();
    this.input = { kind: 'none', x: this.sim.x, y: this.sim.y, dx: 0, dy: 0, hold: false, touch: false };
    if (this.mode === 'title') {
      const e = this.sim.ear();
      Object.assign(this.sim, { moved: true, x: e.x + 90, y: e.y - 80 });
    }
    this.paintRoom();
    this.snapCamera();
  }

  private layoutFor(): void {
    this.L = makeLayout(this.cssW, this.cssH, this.mode === 'title' ? 0 : this.topPx);
    this.S = this.cssW / this.L.W;
  }

  private resize = (sharpnessOnly: unknown = false): void => {
    const w = Math.max(1, this.cv.clientWidth);
    const h = Math.max(1, this.cv.clientHeight);
    this.cssW = w;
    this.cssH = h;
    this.dpr = Math.min(this.maxDpr, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * this.dpr);
    this.cv.height = Math.round(h * this.dpr);
    if (sharpnessOnly === true) return this.paintRoom();
    this.layoutFor();
    if (this.sim) {
      this.sim.relayout(this.L);
      this.paintRoom();
      this.snapCamera();
    }
  };

  private paintRoom(): void {
    const k = this.S * this.dpr;
    this.room.width = Math.ceil(this.L.W * k);
    this.room.height = Math.ceil(this.L.H * k);
    const c = this.room.getContext('2d', { alpha: false }) as Ctx;
    c.setTransform(k, 0, 0, k, 0, 0);
    drawRoom(c, this.L, this.sim.level);
    this.paintLight();
  }

  // ---- input ----

  private listen(): void {
    const on = <T extends Event>(t: EventTarget, name: string, f: (e: T) => void, o?: AddEventListenerOptions): void => {
      t.addEventListener(name, f as EventListener, o);
      this.off.push(() => t.removeEventListener(name, f as EventListener, o));
    };
    on(window, 'resize', this.resize);
    const ro = new ResizeObserver(this.resize);
    ro.observe(this.cv);
    this.off.push(() => ro.disconnect());

    const aim = (e: PointerEvent): void => {
      const r = this.cv.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const touch = e.pointerType === 'touch';
      this.input.kind = 'pointer';
      this.input.touch = touch;
      this.input.x = px / this.S;
      this.input.y = py / this.S;
      this.finger = touch ? { x: px, y: py } : null;
      this.aimFinger();
    };
    on<PointerEvent>(this.cv, 'pointerdown', (e) => {
      if (this.mode !== 'play' || (this.pointer !== null && this.pointer !== e.pointerId)) return;
      e.preventDefault();
      this.pointer = e.pointerId;
      try {
        this.cv.setPointerCapture(e.pointerId);
      } catch {
        // the pointer is already gone
      }
      this.input.hold = true;
      aim(e);
    });
    on<PointerEvent>(this.cv, 'pointermove', (e) => {
      if (this.mode !== 'play' || (this.pointer !== null && this.pointer !== e.pointerId)) return;
      aim(e);
    });
    const up = (e: PointerEvent): void => {
      if (this.pointer !== e.pointerId) return;
      this.pointer = null;
      this.finger = null;
      this.input.hold = false;
    };
    on(this.cv, 'pointerup', up);
    on(this.cv, 'pointercancel', up);
    on<Event>(this.cv, 'contextmenu', (e) => e.preventDefault());

    on<KeyboardEvent>(window, 'keydown', (e) => {
      if (this.mode !== 'play' || this.sim.state !== 'play') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const hold = e.code === 'Space' || e.code === 'Enter';
      if (hold && e.target instanceof HTMLButtonElement) return;
      if (!(e.code in KEYS) && !hold && e.key !== 'Shift') return;
      e.preventDefault();
      this.keys.add(e.key === 'Shift' ? 'Shift' : e.code);
      this.readKeys();
    });
    on<KeyboardEvent>(window, 'keyup', (e) => {
      if (this.keys.delete(e.key === 'Shift' ? 'Shift' : e.code)) this.readKeys();
    });
    on(window, 'blur', () => {
      this.keys.clear();
      if (this.input.kind === 'keys') this.readKeys();
    });
  }

  /** A finger resting on a bite ring means that ring. Anywhere else the mosquito flies above the finger, where it can be seen. */
  private aimFinger(): void {
    const f = this.finger;
    if (!f || this.input.kind !== 'pointer') return;
    const ring = this.input.hold ? this.sim.ringAt(f.x / this.S, f.y / this.S) : null;
    // the lift shrinks near the bottom edge, so the floor stays in reach
    const lift = FINGER_LIFT * Math.min(1, Math.max(0, (this.cssH - f.y) / 140));
    this.input.x = ring ? ring.x : f.x / this.S;
    this.input.y = ring ? ring.y : (f.y - lift) / this.S;
  }

  private readKeys(): void {
    const soft = this.keys.has('Shift') ? 0.38 : 1;
    let dx = 0;
    let dy = 0;
    for (const k of this.keys) {
      const v = KEYS[k];
      if (v) {
        dx += v[0];
        dy += v[1];
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    this.input.kind = 'keys';
    this.input.touch = false;
    this.input.dx = (dx / len) * soft;
    this.input.dy = (dy / len) * soft;
    this.input.hold = this.keys.has('Space') || this.keys.has('Enter');
  }

  // ---- the loop ----

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.mode === 'paused') return;
    this.time += dt;
    this.watchSpeed(dt);
    if (this.freeze > 0) this.freeze -= dt;
    else {
      if (this.mode === 'title') this.driveTitle();
      // the skin moves under a finger that rests
      else this.aimFinger();
      const n = dt > 1 / 58 ? Math.ceil(dt * 60) : 1;
      for (let i = 0; i < n; i++) this.sim.step(dt / n, this.input);
      if (this.mode === 'title') this.keepTitleCalm();
      for (const e of this.sim.events) this.onEvent(e);
      this.sim.events.length = 0;
      this.effects(dt);
    }
    if (this.mode === 'play') {
      this.report(dt);
      this.finish();
    }
    this.camera(dt);
    this.draw();
  };

  /** A device that keeps missing frames gets a coarser picture instead of a slower game. */
  private watchSpeed(dt: number): void {
    this.slow = Math.max(0, this.slow + (dt > 0.024 ? 1 : -2));
    if (this.slow < 45 || this.dpr <= 0.7) return;
    this.slow = 0;
    this.maxDpr = Math.max(0.7, this.dpr - (this.dpr > 1 ? 0.5 : 0.3));
    this.resize(true);
  }

  private driveTitle(): void {
    const e = this.sim.ear();
    const t = this.calmMotion.matches ? 2 : this.time;
    this.input = {
      kind: 'pointer',
      x: e.x + 80 + Math.sin(t * 1.1) * 110,
      y: e.y - 70 + Math.sin(t * 2.3) * 62,
      dx: 0, dy: 0, hold: false, touch: false,
    };
  }
  private keepTitleCalm(): void {
    const s = this.sim;
    s.charge = 0;
    s.wake = 0;
    if (s.t > 200) s.t = 20;
    // now and then the buzzing gets through
    if (Math.floor(this.time / 6) % 2 === 1 && this.time % 6 < 1.6) s.wake = 55;
    s.phase = s.wake > 50 ? 'restless' : 'asleep';
  }

  private report(dt: number): void {
    const s = this.sim;
    this.hungryT -= dt;
    const near = Math.max(0, 1 - Math.hypot(s.x - s.ear().x, s.y - s.ear().y) / 420);
    const playing = s.state === 'play';
    this.sound.hum(playing && !s.spot && !s.hidden, Math.hypot(s.vx, s.vy) / 580, s.belly, near, s.x / this.L.W);
    this.sound.music(playing && s.moved, s.phase === 'awake' ? 1 : s.wake / 100);

    let h: Hint = 'none';
    if (!playing) h = 'none';
    else if (!s.moved) h = 'move';
    else if (this.hungryT > 0) h = 'hungry';
    else if (s.hidden) h = 'hidden';
    else if (s.dizzy > 0.3) h = 'smoke';
    else if (s.up) h = 'dawn';
    else if (s.phase === 'awake') h = 'awake';
    else if (s.peek !== 'rest') h = 'peek';
    else if (s.belly >= 1) h = 'stuffed';
    else if (s.enough()) h = 'enough';
    else if (s.phase === 'restless') h = 'restless';
    else if (s.spot) h = 'drinking';
    else if (!this.everBit) h = 'bite';
    else if (!this.everBuzzed) h = 'buzz';
    if (h !== this.hint) {
      this.hintT += dt;
      if (this.hintT > 0.25) {
        this.hint = h;
        this.hintT = 0;
      }
    } else this.hintT = 0;

    const mins = Math.floor(s.clock() * 180);
    this.cb.hud({
      wake: s.wake,
      phase: s.phase,
      belly: s.belly * 100,
      goal: s.level.goal,
      score: Math.round(s.meal) + s.style,
      mult: s.mult,
      cool: s.mult > 1 ? s.cool / COOL : 0,
      clock: `${3 + Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`,
      hint: this.hint,
    });
  }

  private finish(): void {
    const s = this.sim;
    if (s.state === 'play' || this.ended || s.endT < (s.state === 'won' ? 1.1 : 1.0)) return;
    this.ended = true;
    this.cb.end(s.result(), s.x > this.L.W / 2 ? 'left' : 'right');
  }

  private say(lines: Line[], loud: boolean, pick = Math.random()): void {
    this.bubble = { line: lines[Math.floor(pick * lines.length) % lines.length], t: 0, loud };
  }

  private pop(s: string, x: number, y: number, color = '#fff3d6'): void {
    this.pops.push({ s, x, y, t: 0, color });
    if (this.pops.length > 6) this.pops.shift();
  }

  private burst(n: number, x: number, y: number, colors: string[], shape: Dot['shape'] = 'star', power = 420): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = power * (0.4 + Math.random() * 0.8);
      this.dots.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 120,
        t: 0,
        life: 0.6 + Math.random() * 0.5,
        size: 9 + Math.random() * 11,
        color: colors[i % colors.length],
        shape,
        spin: Math.random() * 8 - 4,
      });
    }
  }

  private onEvent(e: SimEvent): void {
    const s = this.sim;
    const talk = s.level.talk;
    if (this.mode === 'title') {
      if (e.type === 'talk') this.say(talk.asleep, false, e.n);
      return;
    }
    if (e.type === 'dead') this.sound.dead(s.cause ?? 'slap');
    else this.sound.play(e.type, e.n);
    switch (e.type) {
      case 'buzz':
        this.everBuzzed = true;
        this.pop(`更甜 Sweeter ×${e.n}`, e.x, e.y - 60, '#ffd23f');
        this.burst(6, e.x, e.y, ['#ffd23f', '#fff3d6'], 'note', 260);
        break;
      case 'land':
        this.everBit = true;
        break;
      case 'enough':
        this.pop('够饱了 Full enough', s.x, s.y - 70, '#ffd23f');
        break;
      case 'full':
        this.pop('撑圆了 Stuffed', s.x, s.y - 70, '#ff9db0');
        break;
      case 'wake':
        this.say(talk.awake, true);
        this.dots = this.dots.filter((d) => d.shape !== 'z');
        this.shake = 1;
        this.flash = 1;
        this.freeze = 0.09;
        break;
      case 'restless':
        this.say(talk.restless, false);
        break;
      case 'talk': {
        if (s.state !== 'play') break;
        const lines = s.phase === 'awake' ? talk.awake : s.phase === 'restless' ? talk.restless : talk.asleep;
        this.say(lines, s.phase === 'awake', e.n);
        break;
      }
      case 'doze':
        this.pop('又睡了 Asleep again', e.x, e.y - 150);
        break;
      case 'slam':
      case 'selfslap':
        this.shake = Math.max(this.shake, e.type === 'slam' ? 0.9 : 0.6);
        this.burst(9, e.x, e.y, ['#ffd23f', '#fff3d6', '#ff8a3d']);
        this.freeze = 0.035;
        if (e.type === 'selfslap' && s.state === 'play') this.pop('自己打自己 Self-slap', e.x, e.y - 130, '#ffb27a');
        break;
      case 'dodge':
        this.pop(`躲过 Dodged +${e.n}`, s.x, s.y - 66);
        break;
      case 'hungry':
        this.hungryT = 2.4;
        break;
      case 'cough':
        this.pop('咳！Cough!', e.x, e.y - 90, '#bfe9ff');
        this.burst(8, e.x, e.y, ['#bfe9ff'], 'dot', 520);
        break;
      case 'seen':
        this.pop('他看见了 Spotted', s.x, s.y - 66, '#ffb27a');
        break;
      case 'alarm':
        this.pop('天亮了 Alarm clock', this.L.W / 2, this.L.H * 0.4, '#ffd23f');
        break;
      case 'win':
        this.burst(26, s.x, s.y, ['#ffd23f', '#ff7a93', '#8fe3c4', '#fff3d6'], 'star', 620);
        this.burst(6, s.x, s.y, ['#fff3d6'], 'note', 260);
        break;
      case 'dead':
        this.shake = 1;
        this.freeze = 0.12;
        this.burst(12, s.x, s.y, ['#ff7a93', '#fff3d6'], 'dot', 480);
        break;
      default:
        break;
    }
  }

  private effects(dt: number): void {
    const s = this.sim;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.lit += ((s.phase === 'awake' ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * 9));
    for (const d of this.dots) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.shape === 'star' || d.shape === 'dot') d.vy += 900 * dt;
      d.vx *= 1 - dt * 1.6;
    }
    this.dots = this.dots.filter((d) => d.t < d.life);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.5);
    if (this.bubble && (this.bubble.t += dt) > 3) this.bubble = null;
    if (s.state === 'won' && Math.floor((s.endT - dt) * 3) !== Math.floor(s.endT * 3) && s.endT < 5)
      this.burst(1, s.x + 30, s.y - 50, ['#ffd23f'], 'note', 150);
    // sleeping letters
    this.zT -= dt;
    if (this.zT < 0 && s.phase === 'asleep' && s.state === 'play') {
      this.zT = 1.3;
      const m = s.mouth();
      this.dots.push({ x: m.x + 50, y: m.y - 110, vx: 42, vy: -75, t: 0, life: 2.4, size: 34 + Math.random() * 16, color: '#cfd8ff', shape: 'z', spin: 0.3 });
    }
  }

  private target(): { x: number; y: number; z: number; ax: number; ay: number } {
    const { L, cssW, cssH, S, sim } = this;
    if (this.mode === 'title') {
      const r = this.stage;
      const h = sim.headAt();
      const z = Math.min(r.w / (590 * L.bed.s * S), r.h / (400 * L.bed.s * S));
      return { x: h.x + 95 * L.bed.s, y: h.y - 45 * L.bed.s, z, ax: r.x + r.w / 2, ay: r.y + r.h / 2 };
    }
    if (sim.state !== 'play' && sim.endT > 0.45 && !this.calmMotion.matches) {
      const eaten = sim.cause === 'cat' && sim.cat;
      const fx = eaten ? eaten.x : sim.x;
      const fy = eaten ? eaten.y - 60 : sim.y;
      const z = L.portrait ? 1.7 : 2;
      const ax = L.portrait ? cssW / 2 : sim.x > L.W / 2 ? cssW * 0.74 : cssW * 0.26;
      const ay = L.portrait ? (cssH * 0.42 + this.topPx) / 2 : (cssH + this.topPx) / 2;
      const min = ax / (z * S);
      const max = L.W - (cssW - ax) / (z * S);
      return { x: Math.max(min, Math.min(max, fx)), y: fy, z, ax, ay };
    }
    return { x: L.W / 2, y: L.H / 2, z: 1, ax: cssW / 2, ay: cssH / 2 };
  }
  private snapCamera(): void {
    this.cam = this.target();
  }
  private camera(dt: number): void {
    const t = this.target();
    const k = this.mode === 'title' ? 1 : 1 - Math.exp(-dt * 5);
    const c = this.cam;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.z += (t.z - c.z) * k;
    c.ax += (t.ax - c.ax) * k;
    c.ay += (t.ay - c.ay) * k;
  }

  // ---- drawing ----

  private draw(): void {
    const { c, L, sim, S, dpr, cam } = this;
    const still = this.calmMotion.matches;
    const t = this.time;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const k = cam.z * S * dpr;
    const sh = still ? 0 : this.shake * this.shake * 9;
    const ox = (cam.ax + Math.sin(t * 91) * sh) * dpr - cam.x * k;
    const oy = (cam.ay + Math.cos(t * 77) * sh) * dpr - cam.y * k;
    c.fillStyle = sim.level.room.wall;
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.fillStyle = sim.level.room.floor;
    c.fillRect(0, oy + L.H * k - 2, this.cv.width, this.cv.height);
    c.setTransform(k, 0, 0, k, ox, oy);
    if (Math.abs(cam.z - 1) < 0.001) {
      // unscaled, so the browser can copy it pixel for pixel
      c.setTransform(1, 0, 0, 1, Math.round(ox), Math.round(oy));
      c.drawImage(this.room, 0, 0);
      c.setTransform(k, 0, 0, k, ox, oy);
    } else c.drawImage(this.room, 0, 0, L.W, L.H);
    c.lineJoin = c.lineCap = 'round';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';

    this.lamp(c);
    c.save();
    c.translate(L.bed.x, L.bed.y);
    c.scale(L.bed.s, L.bed.s);
    drawSleeper(c, sim, t);
    c.restore();
    if (sim.twist('fan')) drawFan(c, L, sim, t, still);
    if (sim.twist('coil')) drawCoil(c, L, t);
    this.night(c);
    drawPhoneGlow(c, sim);
    drawCat(c, sim, t);
    drawSnore(c, sim);
    drawPuffs(c, sim);
    drawWindowCue(c, L, still ? 0 : t, this.mode === 'play' && sim.state === 'play' && sim.enough());
    if (this.mode === 'play' && sim.state === 'play') this.targets(c);
    drawWarnings(c, sim, t);
    drawNoise(c, sim, t);
    this.aim(c);
    this.hero(c);
    drawAttacks(c, sim, t);
    this.particles(c);
    if (sim.state === 'play') this.speech(c);
    if (this.flash > 0 && !still) {
      c.fillStyle = `rgba(255,240,190,${this.flash * 0.35})`;
      c.fillRect(0, 0, L.W, L.H);
    }
  }

  private lamp(c: Ctx): void {
    const { L } = this;
    const { x, y } = this.lampAt();
    if (this.lit > 0.02) {
      c.globalAlpha = this.lit;
      c.drawImage(this.lampArt, 0, 0, L.W, L.H);
      c.globalAlpha = 1;
    }
    c.save();
    c.translate(x, y);
    c.scale(L.bed.s * 0.85, L.bed.s * 0.85);
    line(c, [0, 6, 0, 46], 14);
    line(c, [0, 6, 0, 46], 5, '#ffd23f');
    c.beginPath();
    c.moveTo(-26, -40);
    c.lineTo(26, -40);
    c.lineTo(46, 14);
    c.lineTo(-46, 14);
    c.closePath();
    c.fillStyle = this.lit > 0.4 ? '#ffe89a' : '#8d7bb0';
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }

  /** Tint and glow are big soft gradients: painted once, small, and stretched. */
  private paintLight(): void {
    const { L } = this;
    const w = L.window;
    const k = Math.min(0.25, 260 / Math.max(L.W, L.H));
    for (const cv of [this.nightArt, this.lampArt]) {
      cv.width = Math.ceil(L.W * k);
      cv.height = Math.ceil(L.H * k);
    }
    const n = this.nightArt.getContext('2d') as Ctx;
    n.scale(k, k);
    const a = this.mode === 'title' ? 0.2 : 0.42;
    const g = n.createRadialGradient(w.x, w.y, 120, w.x, w.y, Math.max(L.W, L.H) * 0.95);
    g.addColorStop(0, `rgba(30,24,96,${a * 0.1})`);
    g.addColorStop(0.45, `rgba(22,16,72,${a * 0.75})`);
    g.addColorStop(1, `rgba(14,8,48,${a * 1.25})`);
    n.fillStyle = g;
    n.fillRect(0, 0, L.W, L.H);
    // moonlight falling into the room
    n.fillStyle = 'rgba(170,190,255,.1)';
    n.beginPath();
    n.moveTo(w.x - w.w / 2, w.y - w.h / 2);
    n.lineTo(w.x + w.w / 2, w.y + w.h / 2);
    n.lineTo(w.x - w.w * 0.6, L.H);
    n.lineTo(w.x - w.w * 2.6, L.H);
    n.closePath();
    n.fill();
    const l = this.lampArt.getContext('2d') as Ctx;
    l.scale(k, k);
    const { x, y } = this.lampAt();
    const q = l.createRadialGradient(x, y, 20, x, y, 900);
    q.addColorStop(0, 'rgba(255,226,130,.75)');
    q.addColorStop(1, 'rgba(255,200,90,0)');
    l.fillStyle = q;
    l.fillRect(0, 0, L.W, L.H);
  }

  /** A reading lamp clipped to the headboard. */
  private lampAt(): { x: number; y: number } {
    const b = this.L.bed;
    return { x: b.x - 408 * b.s, y: b.y - 272 * b.s };
  }

  private night(c: Ctx): void {
    c.globalAlpha = 1 - this.lit * 0.85;
    c.drawImage(this.nightArt, 0, 0, this.L.W, this.L.H);
    if (this.cam.z > 1.001) {
      // a closing shot can look below the edge of the room
      c.fillStyle = 'rgba(14,8,48,.5)';
      c.fillRect(-20, this.L.H, this.L.W + 40, this.L.H);
    }
    c.globalAlpha = 1;
  }

  /** Rings on bare skin and on the ear when you are close to them. */
  private targets(c: Ctx): void {
    const s = this.sim;
    if (!s.spot && s.belly < 1)
      for (const k of s.level.skin) {
        if (!s.canBite(k.at)) continue;
        const p = s.spotAt(k.at);
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        const near = d < SPOT_R;
        const a = this.everBit ? Math.max(0.25, 1 - d / 420) : 0.95;
        c.globalAlpha = a;
        c.setLineDash([14, 11]);
        c.lineDashOffset = -this.time * 30;
        oval(c, p.x, p.y, SPOT_R - 8, SPOT_R - 8);
        c.lineWidth = near ? 9 : 5;
        c.strokeStyle = '#ff9db0';
        c.stroke();
        c.setLineDash([]);
        if (!near) this.drop(c, p.x, p.y - SPOT_R - 12 + Math.sin(this.time * 4) * 6);
        c.globalAlpha = 1;
      }
    const e = s.ear();
    const d = Math.hypot(s.x - e.x, s.y - e.y);
    if (d < 330 && s.mult < MAX_MULT && !s.spot) {
      c.globalAlpha = Math.min(1, 1.5 - d / 330);
      oval(c, e.x, e.y, EAR_R * 0.62, EAR_R * 0.62);
      c.lineWidth = 5;
      c.setLineDash([4, 14]);
      c.strokeStyle = '#ffe89a';
      c.stroke();
      c.setLineDash([]);
      if (s.charge > 0) {
        c.beginPath();
        c.arc(e.x, e.y, EAR_R * 0.62, -Math.PI / 2, -Math.PI / 2 + s.charge * Math.PI * 2);
        c.lineWidth = 12;
        c.strokeStyle = '#ffd23f';
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  private drop(c: Ctx, x: number, y: number): void {
    c.beginPath();
    c.moveTo(x, y - 20);
    c.bezierCurveTo(x + 6, y - 8, x + 14, y, x + 12, y + 8);
    c.arc(x, y + 8, 12, 0, Math.PI);
    c.bezierCurveTo(x - 14, y, x - 6, y - 8, x, y - 20);
    c.closePath();
    c.fillStyle = '#ff4f70';
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.stroke();
  }

  /** The mouse pointer is hidden during play, so mark where the mosquito is trying to go. */
  private aim(c: Ctx): void {
    const { input: i, sim: s } = this;
    if (this.mode === 'title' || i.kind !== 'pointer' || s.state !== 'play' || s.spot) return;
    const d = Math.hypot(i.x - s.x, i.y - s.y);
    if (d < 70) return;
    c.globalAlpha = Math.min(0.85, (d - 70) / 120);
    oval(c, i.x, i.y, 11, 11);
    c.lineWidth = 9;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = '#fff6d6';
    c.stroke();
    c.globalAlpha = 1;
  }

  private hero(c: Ctx): void {
    const s = this.sim;
    const t = this.time;
    const size = Math.max(1, Math.min(1.7, 41 / (78 * this.S)));
    c.save();
    c.translate(s.x, s.y);
    if (s.state === 'dead') {
      const k = s.cause === 'cat' || s.cause === 'racket' || s.cause === 'smoke' || s.endT > 0.12 ? 1 : 0;
      c.scale(size * k, size * k);
      if (k) drawSquashed(c, s.cause ?? 'slap', s.endT, t);
      c.restore();
      return;
    }
    if (this.mode === 'title') c.scale(1.15, 1.15);
    else c.scale(size, size);
    if (s.hidden) {
      oval(c, 0, 0, 46, 40);
      c.strokeStyle = 'rgba(207,216,255,.55)';
      c.lineWidth = 4;
      c.setLineDash([6, 10]);
      c.stroke();
      c.setLineDash([]);
      drawHiddenEyes(c, t, s.face);
      c.restore();
      return;
    }
    const g = c.createRadialGradient(0, 0, 8, 0, 0, 88);
    g.addColorStop(0, 'rgba(255,246,214,.5)');
    g.addColorStop(1, 'rgba(255,246,214,0)');
    c.fillStyle = g;
    c.fillRect(-90, -90, 180, 180);
    drawMosquito(c, {
      belly: s.belly,
      face: s.spot ? 1 : s.face,
      vx: s.vx,
      vy: s.vy,
      drinking: !!s.spot,
      dizzy: s.dizzy,
      dance: s.state === 'won' ? 1 : 0,
      still: this.calmMotion.matches,
    }, t);
    if (s.dizzy > 0.02 && s.state === 'play') {
      c.beginPath();
      c.arc(0, -4, 66, -Math.PI / 2, -Math.PI / 2 + s.dizzy * Math.PI * 2);
      c.lineWidth = 9;
      c.strokeStyle = '#d6b8ff';
      c.stroke();
    }
    c.restore();
  }

  private particles(c: Ctx): void {
    for (const d of this.dots) {
      const k = d.t / d.life;
      c.globalAlpha = Math.min(1, (1 - k) * 2);
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.t * d.spin);
      if (d.shape === 'star') {
        star(c, 0, 0, d.size * 1.3, d.size * 0.6, 5);
        c.fillStyle = d.color;
        c.fill();
        c.lineWidth = 3.5;
        c.strokeStyle = INK;
        c.stroke();
      } else if (d.shape === 'dot') {
        oval(c, 0, 0, d.size * 0.7, d.size * 0.7);
        c.fillStyle = d.color;
        c.fill();
        c.lineWidth = 3.5;
        c.strokeStyle = INK;
        c.stroke();
      } else if (d.shape === 'z') {
        c.rotate(-0.2 + Math.sin(d.t * 2) * 0.2);
        const z = d.size * (0.6 + k * 0.7) * 0.5;
        line(c, [-z, -z, z, -z, -z, z, z, z], 16);
        line(c, [-z, -z, z, -z, -z, z, z, z], 8, d.color);
      } else {
        line(c, [8, 8, 8, -26, 24, -20], 9);
        line(c, [8, 8, 8, -26, 24, -20], 4, d.color);
        oval(c, 1, 10, 9, 7, -0.3);
        c.fillStyle = d.color;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = INK;
        c.stroke();
      }
      c.restore();
    }
    c.globalAlpha = 1;
    const px = 1 / this.S;
    for (const p of this.pops) {
      const k = p.t / 1.5;
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      const size = 17 * px;
      c.font = `700 ${size}px ${FONT}`;
      const half = c.measureText(p.s).width / 2 + 8 * px;
      const x = Math.max(half, Math.min(this.L.W - half, p.x));
      const y = Math.max(this.L.top + 26 * px, p.y - Math.min(1, k * 3) * 26 * px);
      text(c, p.s, x, y, size, p.color, 700, INK, 5 * px);
    }
    c.globalAlpha = 1;
  }

  private speech(c: Ctx): void {
    const b = this.bubble;
    if (!b) return;
    const { L, S, sim } = this;
    const px = 1 / (S * (this.mode === 'title' ? this.cam.z : 1));
    const h = sim.headAt();
    const big = (b.loud ? 20 : 17) * px;
    const small = 14 * px;
    c.font = `700 ${big}px ${FONT}`;
    const w1 = c.measureText(b.line.zh).width;
    c.font = `600 ${small}px ${FONT}`;
    const w = Math.max(w1, c.measureText(b.line.en).width) + 28 * px;
    const hh = big + small + 24 * px;
    const r = 118 * L.bed.s;
    const wob = b.loud ? Math.sin(this.time * 40) * 1.5 * px : 0;
    const left = this.mode === 'title' ? this.stageLeft() : 0;
    const half = w * (b.loud ? 0.72 : 0.5) + 8 * px;
    const x = Math.max(left + half, Math.min(L.W - half, h.x + 40 * L.bed.s)) + wob;
    const floor = this.mode === 'title' ? this.stageTop() : L.top;
    const y = Math.max(floor + hh / 2 + 6 * px, h.y - r - hh / 2 - 26 * px);
    const k = Math.min(1, b.t * 9) * Math.min(1, (3 - b.t) * 6);
    c.save();
    c.translate(x, y);
    c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
    c.globalAlpha = k;
    const fill = b.loud ? '#ffe45c' : '#fffaf0';
    c.beginPath();
    c.moveTo(-14 * px, hh / 2 - 3 * px);
    c.lineTo(-22 * px, hh / 2 + 17 * px);
    c.lineTo(8 * px, hh / 2 - 3 * px);
    c.closePath();
    c.fillStyle = fill;
    c.lineWidth = 3.5 * px;
    c.strokeStyle = INK;
    c.stroke();
    if (b.loud) {
      c.beginPath();
      const n = 22;
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2;
        const q = i % 2 ? 0.6 : 0.72;
        c.lineTo(Math.cos(a) * w * q, Math.sin(a) * hh * (q + 0.06));
      }
      c.closePath();
    } else box(c, -w / 2, -hh / 2, w, hh, 16 * px);
    c.stroke();
    c.fill();
    c.beginPath();
    c.moveTo(-13 * px, hh / 2 - 6 * px);
    c.lineTo(-21 * px, hh / 2 + 15 * px);
    c.lineTo(7 * px, hh / 2 - 6 * px);
    c.fill();
    text(c, b.line.zh, 0, -hh / 2 + 9 * px + big * 0.86, big, INK, 700);
    text(c, b.line.en, 0, hh / 2 - 12 * px, small, INK, 600);
    c.restore();
  }
  private stageLeft(): number {
    return this.cam.x + (this.stage.x - this.cam.ax) / (this.cam.z * this.S);
  }
  private stageTop(): number {
    return this.cam.y + (this.stage.y - this.cam.ay) / (this.cam.z * this.S);
  }
}
