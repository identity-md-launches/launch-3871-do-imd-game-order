// The rules of the game with no drawing, sound or browser in it, so tests can play it in Node.
import { headLocal, onHead, PROP_SIZE, spotLocal, toWorld } from './layout.ts';
import type { Layout, Pose } from './layout.ts';
import type { Cause, Input, Level, Result, SpotName, Twist } from './types.ts';

export const SPOT_R = 58;
/** pull the pointer this far from the bite to take off */
const LEAVE_R = SPOT_R + 34;
export const EAR_R = 105;
export const SLAP_R = 100;
export const MAX_MULT = 4;
const HIDE_AFTER = 0.3;
/** belly filled per second on a spot with flow 1 */
export const DRINK = 0.056;
/** seconds until annoyed blood cools down one step */
export const COOL = 12;
const MAX_STYLE = 600;

export type EventName =
  | 'buzz' | 'land' | 'takeoff' | 'sip' | 'full' | 'enough'
  | 'wake' | 'doze' | 'restless' | 'hidden' | 'alarm' | 'warn' | 'slam' | 'selfslap'
  | 'throw' | 'zap-on' | 'dodge' | 'cough' | 'inhale' | 'exhale' | 'peek-cue' | 'peek' | 'seen'
  | 'foot-in' | 'foot-out' | 'crouch' | 'leap' | 'cat-miss' | 'talk' | 'hungry' | 'win' | 'dead';

export interface SimEvent {
  type: EventName;
  x: number;
  y: number;
  n: number;
}

export interface Slap {
  kind: 'slap';
  x: number;
  y: number;
  t: number;
  warn: number;
  r: number;
  self: boolean;
  done: boolean;
}
export interface Slipper {
  kind: 'slipper';
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  x: number;
  y: number;
  t: number;
  warn: number;
  dodged: boolean;
  done: boolean;
}
export interface Racket {
  kind: 'racket';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  warn: number;
  life: number;
  done: boolean;
}
export type Attack = Slap | Slipper | Racket;

export interface Puff {
  x: number;
  y: number;
  r: number;
  age: number;
}

export interface Cat {
  x: number;
  y: number;
  dir: number;
  state: 'prowl' | 'crouch' | 'leap' | 'land';
  t: number;
  next: number;
  tx: number;
  ty: number;
  x0: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const SLIPPER_SPEED = 980;

export class Sim {
  level: Level;
  layout: Layout;
  rng: () => number;
  events: SimEvent[] = [];

  // the mosquito
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  face = -1;
  belly = 0;
  mult = 1;
  charge = 0;
  cool = 0;
  hidden = false;
  still = 0;
  spot: SpotName | null = null;
  landT = 0;
  dizzy = 0;
  loud = 0;
  windX = 0;
  windY = 0;

  // the sleeper
  wake: number;
  phase: 'asleep' | 'restless' | 'awake' = 'asleep';
  up = false;
  everWoke = false;
  pose: Pose = { lift: 0, foot: 1, breathe: 0 };
  nextAttack = 1.4;
  attacks: Attack[] = [];
  slapped = 0;

  // twists
  snore: 'inhale' | 'exhale' | 'off' = 'off';
  snoreT = 0;
  peek: 'rest' | 'cue' | 'look' = 'rest';
  peekT = 0;
  seen = 0;
  footT = 0;
  footOut = true;
  cat: Cat | null = null;
  fanAngle = -Math.PI * 0.75;
  puffs: Puff[] = [];
  puffT = 0;

  t = 0;
  meal = 0;
  style = 0;
  state: 'play' | 'won' | 'dead' = 'play';
  endT = 0;
  cause: Cause | null = null;
  moved = false;
  private sipT = 0;
  private talkT = 4;
  private hungryT = 0;
  private wob = 0;

  constructor(level: Level, layout: Layout, rng: () => number = Math.random) {
    this.level = level;
    this.layout = layout;
    this.rng = rng;
    this.x = layout.spawn.x;
    this.y = layout.spawn.y;
    this.wake = level.wake.start;
    if (this.twist('cat')) {
      const x = layout.W * 0.3;
      this.cat = { x, y: layout.catY, dir: 1, state: 'prowl', t: 0, next: 3.5, tx: x, ty: layout.catY, x0: x };
    }
  }

