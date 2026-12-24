import type { Layout } from './layout.ts';
import { PROP_SIZE } from './layout.ts';
import type { Level, PropKind } from './types.ts';
import type { Sim } from './sim.ts';
import { blob, box, dark, INK, ink, light, line, oval, poly, star } from './pen.ts';
import type { Ctx } from './pen.ts';

/** Everything that never moves. The engine keeps this in one off-screen picture. */
export function drawRoom(c: Ctx, L: Layout, level: Level): void {
  const { W, H, floorY } = L;
  const wall = level.room.wall;
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = wall;
  c.fillRect(0, 0, W, floorY);
  // wallpaper: wide stripes with a small moth motif
  for (let i = 0, x = 0; x < W; i++, x += 75) {
    if (i % 2) {
      c.fillStyle = light(wall, 0.05);
      c.fillRect(x, 0, 75, floorY);
      for (let y = 60 + (i % 4) * 40; y < floorY - 120; y += 160) {
        c.fillStyle = light(wall, 0.13);
        oval(c, x + 29, y, 10, 6, 0.5);
        c.fill();
        oval(c, x + 47, y, 10, 6, -0.5);
        c.fill();
        c.fillRect(x + 36, y - 5, 4, 17);
      }
    }
  }
  // wood panel and skirting
  c.fillStyle = dark(wall, 0.3);
  c.fillRect(0, floorY - 96, W, 96);
  for (let x = 40; x < W; x += 150) {
    box(c, x, floorY - 76, 118, 50, 8);
    ink(c, dark(wall, 0.2), 4, dark(wall, 0.5));
  }
  box(c, -20, floorY - 108, W + 40, 18, 6);
  ink(c, light(dark(wall, 0.2), 0.1), 5);
  // carpet
  const g = c.createLinearGradient(0, floorY, 0, H);
  g.addColorStop(0, dark(level.room.floor, 0.25));
  g.addColorStop(1, level.room.floor);
  c.fillStyle = g;
  c.fillRect(0, floorY, W, H - floorY);
  line(c, [0, floorY, W, floorY], 7);
  c.save();
  c.globalAlpha = 0.5;
  for (let y = floorY + 46, r = 0; y < H + 30; y += 58, r++)
    for (let x = r % 2 ? 0 : 64; x < W + 40; x += 128) {
      star(c, x, y, 13, 5, 4, 0);
      c.fillStyle = light(level.room.floor, 0.1);
      c.fill();
    }
  c.restore();
  oval(c, L.bed.x, L.bed.y + 205 * L.bed.s, 500 * L.bed.s, 74 * L.bed.s);
  ink(c, light(level.room.floor, 0.16), 6, dark(level.room.floor, 0.4));
  oval(c, L.bed.x, L.bed.y + 205 * L.bed.s, 455 * L.bed.s, 56 * L.bed.s);
  c.setLineDash([22, 16]);
  ink(c, null, 5, light(level.room.floor, 0.35));
  c.setLineDash([]);

  drawWindow(c, L, wall);
  for (const p of level.room.props) {
    const s = L.slots[p.slot];
    c.save();
    c.translate(s.x, s.y);
    PROPS[p.kind](c);
    c.restore();
  }
}

