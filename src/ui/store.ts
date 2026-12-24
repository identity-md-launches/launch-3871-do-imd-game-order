const KEY = 'that-mosquito:v1';

export interface Saved {
  best: Record<string, number>;
  won: string[];
  muted: boolean;
}

/** Storage can be blocked inside a frame, so every access may fail and the game still works. */
export function load(): Saved {
  const out: Saved = { best: {}, won: [], muted: false };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    for (const [k, v] of Object.entries(d.best ?? {})) if (typeof v === 'number' && v > 0) out.best[k] = Math.round(v);
    if (Array.isArray(d.won)) out.won = d.won.filter((x: unknown) => typeof x === 'string');
    out.muted = d.muted === true;
  } catch {
    // start fresh
  }
  return out;
}

export function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // nothing to do: scores last until the page closes
  }
}
