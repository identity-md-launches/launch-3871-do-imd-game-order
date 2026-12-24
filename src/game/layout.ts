import type { PropKind, SlotName, SpotName } from './types.ts';

/** The room in world units. The world always has the shape of the screen, so nothing is cropped. */
export interface Layout {
  W: number;
  H: number;
  portrait: boolean;
  /** world y under the heads-up display */
  top: number;
  floorY: number;
  bed: { x: number; y: number; s: number };
  window: { x: number; y: number; w: number; h: number };
  slots: Record<SlotName, { x: number; y: number }>;
  fan: { x: number; y: number };
  coil: { x: number; y: number };
  catY: number;
  spawn: { x: number; y: number };
}

/** Half sizes of the dark, hideable part of each prop. */
export const PROP_SIZE: Record<PropKind, { w: number; h: number }> = {
  painting: { w: 92, h: 104 },
  tv: { w: 128, h: 78 },
  coat: { w: 80, h: 118 },
  speaker: { w: 74, h: 112 },
  suitcase: { w: 92, h: 82 },
  minibar: { w: 82, h: 98 },
  armchair: { w: 104, h: 90 },
  boots: { w: 88, h: 72 },
};

/** @param topPx height of the heads-up display in CSS pixels */
export function makeLayout(cssW: number, cssH: number, topPx: number): Layout {
  const aspect = cssW / Math.max(1, cssH);
  const portrait = aspect < 0.85;
  const W = portrait ? 900 : Math.max(1250, Math.min(2300, 1000 * aspect));
  const H = W / aspect;
  const top = topPx * (W / cssW);

  if (portrait) {
    const s = 0.98;
    const by = H * 0.61;
    const slotY = Math.min(H - 130, by + 390);
    return {
      W, H, portrait, top,
      floorY: by + 40,
      bed: { x: W * 0.5, y: by, s },
      window: { x: W * 0.77, y: top + 190, w: 270, h: 300 },
      slots: {
        'wall-left': { x: W * 0.17, y: top + 160 },
        'wall-mid': { x: W * 0.43, y: Math.min(by - 420, top + 350) },
        'floor-left': { x: W * 0.17, y: slotY },
        'floor-right': { x: W * 0.83, y: slotY },
      },
      fan: { x: W * 0.84, y: by + 270 },
      coil: { x: W * 0.4, y: Math.min(H - 80, by + 400) },
      catY: by + 300,
      spawn: { x: W * 0.62, y: top + 370 },
    };
  }

  const s = Math.min(1.2, (W - 330) / 880);
  const by = H * 0.69;
  const winY = Math.max(top + 175, H * 0.33);
  return {
    W, H, portrait, top,
    floorY: by + 20,
    bed: { x: W * 0.5, y: by, s },
    window: { x: W * 0.86, y: winY, w: 270, h: 300 },
    slots: {
      'wall-left': { x: W * 0.105, y: Math.max(top + 140, H * 0.29) },
      'wall-mid': { x: W * 0.56, y: Math.max(top + 130, H * 0.26) },
      'floor-left': { x: W * 0.075, y: H * 0.82 },
      'floor-right': { x: W * 0.925, y: H * 0.84 },
    },
    fan: { x: W * 0.925, y: H * 0.7 },
    coil: { x: W * 0.44, y: H * 0.95 },
    catY: H * 0.93,
    spawn: { x: W * 0.72, y: winY + 40 },
  };
}

export interface Head {
  x: number;
  y: number;
  r: number;
  tilt: number;
}

export interface Pose {
  /** 0 lying down, 1 sitting up and furious */
  lift: number;
  /** 0 foot under the blanket, 1 foot out */
  foot: number;
  breathe: number;
}

export const HEAD_R = { small: 86, medium: 98, big: 110 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The head in bed-local units. */
export function headLocal(build: keyof typeof HEAD_R, pose: Pose): Head {
  return {
    x: mix(-262, -226, pose.lift),
    y: mix(-60, -190, pose.lift) + pose.breathe * 3,
    r: HEAD_R[build],
    tilt: mix(-0.3, 0, pose.lift),
  };
}

export function onHead(h: Head, x: number, y: number): { x: number; y: number } {
  const c = Math.cos(h.tilt);
  const s = Math.sin(h.tilt);
  return { x: h.x + (x * c - y * s) * h.r, y: h.y + (x * s + y * c) * h.r };
}

/** Where a bite lands, in bed-local units. The drawing code uses the same numbers. */
export function spotLocal(at: SpotName, build: keyof typeof HEAD_R, pose: Pose): { x: number; y: number } {
  const h = headLocal(build, pose);
  switch (at) {
    case 'forehead':
      return onHead(h, 0.02, -0.56);
    case 'cheek':
      return onHead(h, 0.55, 0.32);
    case 'nose':
      return onHead(h, 0, 0.12);
    case 'arm':
      return { x: -8, y: -62 + pose.breathe * 5 };
    case 'belly':
      return { x: 128, y: (build === 'big' ? -160 : -122) + pose.breathe * 9 };
    case 'foot':
      return { x: 374, y: mix(-10, -112, pose.foot) };
  }
}

export function toWorld(l: Layout, p: { x: number; y: number }): { x: number; y: number } {
  return { x: l.bed.x + p.x * l.bed.s, y: l.bed.y + p.y * l.bed.s };
}
