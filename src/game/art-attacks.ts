import type { Attack, Sim } from './sim.ts';
import { SLAP_R } from './sim.ts';
import { blob, box, dark, handPath, INK, ink, line, oval, star } from './pen.ts';
import type { Ctx } from './pen.ts';

const WARN = '#ff8a3d';

/** Shadows first: they are the player's warning. */
export function drawWarnings(c: Ctx, sim: Sim, time: number): void {
  for (const a of sim.attacks) {
    if (a.kind === 'slap' && a.t < a.warn) {
      const k = a.t / a.warn;
      c.save();
      c.translate(a.x, a.y);
      c.save();
      const s = (a.r / 100) * (1.9 - 0.9 * k);
      c.scale(s, s);
      handPath(c);
      c.fillStyle = `rgba(8,4,24,${0.2 + 0.5 * k})`;
      c.fill();
      c.restore();
      ring(c, 0, 0, a.r, k, time);
      c.restore();
    } else if (a.kind === 'slipper' && a.t < a.warn) {
      const k = a.t / a.warn;
      c.save();
      c.setLineDash([26, 20]);
      c.lineDashOffset = -time * 160;
      line(c, [a.x0, a.y0, a.x0 + a.dx * 2400, a.y0 + a.dy * 2400], 60 * k + 12, 'rgba(8,4,24,.42)');
      line(c, [a.x0, a.y0, a.x0 + a.dx * 2400, a.y0 + a.dy * 2400], 6, WARN);
      c.restore();
    } else if (a.kind === 'racket') {
      oval(c, a.x + 16, a.y + 26, 84, 84);
      c.fillStyle = 'rgba(8,4,24,.42)';
      c.fill();
      if (a.t < a.warn) ring(c, a.x, a.y, 88, a.t / a.warn, time);
    }
  }
}

function ring(c: Ctx, x: number, y: number, r: number, k: number, time: number): void {
  c.save();
  c.setLineDash([18, 13]);
  c.lineDashOffset = time * 60;
  oval(c, x, y, r, r);
  c.lineWidth = 6;
  c.strokeStyle = WARN;
  c.stroke();
  c.restore();
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
  c.lineWidth = 11;
  c.strokeStyle = WARN;
  c.stroke();
}

export function drawAttacks(c: Ctx, sim: Sim, time: number): void {
  for (const a of sim.attacks) drawOne(c, a, sim, time);
}

function drawOne(c: Ctx, a: Attack, sim: Sim, time: number): void {
  const look = sim.level.sleeper;
  if (a.kind === 'slap') {
    const lead = 0.13;
    if (a.t < a.warn - lead) return;
    const after = a.t - a.warn;
    const k = after < 0 ? 1 + (-after / lead) * 1.3 : after < 0.09 ? 1 - Math.sin((after / 0.09) * Math.PI) * 0.09 : 1;
    c.save();
    c.translate(a.x, a.y);
    c.globalAlpha = after < 0 ? 1 + after / lead : Math.max(0, Math.min(1, (0.5 - after) / 0.16));
    if (after >= 0 && after < 0.3) {
      star(c, 0, 0, SLAP_R * (1.5 + after * 2), SLAP_R * 1.12, 13, 0.2);
      ink(c, '#fff3c4', 7);
    }
    const s = (a.r / 100) * k;
    c.scale(s, s);
    // sleeve reaches in from below
    box(c, -62, 118, 124, 420, 20);
    ink(c, look.top, 8);
    box(c, -72, 84, 144, 54, 22);
    ink(c, dark(look.top, 0.15), 8);
    handPath(c);
    ink(c, look.skin, 8);
    line(c, [-20, -44, -18, -24], 5, dark(look.skin, 0.3));
    line(c, [20, -44, 18, -24], 5, dark(look.skin, 0.3));
    line(c, [-34, 26, 0, 40, 40, 24], 5, dark(look.skin, 0.3));
    c.restore();
  } else if (a.kind === 'slipper') {
    c.save();
    c.translate(a.x, a.y);
    c.rotate(a.t < a.warn ? Math.sin(time * 30) * 0.25 : a.t * 15);
    const g = a.t < a.warn ? a.t / a.warn : 1;
    c.scale(g, g);
    blob(c, [-62, 0, -50, -28, 0, -25, 44, -32, 66, 0, 44, 32, 0, 25, -50, 28]);
    ink(c, '#fff3d6', 7);
    blob(c, [2, -30, 44, -38, 72, 0, 44, 38, 2, 30, 14, 0]);
    ink(c, '#4fb8e8', 7);
    star(c, 40, 0, 15, 7, 5, 0);
    c.fillStyle = '#ffd23f';
    c.fill();
    c.restore();
  } else {
    const live = a.t > a.warn;
    c.save();
    c.translate(a.x, a.y);
    c.rotate(0.35 + a.vx / 900);
    line(c, [0, 80, 0, 210], 32);
    line(c, [0, 80, 0, 210], 17, '#3f4a8f');
    line(c, [0, 120, 0, 200], 9, '#ffd23f');
    oval(c, 0, 0, 78, 88);
    ink(c, live ? 'rgba(160,240,255,.28)' : 'rgba(210,210,240,.18)', 22);
    c.lineWidth = 11;
    c.strokeStyle = '#ff5c7a';
    c.stroke();
    c.save();
    oval(c, 0, 0, 70, 80);
    c.clip();
    c.strokeStyle = live ? '#d8fbff' : '#a9a6cf';
    c.lineWidth = 3;
    c.beginPath();
    for (let i = -80; i <= 80; i += 20) {
      c.moveTo(i, -90);
      c.lineTo(i, 90);
      c.moveTo(-80, i);
      c.lineTo(80, i);
    }
    c.stroke();
    c.restore();
    if (live)
      for (let i = 0; i < 3; i++) {
        const s = Math.floor(time * 14) + i * 5;
        const r = (n: number) => (Math.sin(s * 91.7 + n * 37.3) * 0.5 + 0.5) * 2 - 1;
        line(c, [r(1) * 60, r(2) * 70, r(3) * 40, r(4) * 40, r(5) * 60, r(6) * 70], 5, '#fff7a8');
      }
    c.restore();
  }
}