  twist<T extends Twist['type']>(type: T): Extract<Twist, { type: T }> | undefined {
    return this.level.twists.find((t) => t.type === type) as Extract<Twist, { type: T }> | undefined;
  }

  /** Keep playing when the window changes shape. */
  relayout(next: Layout): void {
    const a = this.layout;
    const kx = next.W / a.W;
    const ky = next.H / a.H;
    this.x *= kx;
    this.y *= ky;
    this.attacks = [];
    for (const p of this.puffs) {
      p.x *= kx;
      p.y *= ky;
    }
    if (this.cat) {
      this.cat.x *= kx;
      this.cat.y = next.catY;
      this.cat.state = 'prowl';
      this.cat.t = 0;
    }
    this.layout = next;
  }

  emit(type: EventName, x = this.x, y = this.y, n = 0): void {
    this.events.push({ type, x, y, n });
  }

  spotAt(at: SpotName): { x: number; y: number } {
    return toWorld(this.layout, spotLocal(at, this.level.sleeper.build, this.pose));
  }
  ear(): { x: number; y: number } {
    return toWorld(this.layout, onHead(headLocal(this.level.sleeper.build, this.pose), 1.02, -0.12));
  }
  mouth(): { x: number; y: number } {
    return toWorld(this.layout, onHead(headLocal(this.level.sleeper.build, this.pose), 0, 0.5));
  }
  headAt(): { x: number; y: number } {
    return toWorld(this.layout, headLocal(this.level.sleeper.build, this.pose));
  }
  canBite(at: SpotName): boolean {
    return at !== 'foot' || this.pose.foot > 0.7;
  }
  /** The bite ring under a point. The ring you are drinking from reaches as far as the take-off distance. */
  ringAt(x: number, y: number): { x: number; y: number } | null {
    if (this.belly >= 1 && !this.spot) return null;
    let best: { x: number; y: number } | null = null;
    let near = SPOT_R;
    for (const s of this.level.skin) {
      if (!this.canBite(s.at)) continue;
      const p = this.spotAt(s.at);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < near) {
        near = d;
        best = p;
      }
    }
    if (best || !this.spot || !this.canBite(this.spot)) return best;
    const p = this.spotAt(this.spot);
    return Math.hypot(x - p.x, y - p.y) <= LEAVE_R ? p : null;
  }
  maxSpeed(): number {
    return 580 - 330 * this.belly;
  }
  enough(): boolean {
    return this.belly * 100 >= this.level.goal;
  }
  clock(): number {
    return clamp(this.t / this.level.dawn, 0, 1);
  }

  addWake(n: number): void {
    if (this.state !== 'play') return;
    const was = this.wake;
    this.wake = clamp(this.wake + n, 0, 100);
    if (this.phase !== 'awake' && this.wake >= 100) {
      this.phase = 'awake';
      this.everWoke = true;
      this.nextAttack = 1.1;
      this.emit('wake');
    } else if (this.phase === 'asleep' && was < 50 && this.wake >= 50) {
      this.phase = 'restless';
      this.emit('restless');
    }
  }

  step(dt: number, input: Input): void {
    if (this.state !== 'play') {
      this.endT += dt;
      this.slapped = Math.max(0, this.slapped - dt);
      this.stepAttacks(dt);
      if (this.cat) this.stepCat(dt, this.cat);
      if (this.state === 'won') {
        // settle on the window for the victory wiggle
        const w = this.layout.window;
        const k = 1 - Math.exp(-dt * 6);
        this.x += (w.x - this.x) * k;
        this.y += (w.y + 40 - this.y) * k;
      }
      return;
    }
    if (input.kind !== 'none') this.moved = true;
    if (this.moved) this.t += dt;
    if (this.mult > 1) {
      this.cool -= dt;
      if (this.cool <= 0) {
        this.mult--;
        this.cool = COOL;
      }
    }
    this.stepTwists(dt);
    this.stepFlight(dt, input);
    this.stepDrink(dt, input);
    this.stepSleeper(dt);
    this.stepAttacks(dt);
    if (this.state === 'play') this.stepWindow(dt);
  }