function drawWindow(c: Ctx, L: Layout, wall: string): void {
  const { x, y, w, h } = L.window;
  const l = x - w / 2;
  const t = y - h / 2;
  box(c, l - 20, t - 20, w + 40, h + 40, 14);
  ink(c, '#e9d9b8', 7);
  c.save();
  box(c, l, t, w, h, 6);
  c.clip();
  const g = c.createLinearGradient(0, t, 0, t + h);
  g.addColorStop(0, '#1d2f7a');
  g.addColorStop(1, '#5a6fd0');
  c.fillStyle = g;
  c.fillRect(l, t, w, h);
  c.fillStyle = '#fff3c4';
  for (const [sx, sy, r] of [[0.12, 0.14, 3], [0.3, 0.32, 2.4], [0.2, 0.52, 3], [0.5, 0.1, 2.4], [0.9, 0.5, 3], [0.55, 0.45, 2.2]]) {
    oval(c, l + w * sx, t + h * sy, r, r);
    c.fill();
  }
  oval(c, x + w * 0.2, t + h * 0.25, 62, 62);
  c.fillStyle = 'rgba(255,240,180,.22)';
  c.fill();
  oval(c, x + w * 0.2, t + h * 0.25, 42, 42);
  c.fillStyle = '#ffeeb0';
  c.fill();
  c.fillStyle = '#f3d98a';
  oval(c, x + w * 0.16, t + h * 0.22, 9, 8);
  c.fill();
  oval(c, x + w * 0.26, t + h * 0.29, 6, 6);
  c.fill();
  // rooftops
  c.fillStyle = '#141b4d';
  let bx = l - 6;
  for (const [bw, bh] of [[44, 74], [34, 110], [52, 60], [40, 128], [48, 84], [60, 58]]) {
    c.fillRect(bx, t + h - bh, bw, bh);
    bx += bw;
  }
  c.fillStyle = '#ffd98a';
  for (const [wx, wy] of [[14, 50], [52, 88], [62, 60], [140, 100], [150, 70], [182, 56], [100, 34]]) c.fillRect(l + wx, t + h - wy, 9, 11);
  c.restore();
  // raised sash and sill
  box(c, l - 4, t - 4, w + 8, 34, 5);
  ink(c, '#e9d9b8', 6);
  box(c, l - 34, t + h + 12, w + 68, 24, 8);
  ink(c, '#f6ead0', 7);
  // curtains
  const cc = light(wall, 0.38);
  for (const s of [-1, 1]) {
    c.save();
    c.translate(x + s * (w / 2 + 16), 0);
    c.scale(s, 1);
    blob(c, [-34, t - 34, 34, t - 34, 44, t + h * 0.4, 30, t + h * 0.62, 46, t + h + 44, -18, t + h + 48, -2, t + h * 0.62, -22, t + h * 0.35]);
    ink(c, cc, 7);
    line(c, [6, t - 10, 10, t + h * 0.55], 4, dark(cc, 0.25));
    line(c, [22, t - 10, 22, t + h * 0.55], 4, dark(cc, 0.25));
    box(c, -8, t + h * 0.58, 50, 20, 9);
    ink(c, '#ffd23f', 5);
    c.restore();
  }
  line(c, [l - 74, t - 42, l + w + 74, t - 42], 12);
  line(c, [l - 74, t - 42, l + w + 74, t - 42], 5, '#ffd23f');
}

const DEEP = '#17102c';
const DEEP2 = '#241a42';
const EDGE = '#0c071c';

