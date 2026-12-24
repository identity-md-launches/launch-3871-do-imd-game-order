import type { Cause } from './types.ts';
import { blob, INK, ink, light, line, mixHex, oval, star } from './pen.ts';
import type { Ctx } from './pen.ts';

const BODY = '#8fe3c4';
const RED = '#ff4f70';

export interface MosquitoLook {
  belly: number;
  face: number;
  vx: number;
  vy: number;
  drinking: boolean;
  dizzy: number;
  dance: number;
  still: boolean;
}

/** The hero, about 110 units long, origin at the chest, facing right when face is 1. */
export function drawMosquito(c: Ctx, m: MosquitoLook, time: number): void {
  c.save();
  const lean = m.drinking ? 0.5 : Math.max(-0.35, Math.min(0.35, (m.vx * m.face) / 1500)) + m.vy / 2600;
  c.scale(m.face, 1);
  c.rotate(lean + (m.dance ? Math.sin(time * 13) * 0.28 : 0));
  if (m.dance) c.translate(0, -Math.abs(Math.sin(time * 13)) * 12);

  // back legs
  const sw = m.drinking ? 0 : Math.sin(time * 9) * 5;
  for (const [x, dx] of [[-14, -20], [0, -4], [12, 14]]) line(c, [x, 12, x + dx - 6, 28, x + dx + sw, 50], 5);

  // tail that fills up
  const b = m.belly;
  const pulse = m.drinking ? Math.sin(time * 14) * 2 : 0;
  const rx = 25 + b * 21 + pulse;
  const ry = 11 + b * 32 + pulse;
  const cx = -30 - b * 13;
  const cy = 10 + b * 16;
  const jig = m.dance ? Math.sin(time * 26) * 3 : 0;
  c.save();
  c.translate(cx, cy + jig);
  c.rotate(-0.42 + b * 0.25);
  oval(c, 0, 0, rx, ry);
  ink(c, mixHex(BODY, RED, Math.min(1, b * 2.2)), 5.5);
  c.save();
  oval(c, 0, 0, rx - 2, ry - 2);
  c.clip();
  c.globalAlpha = 0.75 - b * 0.45;
  for (const k of [-0.62, -0.12, 0.38]) {
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(rx * k, 0, 4 + b * 2, ry * 1.1, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  oval(c, rx * 0.1, -ry * 0.5, rx * 0.34, ry * 0.18, 0.1);
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fill();
  c.restore();

  // wings
  const flap = m.still ? 0.35 : m.drinking ? 0.15 + Math.sin(time * 18) * 0.08 : Math.sin(time * 74);
  for (const s of [0.75, 1]) {
    c.save();
    c.translate(-6, -10);
    c.rotate(-1.15 - flap * 0.55 * s);
    c.scale(1, s);
    blob(c, [0, 0, 26, -13, 60, -10, 66, 4, 36, 12]);
    ink(c, 'rgba(226,240,255,.72)', 4);
    line(c, [8, 0, 52, -2], 2, 'rgba(28,18,54,.5)');
    c.restore();
  }

  // chest and head
  oval(c, 0, 0, 20, 17);
  ink(c, BODY, 5.5);
  c.save();
  c.translate(25, -10);
  // straw
  c.save();
  c.rotate(m.drinking ? 0.75 : 0.32);
  line(c, [10, 3, 44, 5], 8);
  line(c, [10, 3, 43, 5], 3.5, m.drinking ? RED : light(BODY, 0.5));
  c.restore();
  oval(c, 0, 0, 20, 19);
  ink(c, BODY, 5.5);
  // feelers
  line(c, [4, -17, 14, -31, 23, -31 + Math.sin(time * 8) * 2], 4);
  line(c, [-5, -18, 0, -34, 8, -38 + Math.cos(time * 8) * 2], 4);
  // eyes
  const blink = !m.drinking && (time * 0.4) % 1 > 0.96;
  for (const [x, y, r] of [[-2, -5, 11], [12, -4, 9]]) {
    oval(c, x, y, r, blink ? 1.5 : r);
    ink(c, '#fff', 4);
    if (blink) continue;
    if (m.dizzy > 0.35) {
      c.beginPath();
      for (let a = 0; a < 9; a += 0.6) c.lineTo(x + Math.cos(a + time * 6) * a * 0.8, y + Math.sin(a + time * 6) * a * 0.8);
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    } else if (m.dance || m.drinking) {
      c.beginPath();
      c.arc(x, y + 2, r * 0.55, Math.PI * 1.1, Math.PI * 1.9);
      c.lineWidth = 3;
      c.strokeStyle = INK;
      c.stroke();
    } else {
      oval(c, x + 3.4, y + 1, r * 0.42, r * 0.48);
      c.fillStyle = INK;
      c.fill();
    }
  }
  if (m.dance) {
    c.beginPath();
    c.arc(5, 8, 7, 0.2, 2.6);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
  }
  c.restore();
  c.restore();
}

/** Only the eyes show while hiding. */
export function drawHiddenEyes(c: Ctx, time: number, face: number): void {
  const blink = (time * 0.45) % 1 > 0.93;
  for (const x of [8, 26]) {
    oval(c, x * face, -14, 9, blink ? 1.2 : 9);
    c.fillStyle = '#fff6d6';
    c.fill();
    if (blink) continue;
    const a = Math.sin(time * 1.4) * 3;
    oval(c, x * face + a, -13, 4, 5);
    c.fillStyle = INK;
    c.fill();
  }
}

/** What is left after a hit. Silly, never gory. */
export function drawSquashed(c: Ctx, cause: Cause, t: number, time: number): void {
  const pop = Math.min(1, t * 8);
  c.save();
  if (cause === 'racket') {
    c.translate(0, Math.min(160, Math.max(0, t - 0.7) ** 2 * 260));
    c.rotate(Math.sin(time * 40) * (t < 0.7 ? 0.3 : 0.02) + Math.max(0, t - 0.7) * 0.5);
    if (t < 0.7 && Math.floor(time * 18) % 2) {
      star(c, 0, 0, 84, 40, 9, time * 9);
      ink(c, '#bff4ff', 6);
    }
    oval(c, -24, 8, 28, 15, -0.3);
    ink(c, '#3b3350', 6);
    oval(c, 0, 0, 20, 17);
    ink(c, '#3b3350', 6);
    oval(c, 24, -10, 20, 19);
    ink(c, '#3b3350', 6);
    for (let i = 0; i < 7; i++) {
      const a = -2.6 + i * 0.36;
      line(c, [24 + Math.cos(a) * 18, -10 + Math.sin(a) * 18, 24 + Math.cos(a) * (32 + (i % 2) * 9), -10 + Math.sin(a) * (32 + (i % 2) * 9)], 4);
    }
    crosses(c, 24, -12, '#fff');
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.7 + i / 3) % 1;
      c.globalAlpha = (1 - k) * 0.7;
      oval(c, Math.sin(k * 7 + i) * 12, -30 - k * 70, 9 + k * 12, 9 + k * 12);
      c.fillStyle = '#cfc4e6';
      c.fill();
    }
    c.globalAlpha = 1;
  } else if (cause === 'cat') {
    // the cat has it: only feathers of a wing and a small apology
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t;
      c.save();
      c.translate(Math.cos(a) * (26 + t * 26), Math.sin(a) * 22 + t * 20);
      c.rotate(a);
      c.globalAlpha = Math.max(0, 1 - t * 0.35);
      blob(c, [0, 0, 16, -8, 36, -5, 34, 5]);
      ink(c, 'rgba(226,240,255,.85)', 4);
      c.restore();
    }
  } else if (cause === 'smoke') {
    const sink = Math.min(1, t * 1.2);
    c.translate(0, sink * sink * 120);
    c.rotate(Math.PI * sink);
    drawMosquito(c, { belly: 0.4, face: 1, vx: 0, vy: 0, drinking: false, dizzy: 1, dance: 0, still: true }, time);
  } else {
    // flattened, like a sticker
    const k = 0.7 + pop * 0.5 + Math.sin(Math.min(1, t * 3) * Math.PI) * 0.18;
    c.scale(k, k);
    blob(c, [-86, -8, -58, -46, -30, -40, -6, -70, 18, -44, 56, -58, 60, -22, 92, 0, 58, 20, 66, 54, 24, 44, 2, 72, -20, 44, -62, 56, -54, 18]);
    ink(c, '#ff7a93', 7);
    for (const [x, y, r] of [[-104, -40, 9], [98, -44, 11], [84, 60, 7], [-88, 66, 8]]) {
      oval(c, x, y, r, r);
      ink(c, '#ff7a93', 5);
    }
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.rotate(-0.35);
      blob(c, [10, -6, 34, -26, 66, -22, 62, -4, 30, 6]);
      ink(c, '#e2f0ff', 4);
      c.restore();
      line(c, [s * 10, 12, s * 34, 22, s * 38, 42], 5);
      line(c, [s * 10, 6, s * 40, 8, s * 54, 24], 5);
    }
    oval(c, 0, 18, 19, 24);
    ink(c, BODY, 5.5);
    line(c, [-16, 14, 16, 14], 5);
    line(c, [-16, 25, 16, 25], 5);
    oval(c, 0, -16, 26, 20);
    ink(c, BODY, 5.5);
    crosses(c, 0, -18, INK);
    // tongue out
    blob(c, [-4, -4, 6, -4, 9, 10, 2, 14, -4, 8]);
    ink(c, '#ff4f70', 3.5);
    line(c, [-8, -34, -20, -48], 4);
    line(c, [8, -34, 14, -50, 24, -46], 4);
  }
  c.restore();
}

function crosses(c: Ctx, x: number, y: number, color: string): void {
  for (const s of [-1, 1]) {
    const ex = x + s * 10;
    line(c, [ex - 5, y - 5, ex + 5, y + 5], 4, color);
    line(c, [ex + 5, y - 5, ex - 5, y + 5], 4, color);
  }
}