  private stepFlight(dt: number, input: Input): void {
    const L = this.layout;
    const max = this.maxSpeed();
    const grip = 9.5 - 5.2 * this.belly;
    let wx = 0;
    let wy = 0;
    if (input.kind === 'keys') {
      // a shorter arrow means a softer flight
      const len = Math.max(1, Math.hypot(input.dx, input.dy));
      wx = (input.dx / len) * max;
      wy = (input.dy / len) * max;
    } else if (input.kind === 'pointer') {
      const dx = input.x - this.x;
      const dy = input.y - this.y;
      const d = Math.hypot(dx, dy);
      const sp = Math.min(max, d * 7);
      if (d > 3) {
        wx = (dx / d) * sp;
        wy = (dy / d) * sp;
      }
    }

    // landing and taking off
    if (this.spot) {
      const p = this.spotAt(this.spot);
      const away = input.kind === 'pointer' ? Math.hypot(input.x - p.x, input.y - p.y) > LEAVE_R : input.dx !== 0 || input.dy !== 0;
      if (!input.hold || away || !this.canBite(this.spot)) {
        if (!this.canBite(this.spot)) this.vy = -320;
        this.spot = null;
        this.emit('takeoff');
      } else {
        const k = 1 - Math.exp(-dt * 16);
        this.x += (p.x - this.x) * k;
        this.y += (p.y - this.y) * k;
        this.vx = this.vy = 0;
        this.landT += dt;
        this.still += dt;
        this.hidden = false;
        this.loud = 0;
        return;
      }
    } else if (input.hold) {
      const speed = Math.hypot(this.vx, this.vy);
      for (const s of this.level.skin) {
        const p = this.spotAt(s.at);
        const slow = input.touch ? speed < 190 : speed < 420;
        if (slow && this.canBite(s.at) && Math.hypot(this.x - p.x, this.y - p.y) < SPOT_R) {
          this.spot = s.at;
          this.landT = 0;
          this.sipT = 0;
          this.emit('land', p.x, p.y);
          break;
        }
      }
    }

    const k = 1 - Math.exp(-dt * grip);
    this.vx += (wx - this.vx) * k;
    this.vy += (wy - this.vy) * k;
    // a full belly sags and sways
    this.wob += dt;
    const clumsy = this.belly * this.belly + this.dizzy * 0.8;
    const swayX = Math.sin(this.wob * 5.3) * 70 * clumsy;
    const swayY = Math.sin(this.wob * 3.7) * 45 * clumsy + 34 * this.belly * this.belly;
    this.x = clamp(this.x + (this.vx + swayX + this.windX) * dt, 28, L.W - 28);
    this.y = clamp(this.y + (this.vy + swayY + this.windY) * dt, L.top + 24, L.H - 30);
    if (Math.abs(this.vx) > 40) this.face = Math.sign(this.vx);

    const speed = Math.hypot(this.vx, this.vy);
    this.loud = clamp(speed / 440, 0, 1) ** 1.6;

    // hiding: stay still on something dark
    this.still = speed < 75 ? this.still + dt : 0;
    let dark = false;
    for (const p of this.level.room.props) {
      const c = L.slots[p.slot];
      const s = PROP_SIZE[p.kind];
      if (Math.abs(this.x - c.x) < s.w && Math.abs(this.y - c.y) < s.h) dark = true;
    }
    const was = this.hidden;
    this.hidden = dark && this.still > HIDE_AFTER;
    if (this.hidden && !was) this.emit('hidden');

    // buzzing by the ear makes the blood sweeter, for a while (step() cools it)
    const e = this.ear();
    if (Math.hypot(this.x - e.x, this.y - e.y) < EAR_R && !this.spot && this.mult < MAX_MULT) {
      this.charge += dt / 1.0;
      if (this.charge >= 1) {
        this.charge = 0;
        this.mult++;
        this.cool = COOL;
        this.addWake(this.level.wake.buzz);
        this.emit('buzz', e.x, e.y, this.mult);
        if (this.phase !== 'awake') this.slap(e.x + 14, e.y, 0.95, true);
      }
    } else this.charge = Math.max(0, this.charge - dt * 1.5);
  }

