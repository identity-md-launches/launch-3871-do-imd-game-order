export interface Line {
  zh: string;
  en: string;
}

export type SpotName = 'forehead' | 'cheek' | 'nose' | 'arm' | 'belly' | 'foot';
export type SlotName = 'wall-left' | 'wall-mid' | 'floor-left' | 'floor-right';
export type PropKind = 'painting' | 'tv' | 'coat' | 'speaker' | 'suitcase' | 'minibar' | 'armchair' | 'boots';

export type Twist =
  | { type: 'snore'; power: number; inhale: number; exhale: number }
  | { type: 'foot-hide'; out: number; in: number }
  | { type: 'faker'; every: number; look: number }
  | { type: 'cat'; speed: number; every: number; reach: number }
  | { type: 'fan'; power: number; period: number }
  | { type: 'coil'; puffs: number; dizzy: number }
  | { type: 'keen-ears'; range: number; gain: number };

export interface Look {
  pose: 'open' | 'covered';
  build: 'small' | 'medium' | 'big';
  skin: string;
  hair: string;
  hairColor: string;
  top: string;
  blanket: string;
  voice: number;
  extras: string[];
}

/** One level file. LEVELS.md explains every field; tools/level-rules.mjs checks it. */
export interface Level {
  id: string;
  name: Line;
  note: Line;
  difficulty: number;
  goal: number;
  dawn: number;
  sleeper: Look;
  skin: { at: SpotName; flow: number; alarm: number }[];
  wake: { start: number; buzz: number; bite: number; calm: number; awakeFor: number };
  attacks: { every: number; warn: number; slap: number; slipper: number; racket: number; racketSpeed: number };
  room: { wall: string; floor: string; props: { slot: SlotName; kind: PropKind }[] };
  twists: Twist[];
  talk: { asleep: Line[]; restless: Line[]; awake: Line[]; win: Line; lose: Line };
}

export interface LevelEntry {
  id: string;
  icon: string;
  name: Line;
}

/** What the player is asking for this frame, in world units. */
export interface Input {
  kind: 'pointer' | 'keys' | 'none';
  x: number;
  y: number;
  dx: number;
  dy: number;
  hold: boolean;
  touch: boolean;
}

export type Cause = 'slap' | 'slipper' | 'racket' | 'cat' | 'smoke';

export interface Result {
  won: boolean;
  cause: Cause | null;
  score: number;
  belly: number;
  mult: number;
  meal: number;
  style: number;
  time: number;
  quiet: number;
}