/** Dark things to hide on. Origin is the middle of the dark part; sizes come from PROP_SIZE. */
const PROPS: Record<PropKind, (c: Ctx) => void> = {
  painting(c) {
    const { w, h } = PROP_SIZE.painting;
    box(c, -w - 20, -h - 20, w * 2 + 40, h * 2 + 40, 10);
    ink(c, '#c08a3e', 7);
    box(c, -w, -h, w * 2, h * 2, 4);
    ink(c, DEEP, 6);
    // a portrait of a very serious old moustache
    blob(c, [-58, 100, -44, 40, 0, 26, 44, 40, 58, 100]);
    ink(c, DEEP2, 4, EDGE);
    oval(c, 0, -12, 36, 46);
    ink(c, '#33264f', 4, EDGE);
    box(c, -32, -92, 64, 44, 6);
    ink(c, DEEP2, 4, EDGE);
    line(c, [-50, -50, 50, -50], 9, EDGE);
    blob(c, [0, 8, -34, 16, -20, 0, 0, -2, 20, 0, 34, 16]);
    c.fillStyle = EDGE;
    c.fill();
    c.fillStyle = '#5a4a7c';
    oval(c, -13, -20, 5, 4);
    c.fill();
    oval(c, 13, -20, 5, 4);
    c.fill();
  },
  tv(c) {
    const { w, h } = PROP_SIZE.tv;
    box(c, -w - 12, -h - 12, w * 2 + 24, h * 2 + 28, 14);
    ink(c, '#4a4468', 7);
    box(c, -w, -h, w * 2, h * 2, 8);
    ink(c, DEEP, 5, EDGE);
    poly(c, [-w + 20, h - 14, -w + 70, -h + 14, -w + 104, -h + 14, -w + 54, h - 14]);
    c.fillStyle = 'rgba(255,255,255,.05)';
    c.fill();
    oval(c, w - 10, h + 6, 4, 4);
    c.fillStyle = '#ff5c7a';
    c.fill();
  },
  coat(c) {
    line(c, [-70, -118, 70, -118], 18);
    line(c, [-70, -118, 70, -118], 9, '#c08a3e');
    line(c, [0, -116, 0, -92], 7, '#e9d9b8');
    blob(c, [0, -98, 46, -82, 78, -20, 74, 60, 52, 66, 58, 116, -58, 116, -52, 66, -74, 60, -78, -20, -46, -82]);
    ink(c, DEEP, 7, EDGE);
    line(c, [0, -70, 0, 108], 5, EDGE);
    line(c, [-50, -30, -52, 60], 4, EDGE);
    line(c, [50, -30, 52, 60], 4, EDGE);
    poly(c, [-28, -92, 0, -50, 28, -92, 36, -66, 0, -30, -36, -66]);
    ink(c, DEEP2, 4, EDGE);
    c.fillStyle = '#c9a24a';
    for (const y of [-6, 30, 66]) {
      oval(c, 12, y, 5, 5);
      c.fill();
    }
  },
  speaker(c) {
    const { w, h } = PROP_SIZE.speaker;
    box(c, -w - 8, -h - 8, w * 2 + 16, h * 2 + 16, 14);
    ink(c, DEEP2, 7);
    box(c, -w, -h, w * 2, h * 2, 10);
    ink(c, DEEP, 4, EDGE);
    for (const [y, r] of [[-60, 34], [38, 58]]) {
      oval(c, 0, y, r, r);
      ink(c, DEEP2, 5, EDGE);
      oval(c, 0, y, r * 0.6, r * 0.6);
      ink(c, DEEP, 4, EDGE);
    }
  },
  suitcase(c) {
    const { w, h } = PROP_SIZE.suitcase;
    box(c, -30, -h - 30, 60, 40, 12);
    ink(c, null, 18);
    ink(c, null, 8, '#6b5a94');
    box(c, -w - 6, -h, w * 2 + 12, h * 2, 20);
    ink(c, DEEP, 7);
    line(c, [-48, -h + 4, -48, h - 4], 14, DEEP2);
    line(c, [48, -h + 4, 48, h - 4], 14, DEEP2);
    c.save();
    c.translate(0, 20);
    c.rotate(-0.15);
    box(c, -28, -16, 56, 32, 6);
    ink(c, '#33264f', 3, EDGE);
    c.restore();
    for (const x of [-w + 18, w - 18]) {
      oval(c, x, h + 8, 11, 11);
      ink(c, DEEP2, 5);
    }
  },
  minibar(c) {
    const { w, h } = PROP_SIZE.minibar;
    box(c, -w - 6, -h - 6, w * 2 + 12, h * 2 + 12, 12);
    ink(c, DEEP2, 7);
    box(c, -w + 6, -h + 6, w * 2 - 12, h * 2 - 12, 8);
    ink(c, DEEP, 4, EDGE);
    box(c, w - 34, -34, 12, 60, 6);
    ink(c, '#6b5a94', 4, EDGE);
    box(c, -w + 20, -h + 22, 50, 18, 5);
    ink(c, '#33264f', 3, EDGE);
    line(c, [-w + 4, h + 14, -w + 4, h + 4], 10);
    line(c, [w - 4, h + 14, w - 4, h + 4], 10);
  },
  armchair(c) {
    const { w, h } = PROP_SIZE.armchair;
    blob(c, [-w + 16, -h + 6, 0, -h - 24, w - 16, -h + 6, w - 6, 30, -w + 6, 30]);
    ink(c, DEEP2, 7);
    box(c, -w + 18, 4, w * 2 - 36, 74, 14);
    ink(c, DEEP, 6);
    for (const s of [-1, 1]) {
      box(c, s * (w - 10) - 26, -16, 52, h + 14, 22);
      ink(c, DEEP, 7);
    }
    c.fillStyle = EDGE;
    for (const [x, y] of [[-34, -50], [0, -62], [34, -50], [-18, -22], [18, -22]]) {
      oval(c, x, y, 5, 5);
      c.fill();
    }
  },
  boots(c) {
    for (const [x, k] of [[-42, 1], [36, 1.04]]) {
      c.save();
      c.translate(x, 0);
      c.scale(k, k);
      blob(c, [-30, -72, 26, -72, 24, 10, 58, 30, 60, 66, -34, 68, -30, 0]);
      ink(c, DEEP, 7);
      line(c, [-26, -50, 22, -50], 10, DEEP2);
      line(c, [-34, 66, 58, 66], 10, EDGE);
      line(c, [-2, -20, 22, -18], 4, '#6b5a94');
      line(c, [-2, 0, 24, 4], 4, '#6b5a94');
      c.restore();
    }
  },
};