  private stepDrink(dt: number, _input: Input): void {
    if (!this.spot) return;
    const s = this.level.skin.find((k) => k.at === this.spot);
    if (!s || this.landT < 0.18) return;
    if (this.belly < 1) {
      const before = this.belly;
      this.belly = Math.min(1, this.belly + DRINK * s.flow * dt);
      this.meal += (this.belly - before) * 1000 * this.mult;
      const g = this.level.goal / 100;
      if (before < g && this.belly >= g) this.emit('enough');
      if (this.belly >= 1) this.emit('full');
      this.sipT -= dt;
      if (this.sipT <= 0) {
        this.sipT = 0.3;
        this.emit('sip');
      }
    }
    this.addWake(this.level.wake.bite * s.alarm * dt * (this.peek === 'look' ? 2.5 : 1));
    // the itch: a sleeper who is half awake slaps the spot
    if (this.phase === 'restless' && this.landT > 0.7 && !this.attacks.some((a) => a.kind === 'slap' && !a.done)) {
      if (this.rng() < (0.22 + ((this.wake - 50) / 50) * 0.6) * dt) {
        const p = this.spotAt(this.spot);
        this.slap(p.x, p.y, Math.max(0.8, this.level.attacks.warn), true);
      }
    }
  }

  private stepSleeper(dt: number): void {
    const W = this.level.wake;
    const h = this.headAt();
    const d = Math.hypot(this.x - h.x, this.y - h.y);
    this.slapped = Math.max(0, this.slapped - dt);
    if (this.phase === 'awake') {
      if (!this.up) this.wake -= (55 / W.awakeFor) * (this.hidden ? 1.7 : 0.5) * dt;
      if (this.wake < 45) {
        this.phase = 'asleep';
        this.wake = 40;
        this.emit('doze');
      }
      this.nextAttack -= dt;
      if (this.nextAttack <= 0) {
        const A = this.level.attacks;
        this.nextAttack = A.every * (1 - 0.3 * this.clock()) * (0.85 + this.rng() * 0.35);
        this.attack();
      }
    } else {
      if (this.hidden) this.wake -= W.calm * 1.6 * dt;
      else if (!this.spot && d > 330) this.wake -= W.calm * 0.55 * dt;
      this.wake = Math.max(0, this.wake);
      if (this.phase === 'restless' && this.wake < 42) this.phase = 'asleep';
    }
    if (!this.up && this.t >= this.level.dawn) {
      this.up = true;
      this.emit('alarm');
      this.addWake(100);
      this.wake = 100;
    }
    const target = this.phase === 'awake' ? 1 : 0;
    this.pose.lift += (target - this.pose.lift) * (1 - Math.exp(-dt * (target ? 9 : 3)));
    this.pose.breathe = Math.sin(this.t * (this.phase === 'awake' ? 7 : 1.7));
    this.talkT -= dt;
    if (this.talkT <= 0) {
      this.talkT = this.phase === 'awake' ? 3.2 + this.rng() * 2 : 5.5 + this.rng() * 4;
      this.emit('talk', h.x, h.y, this.rng());
    }
  }

  private slap(x: number, y: number, warn: number, self: boolean): void {
    this.attacks.push({ kind: 'slap', x, y, t: 0, warn, r: self ? SLAP_R * 0.86 : SLAP_R, self, done: false });
    this.emit('warn', x, y);
  }

  private attack(): void {
    const A = this.level.attacks;
    const L = this.layout;
    let ax = this.x + this.vx * 0.12;
    let ay = this.y + this.vy * 0.12;
    if (this.hidden) {
      // cannot see you: swats somewhere else
      const a = this.rng() * Math.PI * 2;
      ax = this.x + Math.cos(a) * (260 + this.rng() * 240);
      ay = this.y + Math.sin(a) * (260 + this.rng() * 240);
      if (Math.hypot(clamp(ax, 90, L.W - 90) - this.x, clamp(ay, L.top + 90, L.H - 90) - this.y) < 190) ax = L.W - this.x;
    }
    ax = clamp(ax, 70, L.W - 70);
    ay = clamp(ay, L.top + 60, L.H - 70);
    const racketOut = this.attacks.some((a) => a.kind === 'racket' && !a.done);
    const rw = racketOut || this.hidden ? 0 : A.racket;
    let roll = this.rng() * (A.slap + A.slipper + rw || 1);
    if ((roll -= A.slap) < 0 || (A.slipper === 0 && rw === 0)) this.slap(ax, ay, A.warn, false);
    else if ((roll -= A.slipper) < 0) {
      const h = this.headAt();
      const x0 = h.x + 90 * L.bed.s;
      const y0 = h.y + 30;
      const d = Math.hypot(ax - x0, ay - y0) || 1;
      this.attacks.push({ kind: 'slipper', x0, y0, dx: (ax - x0) / d, dy: (ay - y0) / d, x: x0, y: y0, t: 0, warn: A.warn * 0.85, dodged: false, done: false });
      this.emit('warn', x0, y0);
    } else {
      const h = this.headAt();
      this.attacks.push({ kind: 'racket', x: h.x, y: h.y - 40, vx: 0, vy: 0, t: 0, warn: A.warn, life: 3.4, done: false });
      this.emit('zap-on', h.x, h.y);
    }
  }