export function drawSnore(c: Ctx, sim: Sim): void {
  if (sim.snore === 'off') return;
  const m = sim.mouth();
  const len = sim.snore === 'inhale' ? 1.8 : 1.6;
  const k = Math.min(1, sim.snoreT / len);
  c.save();
  c.translate(m.x, m.y);
  c.strokeStyle = 'rgba(214,240,255,.75)';
  c.lineWidth = 7;
  for (let i = 0; i < 9; i++) {
    const a = -2.5 + i * 0.36;
    const p = (k * 1.4 + i * 0.29) % 1;
    const d = sim.snore === 'exhale' ? 90 + p * 300 : 390 - p * 300;
    c.globalAlpha = Math.sin(p * Math.PI) * Math.sin(k * Math.PI);
    c.beginPath();
    c.arc(0, 0, d, a - 0.09, a + 0.09);
    c.stroke();
    if (sim.snore === 'exhale') {
      c.beginPath();
      c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      c.lineTo(Math.cos(a) * (d + 54), Math.sin(a) * (d + 54));
      c.stroke();
    }
  }
  c.restore();
}

export function drawPhoneGlow(c: Ctx, sim: Sim): void {
  if (!sim.twist('faker') || sim.phase === 'awake' || sim.peek === 'rest') return;
  const h = sim.headAt();
  const s = sim.layout.bed.s;
  const on = sim.peek === 'look' ? 1 : Math.sin(sim.peekT * 22) > 0 ? 0.55 : 0.2;
  const px = h.x + 142 * s;
  const py = h.y + 30 * s;
  const g = c.createRadialGradient(px, py, 20, px, py, 900);
  g.addColorStop(0, `rgba(120,255,225,${0.6 * on})`);
  g.addColorStop(0.4, `rgba(80,220,220,${0.26 * on})`);
  g.addColorStop(1, 'rgba(80,220,220,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, sim.layout.W, sim.layout.H);
  c.save();
  c.translate(px, py);
  c.rotate(0.35);
  c.scale(s, s);
  box(c, -26, -46, 52, 92, 11);
  ink(c, INK, 7);
  box(c, -19, -38, 38, 74, 5);
  ink(c, on > 0.4 ? '#8effe4' : '#2f7f78', 0);
  c.restore();
}

/** Sound rings around the mosquito when somebody hears everything. */
export function drawNoise(c: Ctx, sim: Sim, time: number): void {
  if (!sim.twist('keen-ears') || sim.phase === 'awake' || sim.loud < 0.06) return;
  for (let i = 0; i < 3; i++) {
    const p = (time * 1.5 + i / 3) % 1;
    oval(c, sim.x, sim.y, 40 + p * 190 * sim.loud, 40 + p * 190 * sim.loud);
    c.globalAlpha = (1 - p) * Math.min(1, sim.loud * 1.6);
    c.lineWidth = 7;
    c.strokeStyle = WARN;
    c.stroke();
  }
  c.globalAlpha = 1;
}