/** The window lights up once there is enough in the belly to leave with. */
export function drawWindowCue(c: Ctx, L: Layout, time: number, ready: boolean): void {
  if (!ready) return;
  const { x, y, w, h } = L.window;
  const k = 0.5 + 0.5 * Math.sin(time * 5);
  box(c, x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, 12);
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 9 + k * 6;
  c.stroke();
  const by = y - 10 + k * 14;
  poly(c, [x - 34, by, x, by + 42, x + 34, by, x + 14, by, x + 14, by - 46, x - 14, by - 46, x - 14, by]);
  ink(c, '#ffd23f', 6);
}

export function drawFan(c: Ctx, L: Layout, sim: Sim, time: number, still: boolean): void {
  const f = L.fan;
  c.save();
  c.translate(f.x, f.y);
  oval(c, 0, 170, 74, 20);
  ink(c, '#cfd6ee', 7);
  line(c, [0, 165, 0, 0], 20);
  line(c, [0, 165, 0, 0], 9, '#cfd6ee');
  c.translate(0, -40);
  c.rotate((sim.fanAngle + Math.PI * 0.5) * 0.35);
  oval(c, 0, 0, 92, 92);
  ink(c, 'rgba(180,215,255,.25)', 9);
  const spin = still ? 0.4 : time * 17;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate(spin + (i * Math.PI) / 2);
    blob(c, [0, 0, 20, -34, 8, -76, -26, -66, -18, -24]);
    ink(c, '#7fd6e8', 5);
    c.restore();
  }
  c.strokeStyle = 'rgba(28,18,54,.75)';
  c.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
    c.stroke();
  }
  oval(c, 0, 0, 18, 18);
  ink(c, '#ffd23f', 6);
  c.restore();
  // the wind itself
  c.save();
  c.translate(f.x, f.y - 40);
  c.rotate(sim.fanAngle);
  c.strokeStyle = 'rgba(205,240,255,.5)';
  c.lineWidth = 6;
  for (let i = 0; i < 9; i++) {
    const p = still ? (i + 0.5) / 9 : (time * 0.85 + i * 0.37) % 1;
    const x = 120 + p * 820;
    const y = (((i * 7) % 9) / 4 - 1) * x * 0.3;
    c.globalAlpha = Math.sin(p * Math.PI) * 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 40, y - 14, x + 84, y);
    c.stroke();
  }
  c.restore();
}

export function drawCoil(c: Ctx, L: Layout, time: number): void {
  c.save();
  c.translate(L.coil.x, L.coil.y);
  oval(c, 0, 16, 86, 24);
  ink(c, '#cfd6ee', 7);
  c.beginPath();
  for (let a = 0; a < Math.PI * 6; a += 0.2) {
    const r = 8 + a * 3.1;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.32);
  }
  c.lineWidth = 15;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 7;
  c.strokeStyle = '#3f9e63';
  c.stroke();
  oval(c, 66, -1, 9, 7);
  ink(c, Math.sin(time * 4) > 0 ? '#ff8a3d' : '#ffb25c', 4);
  c.restore();
}