  private stepAttacks(dt: number): void {
    const L = this.layout;
    for (const a of this.attacks) {
      const before = a.t;
      a.t += dt;
      if (a.kind === 'slap') {
        if (before < a.warn && a.t >= a.warn) {
          const d = Math.hypot(this.x - a.x, this.y - a.y);
          this.emit(a.self ? 'selfslap' : 'slam', a.x, a.y);
          if (a.self) this.slapped = 1.6;
          if (d < a.r + 6) this.die('slap');
          else if (this.state === 'play' && d < a.r + 150 && !this.hidden) this.dodge(a.self ? 50 : 25, a.x, a.y);
        }
        if (a.t > a.warn + 0.5) a.done = true;
      } else if (a.kind === 'slipper') {
        if (a.t >= a.warn) {
          if (before < a.warn) this.emit('throw', a.x0, a.y0);
          const s = (a.t - a.warn) * SLIPPER_SPEED;
          a.x = a.x0 + a.dx * s;
          a.y = a.y0 + a.dy * s;
          const d = Math.hypot(this.x - a.x, this.y - a.y);
          if (d < 52) this.die('slipper');
          else if (d < 135 && !a.dodged && this.state === 'play') {
            a.dodged = true;
            this.dodge(25, a.x, a.y);
          }
          if (a.x < -120 || a.x > L.W + 120 || a.y < -120 || a.y > L.H + 120) a.done = true;
        }
      } else {
        const live = a.t > a.warn;
        const leaving = a.t > a.warn + a.life;
        const sp = live ? this.level.attacks.racketSpeed : 90;
        let tx = this.x;
        let ty = this.y;
        if (this.hidden || this.state !== 'play') {
          tx = L.W * (0.5 + 0.3 * Math.sin(a.t * 1.7));
          ty = L.H * (0.45 + 0.15 * Math.cos(a.t * 2.3));
        }
        if (leaving) {
          tx = a.x;
          ty = L.H + 500;
        }
        const d = Math.hypot(tx - a.x, ty - a.y) || 1;
        const k = 1 - Math.exp(-dt * (leaving ? 5 : 2.4));
        const v = leaving ? 900 : sp;
        a.vx += ((tx - a.x) / d * v - a.vx) * k;
        a.vy += ((ty - a.y) / d * v - a.vy) * k;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (live && !leaving && Math.hypot(this.x - a.x, this.y - a.y) < 84) this.die('racket');
        if (before < a.warn + a.life && leaving && this.state === 'play') this.dodge(50, this.x, this.y);
        if (leaving && a.y > L.H + 260) a.done = true;
      }
    }
    if (this.attacks.some((a) => a.done)) this.attacks = this.attacks.filter((a) => !a.done);
  }

  private dodge(points: number, x: number, y: number): void {
    const n = Math.min(points, MAX_STYLE - this.style);
    if (n <= 0) return;
    this.style += n;
    this.emit('dodge', x, y, n);
  }

