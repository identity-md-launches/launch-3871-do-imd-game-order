import { headLocal, spotLocal } from './layout.ts';
import type { Sim } from './sim.ts';
import type { Look } from './types.ts';
import { blob, box, dark, handPath, INK, ink, light, line, oval, poly } from './pen.ts';
import type { Ctx } from './pen.ts';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Bed and sleeper, drawn in bed-local units (the caller has moved the origin to the bed). */
export function drawSleeper(c: Ctx, sim: Sim, time: number): void {
  const look = sim.level.sleeper;
  const pose = sim.pose;
  const lift = pose.lift;
  const br = pose.breathe;
  const covered = look.pose === 'covered';
  const twitch = sim.phase === 'restless' ? Math.sin(time * 21) * 3 * (sim.wake / 100) : sim.phase === 'awake' ? Math.sin(time * 37) * 2.5 : 0;

  // headboard, frame, mattress
  box(c, -452, -230, 58, 400, 22);
  ink(c, '#8a5a3c', 8);
  box(c, -442, -214, 14, 330, 7);
  c.fillStyle = '#a87148';
  c.fill();
  box(c, 398, -20, 44, 190, 16);
  ink(c, '#8a5a3c', 8);
  box(c, -424, 88, 850, 62, 14);
  ink(c, '#7a4c33', 8);
  box(c, -410, 28, 822, 82, 26);
  ink(c, '#e8e2f4', 8);
  // pillow
  blob(c, [-398, -30, -330, -66, -200, -58, -146, -14, -160, 46, -270, 58, -390, 46]);
  ink(c, '#fbf6ff', 8);
  line(c, [-376, 22, -340, 34], 5, '#cfc4e6');
  line(c, [-180, 24, -208, 38], 5, '#cfc4e6');

  // neck and shoulders when sitting up
  const h = headLocal(look.build, pose);
  if (lift > 0.02) {
    const sy = mix(20, -86, lift);
    blob(c, [-330 + twitch, 70, -322 + twitch, sy + 10, h.x, sy - 14, -128 + twitch, sy + 10, -112 + twitch, 70]);
    ink(c, look.top, 8);
    poly(c, [h.x - 26, sy - 20, h.x, sy + 22, h.x + 28, sy - 20]);
    ink(c, look.skin, 6);
  }

  c.save();
  c.translate(h.x + twitch, h.y);
  c.rotate(h.tilt + (sim.phase === 'awake' ? Math.sin(time * 9) * 0.05 : 0));
  c.scale(h.r, h.r);
  drawHead(c, sim, time);
  c.restore();

  // the foot that sticks out at the end
  const foot = spotLocal('foot', look.build, pose);
  if (pose.foot > 0.05) drawFoot(c, look, foot.x, foot.y, time, sim);

  // blanket
  const top = look.build === 'big' ? -142 : look.build === 'small' ? -74 : -100;
  blob(c, [
    -168, 74, -178, -4, -130, -40 + br * 4,
    0, -48 + br * 6, 60, top * 0.7 + br * 7, 130, top + br * 9, 210, top * 0.72 + br * 6,
    290, -46, 372, -40 - pose.foot * 8, 420, 6, 424, 100, 380, 128, 200, 120, 0, 130, -120, 122,
  ]);
  ink(c, look.blanket, 8);
  // folds and patches
  c.save();
  c.clip();
  c.globalAlpha = 0.55;
  const soft = light(look.blanket, 0.18);
  for (let x = -120; x < 430; x += 92) {
    c.save();
    c.translate(x, 74 + ((x / 92) % 2) * 10);
    c.rotate(0.78);
    box(c, -17, -17, 34, 34, 6);
    c.fillStyle = soft;
    c.fill();
    c.restore();
  }
  c.globalAlpha = 1;
  line(c, [-176, 6, -128, -26 + br * 4, 0, -32 + br * 6], 16, light(look.blanket, 0.35));
  c.restore();
  line(c, [230, -20, 262, 40], 6, dark(look.blanket, 0.35));
  line(c, [40, -6, 26, 40], 6, dark(look.blanket, 0.35));

  if (!covered) {
    // pyjama top riding up over a belly
    if (sim.level.skin.some((s) => s.at === 'belly')) {
      const b = spotLocal('belly', look.build, pose);
      const big = look.build === 'big' ? 1.3 : 0.95;
      c.save();
      c.translate(b.x, b.y + 30);
      c.scale(big, big);
      blob(c, [-86, 40, -70, -18, 0, -46 - br * 3, 70, -18, 86, 40, 0, 56]);
      ink(c, look.skin, 7);
      oval(c, 6, 4, 7, 9);
      ink(c, dark(look.skin, 0.25), 0);
      blob(c, [-104, 44, -92, -20, -48, -44, -34, -30, -58, 6, -62, 46]);
      ink(c, look.top, 7);
      c.restore();
    }
    drawArm(c, look, spotLocal('arm', look.build, pose).y, sim, time);
  } else {
    // the whole head is under the blanket until something goes wrong
    const k = 1 - Math.min(1, lift * 1.15);
    if (k > 0.03) {
      const y = 30 - 150 * k + br * 4;
      blob(c, [-392, 62, -372, mix(50, y * 0.35, k), -300, y, -222, y - 4, -150, mix(40, y * 0.4, k), -130, 62, -260, 84]);
      ink(c, look.blanket, 8);
      line(c, [-330, 40, -300, mix(50, y + 60, k)], 6, dark(look.blanket, 0.35));
      line(c, [-196, 36, -214, mix(50, y + 64, k)], 6, dark(look.blanket, 0.35));
      if (k > 0.8) {
        // the ear-shaped lump that gives it away
        oval(c, -262 + h.r * 0.93, -118 + br * 4, 22, 28, 0.5);
        ink(c, look.blanket, 7);
        const e = sim.phase === 'restless';
        if (e) {
          // two suspicious eyes in a gap
          oval(c, -262, -34, 62, 30);
          ink(c, '#0f0820', 6);
          for (const s of [-1, 1]) {
            oval(c, -262 + s * 24, -34, 13, 12);
            c.fillStyle = '#fff';
            c.fill();
            oval(c, -262 + s * 24 + Math.sin(time * 3) * 5, -33, 5, 6);
            c.fillStyle = INK;
            c.fill();
          }
        }
      }
    }
  }
}

