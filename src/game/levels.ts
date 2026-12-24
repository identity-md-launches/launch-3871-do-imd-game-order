import { checkIndexEntry, checkLevel } from '../../tools/level-rules.mjs';
import type { Level, LevelEntry } from './types.ts';

const get = async (name: string): Promise<unknown> => {
  const r = await fetch(`./levels/${name}.json`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
};

/** The first screen reads this list and nothing else. Entries that are not usable are left out. */
export async function loadIndex(): Promise<LevelEntry[]> {
  const data = (await get('index')) as { levels?: unknown };
  if (!Array.isArray(data?.levels)) throw new Error('levels/index.json has no "levels" list');
  const seen = new Set<string>();
  return (data.levels as LevelEntry[]).filter((e) => {
    const bad = checkIndexEntry(e) ?? (seen.has(e.id) ? 'is listed twice' : null);
    if (bad) console.warn(`Skipped an entry in levels/index.json: ${bad}`);
    else seen.add(e.id);
    return !bad;
  });
}

/** Loads one level, or null when it is missing or does not pass the checks. */
export async function loadLevel(id: string): Promise<Level | null> {
  try {
    const data = await get(id);
    const bad = checkLevel(data, id);
    if (bad.length === 0) return data as Level;
    console.warn(`Skipped levels/${id}.json:\n${bad.join('\n')}`);
  } catch (e) {
    console.warn(`Skipped levels/${id}.json: ${(e as Error).message}`);
  }
  return null;
}

/** The scene behind the first screen. It is a picture, not a level: it is never listed or played. */
export const TITLE_SCENE: Level = {
  id: 'title',
  name: { zh: '', en: '' },
  note: { zh: '', en: '' },
  difficulty: 1,
  goal: 50,
  dawn: 240,
  sleeper: {
    pose: 'open',
    build: 'big',
    skin: '#f2b48c',
    hair: 'bald',
    hairColor: '#4a3329',
    top: '#6fb7c9',
    blanket: '#d9674e',
    voice: 0.7,
    extras: ['moustache', 'stubble', 'snot-bubble'],
  },
  skin: [{ at: 'belly', flow: 1, alarm: 1 }],
  wake: { start: 0, buzz: 10, bite: 5, calm: 10, awakeFor: 5 },
  attacks: { every: 5, warn: 1.2, slap: 1, slipper: 0, racket: 0, racketSpeed: 150 },
  room: {
    wall: '#4b4a8f',
    floor: '#5a3a5e',
    props: [
      { slot: 'wall-left', kind: 'painting' },
      { slot: 'wall-mid', kind: 'coat' },
      { slot: 'floor-left', kind: 'suitcase' },
      { slot: 'floor-right', kind: 'armchair' },
    ],
  },
  twists: [{ type: 'snore', power: 120, inhale: 1.9, exhale: 1.7 }],
  talk: {
    asleep: [
      { zh: '谁在唱歌……', en: 'Who is singing…' },
      { zh: '再睡五分钟……', en: 'Five more minutes…' },
    ],
    restless: [{ zh: '痒……', en: 'Itchy…' }],
    awake: [{ zh: '蚊子！', en: 'Mosquito!' }],
    win: { zh: '痒！', en: 'Itchy!' },
    lose: { zh: '哼。', en: 'Hmph.' },
  },
};