  private stepTwists(dt: number): void {
    const L = this.layout;
    this.windX = 0;
    this.windY = 0;
    this.seen = Math.max(0, this.seen - dt * 2);

    const sn = this.twist('snore');
    if (sn) {
      if (this.phase === 'awake') this.snore = 'off';
      else {
        if (this.snore === 'off') {
          this.snore = 'inhale';
          this.snoreT = 0;
        }
        this.snoreT += dt;
        const len = this.snore === 'inhale' ? sn.inhale : sn.exhale;
        if (this.snoreT > len) {
          this.snoreT = 0;
          this.snore = this.snore === 'inhale' ? 'exhale' : 'inhale';
          this.emit(this.snore, this.mouth().x, this.mouth().y);
        }
        const m = this.mouth();
        const dx = this.x - m.x;
        const dy = this.y - m.y;
        const d = Math.hypot(dx, dy) || 1;
        const far = clamp(1 - d / 620, 0, 1);
        const beat = Math.sin(clamp(this.snoreT / len, 0, 1) * Math.PI);
        if (!this.spot) {
          const f = sn.power * far * beat * (this.snore === 'inhale' ? -0.85 : 1.25);
          this.windX += (dx / d) * f;
          this.windY += (dy / d) * f;
          if (this.snore === 'inhale' && beat > 0.3 && d < 46) {
            // straight up the nose: coughed back out
            this.vx = 900;
            this.vy = -620;
            this.snore = 'exhale';
            this.snoreT = 0;
            this.addWake(18);
            this.emit('cough', m.x, m.y);
          }
        }
      }
    }

    const fh = this.twist('foot-hide');
    if (fh) {
      this.footT += dt;
      if (this.footT > (this.footOut ? fh.out : fh.in)) {
        this.footT = 0;
        this.footOut = !this.footOut;
        const p = this.spotAt('foot');
        this.emit(this.footOut ? 'foot-out' : 'foot-in', p.x, p.y);
      }
      this.pose.foot += ((this.footOut ? 1 : 0) - this.pose.foot) * (1 - Math.exp(-dt * 11));
    }

    const fk = this.twist('faker');
    if (fk && this.phase !== 'awake' && this.moved) {
      this.peekT += dt;
      const h = this.headAt();
      if (this.peek === 'rest' && this.peekT > fk.every) {
        this.peek = 'cue';
        this.peekT = 0;
        this.emit('peek-cue', h.x, h.y);
      } else if (this.peek === 'cue' && this.peekT > 0.85) {
        this.peek = 'look';
        this.peekT = 0;
        this.emit('peek', h.x, h.y);
      } else if (this.peek === 'look') {
        if (!this.hidden && !this.spot && this.loud > 0.05) {
          if (this.seen <= 0.1) this.emit('seen');
          this.seen = 1;
          this.addWake((12 + 55 * this.loud) * dt);
        }
        if (this.peekT > fk.look) {
          this.peek = 'rest';
          this.peekT = 0;
        }
      }
    } else if (fk) this.peek = 'rest';

    const ke = this.twist('keen-ears');
    if (ke && this.phase !== 'awake') {
      const e = this.ear();
      const d = Math.hypot(this.x - e.x, this.y - e.y);
      this.addWake(ke.gain * this.loud * (1 + this.belly * 0.4) * clamp(1.15 - d / ke.range, 0, 1) * dt);
    }

    const fan = this.twist('fan');
    if (fan) {
      this.fanAngle = -Math.PI * 0.75 + Math.sin((this.t * Math.PI * 2) / fan.period) * 0.72;
      if (!this.spot) {
        const w = this.fanWind(this.x, this.y, fan.power);
        this.windX += w.x;
        this.windY += w.y;
      }
    }

    const coil = this.twist('coil');
    if (coil) {
      this.puffT += dt * coil.puffs;
      if (this.puffT > 1) {
        this.puffT -= 1;
        this.puffs.push({ x: L.coil.x + (this.rng() - 0.5) * 20, y: L.coil.y - 40, r: 26, age: 0 });
      }
      let inSmoke = false;
      for (const p of this.puffs) {
        p.age += dt;
        p.r = 26 + p.age * 8.5;
        const w = fan ? this.fanWind(p.x, p.y, fan.power * 0.55) : { x: 0, y: 0 };
        p.x += (Math.sin(p.age * 1.3 + p.r) * 22 + w.x) * dt;
        p.y += (-92 + w.y * 0.6) * dt;
        if (p.age < 8 && Math.hypot(p.x - this.x, p.y - this.y) < p.r * 0.85) inSmoke = true;
      }
      this.puffs = this.puffs.filter((p) => p.age < 9);
      this.dizzy = clamp(this.dizzy + (inSmoke ? dt / coil.dizzy : -dt * 0.3), 0, 1);
      if (this.dizzy >= 1) this.die('smoke');
    }

    if (this.cat) this.stepCat(dt, this.cat);
  }