function drawArm(c: Ctx, look: Look, y: number, sim: Sim, time: number): void {
  const itch = sim.spot === 'arm' ? Math.sin(time * 26) * 4 : 0;
  // sleeve
  c.lineCap = 'round';
  c.lineWidth = 78;
  c.strokeStyle = INK;
  c.beginPath();
  c.moveTo(-134, 0);
  c.quadraticCurveTo(-100, y + 26, -62, y + 26);
  c.stroke();
  // forearm
  c.beginPath();
  c.moveTo(-60, y + 26);
  c.quadraticCurveTo(0, y + 24, 60, y + 34 + itch);
  c.lineWidth = 64;
  c.stroke();
  c.lineWidth = 49;
  c.strokeStyle = look.skin;
  c.stroke();
  c.beginPath();
  c.moveTo(-134, 0);
  c.quadraticCurveTo(-100, y + 26, -62, y + 26);
  c.lineWidth = 63;
  c.strokeStyle = look.top;
  c.stroke();
  line(c, [-34, y + 2, -36, y + 50], 7);
  // hand
  c.save();
  c.translate(82, y + 40 + itch);
  c.rotate(0.25);
  for (const [fx, fy] of [[34, -18], [40, -2], [38, 14], [28, 26]]) {
    line(c, [10, fy * 0.6, fx, fy], 25);
  }
  oval(c, 0, 2, 31, 28);
  ink(c, look.skin, 7);
  for (const [fx, fy] of [[34, -18], [40, -2], [38, 14], [28, 26]]) line(c, [6, fy * 0.6, fx, fy], 12, look.skin);
  c.restore();
}

function drawFoot(c: Ctx, look: Look, x: number, y: number, time: number, sim: Sim): void {
  const wig = sim.spot === 'foot' ? Math.sin(time * 28) * 5 : Math.sin(time * 2.3) * 2;
  c.save();
  c.translate(x, y);
  line(c, [0, 40, 4, 130], 62);
  line(c, [0, 40, 4, 130], 47, look.skin);
  blob(c, [-34, 46, -38, 0, -44, -34, 0, -46, 44, -30, 36, 6, 32, 48, 0, 62]);
  ink(c, look.skin, 7);
  const toes = [[-40, -46, 17], [-15, -60, 14], [7, -62, 13], [26, -56, 12], [43, -44, 11]];
  toes.forEach(([tx, ty, r], i) => {
    oval(c, tx, ty + Math.sin(time * 3 + i) * 1.5 + wig * (i % 2 ? 0.6 : -0.6), r, r * 1.15);
    ink(c, look.skin, 6);
  });
  c.globalAlpha = 0.5;
  oval(c, 0, 38, 18, 13);
  c.fillStyle = '#ff8f86';
  c.fill();
  oval(c, 0, -20, 28, 11);
  c.fill();
  c.restore();
}