export function drawPuffs(c: Ctx, sim: Sim): void {
  for (const p of sim.puffs) {
    const a = Math.min(1, p.age * 2) * Math.min(1, (9 - p.age) / 1.5);
    c.globalAlpha = a * 0.5;
    c.fillStyle = '#d9d3ee';
    oval(c, p.x, p.y, p.r, p.r * 0.9);
    c.fill();
    c.globalAlpha = a * 0.75;
    c.strokeStyle = '#f4efff';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(p.x, p.y, p.r * 0.6, p.age, p.age + 4.2);
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function drawCat(c: Ctx, sim: Sim, time: number): void {
  const k = sim.cat;
  if (!k) return;
  const fur = '#ff9f4a';
  const deep = '#d96f2b';
  const crouch = k.state === 'crouch';
  const leap = k.state === 'leap';
  if (crouch || leap) {
    // where it is about to land
    oval(c, k.tx, k.ty, 70, 70);
    c.fillStyle = 'rgba(12,6,30,.4)';
    c.fill();
    c.setLineDash([16, 12]);
    c.lineWidth = 6;
    c.strokeStyle = '#ff8a3d';
    c.stroke();
    c.setLineDash([]);
  }
  c.save();
  c.translate(k.x, k.y);
  c.scale(k.dir, 1);
  if (leap) c.rotate(-0.9 + Math.min(1.6, k.t * 1.9));
  const wig = crouch && k.t > 0.3 ? Math.sin(time * 34) * 9 : 0;
  const walk = k.state === 'prowl' ? Math.sin(time * 9) * 12 : 0;
  // tail
  c.beginPath();
  c.moveTo(-70 + wig, -40);
  c.bezierCurveTo(-130 + wig, -40, -120, -120 + Math.sin(time * 4) * 14, -92 + wig, -132 + Math.sin(time * 4) * 18);
  c.lineWidth = 30;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 17;
  c.strokeStyle = fur;
  c.stroke();
  // legs
  for (const [x, d] of leap ? [[-60, 26], [-36, 22], [54, -40], [74, -30]] : [[-54, walk], [-30, -walk], [34, -walk], [56, walk]]) {
    line(c, [x + (x < 0 ? wig : 0), -22, x + d, leap ? 26 : 10], 30);
    line(c, [x + (x < 0 ? wig : 0), -22, x + d, leap ? 26 : 10], 17, fur);
  }
  const by = crouch ? 12 : 0;
  oval(c, wig * 0.6, -44 + by, 88, crouch ? 36 : 44, crouch ? 0.12 : 0);
  ink(c, fur, 7);
  for (const x of [-46, -20, 6]) line(c, [x + wig * 0.6, -82 + by, x + 4 + wig * 0.6, -56 + by], 9, deep);
  // head
  c.translate(78, -72 + (crouch ? 26 : 0));
  poly(c, [-44, -20, -40, -68, -10, -42]);
  ink(c, fur, 7);
  poly(c, [44, -20, 40, -68, 10, -42]);
  ink(c, fur, 7);
  oval(c, 0, 0, 54, 46);
  ink(c, fur, 7);
  line(c, [-10, -42, -8, -26], 7, deep);
  line(c, [8, -42, 7, -26], 7, deep);
  const big = crouch || leap ? 1.35 : 1;
  const fed = sim.cause === 'cat';
  for (const s of [-1, 1]) {
    if (fed) {
      c.beginPath();
      c.arc(s * 21, -4, 12, Math.PI + 0.2, -0.2);
      c.lineWidth = 6;
      c.strokeStyle = INK;
      c.stroke();
      oval(c, s * 34, 14 + Math.sin(time * 11) * 3, 15, 12);
      ink(c, light(fur, 0.25), 5);
      continue;
    }
    oval(c, s * 21, -8, 14 * big, 15 * big);
    ink(c, '#e9ffb0', 5);
    oval(c, s * 21 + 4, -8, (crouch || leap ? 9 : 4) * big, 12 * big);
    c.fillStyle = INK;
    c.fill();
  }
  poly(c, [-6, 10, 6, 10, 0, 17]);
  ink(c, '#ff7a93', 3);
  if (fed) {
    // one wing still sticking out
    c.save();
    c.translate(4, 24);
    c.rotate(0.5 + Math.sin(time * 11) * 0.25);
    blob(c, [0, 0, 24, -10, 52, -6, 50, 8, 26, 10]);
    ink(c, '#e2f0ff', 4);
    c.restore();
    line(c, [-12, 24, 12, 24], 5);
  } else if (leap) {
    oval(c, 0, 27, 13, 11);
    ink(c, '#a3243f', 5);
  } else {
    c.beginPath();
    c.arc(-8, 18, 8, 0, Math.PI * 0.9);
    c.arc(8, 18, 8, Math.PI * 0.1, Math.PI);
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.stroke();
  }
  for (const s of [-1, 1]) {
    line(c, [s * 34, 10, s * 70, 4], 3);
    line(c, [s * 34, 17, s * 68, 22], 3);
  }
  c.restore();
}