  fanWind(x: number, y: number, power: number): { x: number; y: number } {
    const f = this.layout.fan;
    const dx = x - f.x;
    const dy = y - (f.y - 40);
    const d = Math.hypot(dx, dy) || 1;
    let off = Math.atan2(dy, dx) - this.fanAngle;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    const k = clamp(1 - Math.abs(off) / 0.42, 0, 1) * clamp(1.25 - d / 1150, 0, 1);
    return { x: Math.cos(this.fanAngle) * power * k, y: Math.sin(this.fanAngle) * power * k };
  }

  private stepCat(dt: number, c: Cat): void {
    const T = this.twist('cat');
    if (!T) return;
    const base = this.layout.catY;
    c.t += dt;
    if (c.state === 'prowl' && this.state === 'dead') return;
    if (c.state === 'prowl') {
      c.y = base;
      c.next -= dt;
      const goal = this.hidden ? this.layout.W * (0.5 + 0.35 * Math.sin(this.t * 0.5)) : this.x;
      const dx = goal - c.x;
      if (Math.abs(dx) > 30) {
        c.dir = Math.sign(dx);
        c.x += c.dir * Math.min(T.speed, Math.abs(dx) * 2) * dt;
      }
      if (c.next <= 0 && !this.hidden && this.moved && base - this.y < T.reach && Math.abs(this.x - c.x) < 420) {
        c.state = 'crouch';
        c.t = 0;
        c.tx = this.x;
        c.ty = this.y;
        this.emit('crouch', c.x, c.y);
      }
    } else if (c.state === 'crouch') {
      if (c.t < 0.45) {
        c.tx = this.x;
        c.ty = Math.max(this.y, base - T.reach);
      }
      c.dir = Math.sign(c.tx - c.x) || 1;
      if (c.t > 0.95) {
        c.state = 'leap';
        c.t = 0;
        c.x0 = c.x;
        this.emit('leap', c.x, c.y);
      }
    } else if (c.state === 'leap') {
      const up = 0.42;
      const k = c.t / up;
      if (k <= 1) {
        const e = 1 - (1 - k) * (1 - k);
        c.x = c.x0 + (c.tx - c.x0) * k;
        c.y = base + (c.ty + 40 - base) * e;
      } else {
        const f = (c.t - up) / 0.45;
        c.x += c.dir * 60 * dt;
        c.y = c.ty + 40 + (base - c.ty - 40) * f * f;
        if (f >= 1) {
          c.state = 'land';
          c.t = 0;
          c.y = base;
          this.addWake(6);
          this.emit('cat-miss', c.x, c.y);
        }
      }
      if (Math.hypot(this.x - c.x, this.y - (c.y - 40)) < 78 && k < 1.5) this.die('cat');
    } else if (c.t > 0.9) {
      c.state = 'prowl';
      c.t = 0;
      c.next = T.every * (0.8 + this.rng() * 0.4);
    }
    c.x = clamp(c.x, 80, this.layout.W - 80);
  }

  inWindow(): boolean {
    const w = this.layout.window;
    return Math.abs(this.x - w.x) < w.w * 0.44 && Math.abs(this.y - w.y) < w.h * 0.44;
  }

  private stepWindow(dt: number): void {
    this.hungryT -= dt;
    if (!this.inWindow()) return;
    if (this.enough()) {
      this.state = 'won';
      this.endT = 0;
      this.emit('win');
    } else if (this.belly > 0.02 && this.hungryT <= 0) {
      this.hungryT = 4;
      this.emit('hungry');
    }
  }

  die(cause: Cause): void {
    if (this.state !== 'play') return;
    this.state = 'dead';
    this.cause = cause;
    this.spot = null;
    this.endT = 0;
    this.emit('dead');
  }

  result(): Result {
    const won = this.state === 'won';
    const meal = Math.round(this.meal);
    const time = Math.max(0, Math.round((this.level.dawn - this.t) * 5));
    const quiet = this.everWoke ? 0 : 300;
    return {
      won,
      cause: this.cause,
      belly: Math.round(this.belly * 100),
      mult: this.mult,
      meal,
      style: this.style,
      time,
      quiet,
      score: won ? meal + this.style + time + quiet : 0,
    };
  }
}