/** Drawn with the head radius as 1 unit. */
function drawHead(c: Ctx, sim: Sim, time: number): void {
  const look = sim.level.sleeper;
  const skin = look.skin;
  const deep = dark(skin, 0.28);
  const hair = look.hairColor;
  const has = (x: string) => look.extras.includes(x);
  const awake = sim.phase === 'awake';
  const lift = sim.pose.lift;
  const hit = sim.slapped > 0;
  const smug = sim.state === 'dead' && !hit && sim.endT > 0.3 && look.pose === 'open';
  const peeking = sim.peek === 'look' && !awake;
  const W = 0.075;
  const keen = !!sim.twist('keen-ears');

  // hair behind
  if (look.hair === 'long') {
    blob(c, [-1.05, -0.2, -0.7, -1.05, 0, -1.2, 0.7, -1.05, 1.08, -0.2, 1.12, 0.75, 0.75, 1.0, -0.75, 1.0, -1.12, 0.75]);
    ink(c, hair, W);
  }
  if (look.hair === 'bun') {
    oval(c, 0, -1.22, 0.36, 0.32);
    ink(c, hair, W);
  }

  // ears
  for (const s of [-1, 1]) {
    const twitch = keen ? 1.25 + 0.12 * Math.sin(time * 6) + sim.loud * 0.45 : 1;
    c.save();
    c.translate(s * 0.98, -0.06);
    c.scale(twitch, twitch);
    oval(c, 0, 0, 0.2, 0.27, s * 0.2);
    ink(c, skin, W / twitch);
    oval(c, s * 0.02, 0.02, 0.09, 0.14, s * 0.2);
    ink(c, deep, 0);
    c.restore();
  }

  // skull with heavy jaw
  blob(c, [-0.86, -0.5, 0, -1.0, 0.86, -0.5, 0.98, 0.18, 0.66, 0.82, 0, 0.98, -0.66, 0.82, -0.98, 0.18]);
  ink(c, skin, W);
  // cheeks
  c.globalAlpha = 0.55;
  c.fillStyle = '#ff8f86';
  oval(c, -0.6, 0.34, 0.2, 0.13);
  c.fill();
  oval(c, 0.6, 0.34, 0.2, 0.13);
  c.fill();
  c.globalAlpha = 1;
  if (has('freckles')) {
    c.fillStyle = deep;
    for (const [x, y] of [[-0.66, 0.2], [-0.52, 0.26], [-0.6, 0.12], [0.66, 0.2], [0.52, 0.26], [0.6, 0.12]]) {
      oval(c, x, y, 0.03, 0.03);
      c.fill();
    }
  }
  if (has('stubble')) {
    c.fillStyle = dark(skin, 0.5);
    for (let i = 0; i < 22; i++) {
      const a = 0.25 + (i / 21) * 2.65;
      const r = 0.74 + (i % 3) * 0.07;
      oval(c, Math.cos(a) * r * 0.92, 0.08 + Math.sin(a) * r, 0.018, 0.018);
      c.fill();
    }
  }
  if (has('beard')) {
    blob(c, [-0.8, 0.28, -0.4, 0.5, 0, 0.42, 0.4, 0.5, 0.8, 0.28, 0.72, 0.92, 0.3, 1.24, 0, 1.36, -0.3, 1.24, -0.72, 0.92]);
    ink(c, hair, W);
  }

  // eyes
  const head = sim.headAt();
  const lookA = Math.atan2(sim.y - head.y, sim.x - head.x);
  const seen = !sim.hidden;
  const ex = 0.36;
  const ey = -0.08;
  if (has('bags'))
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(s * ex, ey + 0.12, 0.24, 0.25, Math.PI - 0.25);
      c.closePath();
      ink(c, '#a77aa0', 0.03, '#7c5480');
    }
  for (const s of [-1, 1]) {
    const x = s * ex;
    if (smug) {
      c.beginPath();
      c.arc(x, ey + 0.06, 0.2, Math.PI + 0.2, -0.2);
      c.lineWidth = W * 1.2;
      c.strokeStyle = INK;
      c.stroke();
    } else if (hit) {
      line(c, [x - 0.14, ey - 0.13, x + 0.14, ey + 0.13], W);
      line(c, [x + 0.14, ey - 0.13, x - 0.14, ey + 0.13], W);
    } else if (awake) {
      const pop = 0.3 + 0.1 * lift + (s > 0 ? 0.05 : 0) + Math.sin(time * 20) * 0.01;
      oval(c, x, ey - 0.06, pop, pop * 1.12);
      ink(c, '#fff', W);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.6 + s;
        line(c, [x + Math.cos(a) * pop * 0.95, ey - 0.06 + Math.sin(a) * pop, x + Math.cos(a + 0.25) * pop * 0.6, ey - 0.06 + Math.sin(a + 0.25) * pop * 0.65], 0.02, '#ff5c7a');
      }
      const a = seen ? lookA : time * 5 * s;
      oval(c, x + Math.cos(a) * pop * 0.5, ey - 0.06 + Math.sin(a) * pop * 0.5, 0.075, 0.085);
      c.fillStyle = INK;
      c.fill();
    } else if (peeking && s > 0) {
      oval(c, x, ey, 0.23, 0.2);
      ink(c, '#fff', W);
      const a = lookA - sim.pose.lift;
      oval(c, x + Math.cos(a) * 0.1, ey + Math.sin(a) * 0.08, 0.08, 0.09);
      c.fillStyle = INK;
      c.fill();
    } else if (sim.phase === 'restless' || sim.spot) {
      // squeezed shut
      const w = 0.17 + Math.sin(time * 15) * 0.015;
      line(c, [x - s * w, ey - 0.12, x + s * -0.02 + s * w * 0.6, ey, x - s * w, ey + 0.12], W);
    } else {
      c.beginPath();
      c.arc(x, ey - 0.06, 0.19, 0.25, Math.PI - 0.25);
      c.lineWidth = W;
      c.strokeStyle = INK;
      c.stroke();
      for (const l of [-0.1, 0, 0.1]) line(c, [x + l, ey + 0.11, x + l * 1.5, ey + 0.19], 0.035);
    }
  }
  // brows
  for (const s of [-1, 1]) {
    const x = s * ex;
    const a = hit || smug ? -0.12 : awake ? 0.17 : sim.phase === 'restless' || sim.spot ? 0.1 : -0.04;
    const y = ey - (awake ? 0.5 : 0.3);
    line(c, [x - s * 0.22, y + a, x + s * 0.24, y - a * 0.7], look.hair === 'silver' ? 0.13 : 0.1, look.hair === 'silver' ? '#e9ecf5' : dark(hair, 0.2));
  }
  if (has('glasses')) {
    for (const s of [-1, 1]) {
      oval(c, s * (ex + 0.02), awake ? ey - 0.05 : ey + 0.06, 0.32, 0.3);
      ink(c, 'rgba(190,230,255,.2)', 0.06);
    }
    line(c, [-0.06, ey, 0.06, ey], 0.06);
  }

  // mouth
  const my = 0.52;
  const inh = sim.snore === 'inhale';
  if (smug) {
    blob(c, [-0.42, my - 0.1, 0, my - 0.02, 0.42, my - 0.1, 0.24, my + 0.24, 0, my + 0.3, -0.24, my + 0.24]);
    ink(c, '#fff', W);
    line(c, [-0.34, my + 0.08, 0.34, my + 0.08], 0.035);
  } else if (hit) {
    oval(c, 0.04, my, 0.24, 0.17);
    ink(c, '#7a1f3d', W);
    blob(c, [-0.04, my + 0.02, 0.12, my, 0.2, my + 0.3, 0.08, my + 0.36, -0.02, my + 0.24]);
    ink(c, '#ff7a93', 0.05);
  } else if (awake) {
    const o = 0.24 + Math.abs(Math.sin(time * 11)) * 0.12;
    blob(c, [-0.44, my - 0.16, 0, my - 0.1, 0.44, my - 0.16, 0.36, my + o, 0, my + o + 0.06, -0.36, my + o]);
    ink(c, '#7a1f3d', W);
    c.save();
    c.clip();
    oval(c, 0, my + o + 0.02, 0.22, 0.15);
    c.fillStyle = '#ff7a93';
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-0.4, my - 0.2, 0.8, 0.16);
    c.restore();
    blob(c, [-0.44, my - 0.16, 0, my - 0.1, 0.44, my - 0.16, 0.36, my + o, 0, my + o + 0.06, -0.36, my + o]);
    ink(c, null, W);
  } else if (sim.phase === 'restless' || sim.spot) {
    // a wobbly grimace
    c.beginPath();
    for (let i = 0; i <= 8; i++) c.lineTo(-0.26 + i * 0.065, my + (i % 2 ? 0.05 : -0.04) + Math.sin(time * 12 + i) * 0.015);
    c.lineWidth = W;
    c.strokeStyle = INK;
    c.stroke();
  } else if (sim.snore !== 'off') {
    const r = inh ? 0.12 + 0.13 * Math.sin(Math.min(1, sim.snoreT) * 1.57) : 0.1 + Math.sin(time * 40) * 0.025;
    oval(c, 0, my + 0.03, inh ? r : 0.17, r * 1.1);
    ink(c, '#7a1f3d', W);
    if (!inh)
      for (const a of [-0.5, 0, 0.5]) {
        const d = 0.45 + ((time * 1.6) % 0.5);
        line(c, [Math.sin(a) * d, my + 0.1 + Math.cos(a) * d * 0.5, Math.sin(a) * (d + 0.2), my + 0.1 + Math.cos(a) * (d + 0.2) * 0.5], 0.04, 'rgba(255,255,255,.65)');
      }
  } else if (sim.twist('faker')) {
    // the smirk of someone who is very much not asleep
    c.beginPath();
    c.moveTo(-0.2, my + 0.02);
    c.quadraticCurveTo(0.08, my + 0.14, 0.3, my - 0.08);
    c.lineWidth = W;
    c.strokeStyle = INK;
    c.stroke();
    line(c, [0.3, my - 0.14, 0.36, my - 0.03], 0.05);
  } else {
    oval(c, 0, my + 0.02, 0.13, 0.08 + 0.03 * sim.pose.breathe);
    ink(c, '#7a1f3d', W);
    line(c, [0.12, my + 0.08, 0.16, my + 0.24], 0.05, '#bfe9ff');
  }

  // nose, big on purpose
  oval(c, 0, 0.17, 0.2, 0.17);
  ink(c, light(skin, 0.05), W);
  c.fillStyle = '#ff8f86';
  c.globalAlpha = 0.5;
  oval(c, 0.02, 0.19, 0.12, 0.09);
  c.fill();
  c.globalAlpha = 1;
  if (has('moustache')) {
    const f = sim.snore === 'exhale' ? Math.sin(time * 30) * 0.04 : 0;
    blob(c, [0, 0.29, -0.3, 0.3, -0.58, 0.5 + f, -0.3, 0.46 + f, 0, 0.4, 0.3, 0.46 + f, 0.58, 0.5 + f, 0.3, 0.3]);
    ink(c, hair, 0.05);
  }
  if (has('snot-bubble') && !awake && !hit && !smug) {
    const r = sim.snore === 'exhale' ? 0.12 + 0.2 * Math.min(1, sim.snoreT) : 0.3 - 0.2 * Math.min(1, sim.snoreT);
    oval(c, 0.16 + r * 0.7, 0.24 + r * 0.5, r, r);
    ink(c, 'rgba(190,235,255,.55)', 0.045);
    oval(c, 0.13 + r * 0.6, 0.16 + r * 0.4, r * 0.2, r * 0.13, -0.6);
    c.fillStyle = '#fff';
    c.fill();
  }

  // hair in front
  switch (look.hair) {
    case 'bald':
      for (const x of [-0.3, 0, 0.3]) {
        c.beginPath();
        c.moveTo(x - 0.16, -0.9);
        c.quadraticCurveTo(x + 0.02, -1.3 + Math.sin(time * 2 + x) * 0.04, x + 0.28, -1.06);
        c.lineWidth = 0.055;
        c.strokeStyle = hair;
        c.stroke();
      }
      for (const s of [-1, 1]) {
        blob(c, [s * 0.84, -0.52, s * 1.02, -0.38, s * 0.98, -0.12, s * 0.85, -0.16]);
        ink(c, hair, 0.05);
      }
      break;
    case 'spiky':
      poly(c, [-0.94, -0.3, -1.12, -0.82, -0.72, -0.78, -0.66, -1.28, -0.26, -0.98, 0, -1.46, 0.24, -1.0, 0.66, -1.3, 0.7, -0.8, 1.12, -0.84, 0.94, -0.3, 0.6, -0.68, 0, -0.76, -0.6, -0.68]);
      ink(c, hair, W);
      break;
    case 'messy':
      blob(c, [-0.98, -0.22, -1.2, -0.62, -0.94, -0.92, -0.8, -1.22, -0.4, -1.12, -0.06, -1.36, 0.26, -1.12, 0.72, -1.24, 0.82, -0.92, 1.18, -0.7, 0.98, -0.22, 0.74, -0.62, 0.42, -0.72, 0.1, -0.84, -0.4, -0.76, -0.74, -0.58]);
      ink(c, hair, W);
      break;
    case 'curlers':
      blob(c, [-0.98, -0.2, -0.96, -0.82, -0.4, -1.12, 0.4, -1.12, 0.96, -0.82, 0.98, -0.2, 0.7, -0.66, 0, -0.84, -0.7, -0.66]);
      ink(c, hair, W);
      for (const [x, y, r] of [[-0.86, -0.72, -0.8], [-0.46, -1.06, -0.4], [0, -1.18, 0], [0.46, -1.06, 0.4], [0.86, -0.72, 0.8]]) {
        c.save();
        c.translate(x, y);
        c.rotate(r + (awake ? Math.sin(time * 30 + x) * 0.12 : 0));
        box(c, -0.24, -0.15, 0.48, 0.3, 0.1);
        ink(c, '#ff9ec7', 0.06);
        line(c, [-0.1, -0.13, -0.1, 0.13], 0.035);
        line(c, [0.1, -0.13, 0.1, 0.13], 0.035);
        c.restore();
      }
      break;
    case 'silver':
      for (const s of [-1, 1]) {
        blob(c, [s * 0.72, -0.72, s * 1.0, -0.78, s * 1.22, -0.42, s * 1.08, -0.1, s * 0.86, -0.22]);
        ink(c, hair, W);
      }
      break;
    case 'long':
      blob(c, [-1.0, 0.1, -0.98, -0.72, -0.3, -1.12, 0.4, -1.08, 0.98, -0.7, 1.0, 0.1, 0.8, -0.44, 0.3, -0.78, -0.3, -0.6, -0.8, -0.36]);
      ink(c, hair, W);
      break;
    default: // short, bun
      blob(c, [-0.98, -0.16, -0.98, -0.76, -0.4, -1.1, 0.4, -1.1, 0.98, -0.76, 0.98, -0.16, 0.78, -0.56, 0.2, -0.8, -0.4, -0.72, -0.78, -0.5]);
      ink(c, hair, W);
  }
  if (has('nightcap')) {
    blob(c, [-0.9, -0.56, -0.5, -1.2, 0.3, -1.5, 1.1, -1.2, 1.36, -0.7, 0.9, -0.9, 0.9, -0.56, 0, -0.76]);
    ink(c, look.top, W);
    oval(c, 1.36, -0.62, 0.16, 0.16);
    ink(c, '#fff', W);
  }
  if (has('headset')) {
    c.beginPath();
    c.arc(0, -0.1, 1.12, Math.PI * 1.02, Math.PI * 1.98);
    c.lineWidth = 0.22;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 0.1;
    c.strokeStyle = '#3ddc97';
    c.stroke();
    for (const s of [-1, 1]) {
      box(c, s * 1.05 - 0.17, -0.36, 0.34, 0.62, 0.14);
      ink(c, '#3ddc97', W);
    }
  }
  if (hit) {
    // the print of their own hand
    c.save();
    c.translate(0.32, 0.14);
    c.rotate(0.5);
    c.scale(0.0052, 0.0052);
    handPath(c);
    c.fillStyle = 'rgba(232,48,84,.55)';
    c.fill();
    c.restore();
  }
  if (awake && !smug) {
    // a throbbing vein
    c.strokeStyle = '#ff5c7a';
    c.lineWidth = 0.07;
    c.save();
    c.translate(0.62, -0.62);
    for (const [a, b] of [[-0.12, -0.04], [0.04, 0.12]]) {
      line(c, [a, -0.14, a, -0.02, a - 0.1, -0.02], 0.05, '#e83054');
      line(c, [b, 0.14, b, 0.06, b + 0.1, 0.06], 0.05, '#e83054');
    }
    c.restore();
  }
}
