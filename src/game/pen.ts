// Small drawing helpers. Every cartoon shape in the game is a fill plus one thick outline.
export type Ctx = CanvasRenderingContext2D;

export const INK = '#1c1236';
export const FONT = "'Grandstander', 'Kuaile Set', 'Kuaile Full', 'PingFang SC', 'Microsoft YaHei', sans-serif";

export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  let out = '#';
  for (let i = 0; i < 3; i++) out += Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0');
  return out;
}
export const dark = (c: string, t: number) => mixHex(c, '#120a2e', t);
export const light = (c: string, t: number) => mixHex(c, '#ffffff', t);

export function ink(c: Ctx, fill: string | CanvasGradient | null, w = 7, stroke = INK): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (w > 0) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2);
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export function poly(c: Ctx, pts: number[], close = true): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (close) c.closePath();
}

export function line(c: Ctx, pts: number[], w: number, color = INK): void {
  poly(c, pts, false);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}

/** A soft closed curve through the points. */
export function blob(c: Ctx, pts: number[]): void {
  const n = pts.length / 2;
  const at = (i: number): [number, number] => [pts[((i + n) % n) * 2], pts[((i + n) % n) * 2 + 1]];
  c.beginPath();
  const [x0, y0] = at(0);
  c.moveTo(x0, y0);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i);
    const [cx, cy] = at(i + 1);
    const [dx, dy] = at(i + 2);
    c.bezierCurveTo(bx + (cx - ax) / 6, by + (cy - ay) / 6, cx - (dx - bx) / 6, cy - (dy - by) / 6, cx, cy);
  }
  c.closePath();
}

export function star(c: Ctx, x: number, y: number, r: number, inner: number, n: number, rot = 0): void {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const k = i % 2 ? inner : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
}

/** The open hand used for slaps, its shadow and the print it leaves. About 100 units in radius. */
export function handPath(c: Ctx): void {
  c.beginPath();
  c.moveTo(-52, 92);
  c.bezierCurveTo(-72, 50, -70, 30, -66, 6);
  c.bezierCurveTo(-112, -8, -128, -52, -100, -62);
  c.bezierCurveTo(-80, -66, -74, -36, -56, -28);
  c.bezierCurveTo(-66, -70, -72, -108, -46, -112);
  c.bezierCurveTo(-24, -114, -24, -74, -20, -46);
  c.bezierCurveTo(-20, -86, -20, -130, 4, -130);
  c.bezierCurveTo(28, -130, 24, -84, 20, -46);
  c.bezierCurveTo(28, -80, 34, -120, 56, -114);
  c.bezierCurveTo(80, -106, 66, -64, 56, -30);
  c.bezierCurveTo(68, -52, 82, -82, 100, -70);
  c.bezierCurveTo(118, -54, 90, -14, 74, 14);
  c.bezierCurveTo(70, 44, 66, 70, 54, 92);
  c.closePath();
}

export function text(c: Ctx, s: string, x: number, y: number, size: number, color: string, weight = 700, stroke?: string, strokeW = 0): void {
  c.font = `${weight} ${size}px ${FONT}`;
  if (stroke) {
    c.lineWidth = strokeW;
    c.strokeStyle = stroke;
    c.strokeText(s, x, y);
  }
  c.fillStyle = color;
  c.fillText(s, x, y);
}
