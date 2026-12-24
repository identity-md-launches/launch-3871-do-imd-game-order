// The one set of level checks. The game (src/game/levels.ts) and the command line tool
// (tools/validate-level.mjs) both call checkLevel, so they can never disagree.
// Plain JavaScript with no imports: it runs in Node and in the browser.

export const HAIR = ['bald', 'short', 'messy', 'spiky', 'bun', 'curlers', 'long', 'silver'];
export const EXTRAS = ['moustache', 'stubble', 'beard', 'glasses', 'headset', 'nightcap', 'freckles', 'bags', 'snot-bubble'];
export const BUILDS = ['small', 'medium', 'big'];
export const POSES = ['open', 'covered'];
export const SPOTS = ['forehead', 'cheek', 'nose', 'arm', 'belly', 'foot'];
export const WALL_SLOTS = ['wall-left', 'wall-mid'];
export const FLOOR_SLOTS = ['floor-left', 'floor-right'];
export const WALL_PROPS = ['painting', 'tv', 'coat', 'speaker'];
export const FLOOR_PROPS = ['suitcase', 'minibar', 'armchair', 'boots'];
export const ICONS = ['snore', 'foot', 'phone', 'cat', 'fan', 'ear', 'moon'];

// type -> { parameter: [min, max] }
export const TWISTS = {
  snore: { power: [60, 420], inhale: [1, 4], exhale: [1, 4] },
  'foot-hide': { out: [2, 10], in: [1, 5] },
  faker: { every: [3, 12], look: [0.8, 4] },
  cat: { speed: [80, 400], every: [2, 8], reach: [250, 900] },
  fan: { power: [60, 400], period: [3, 12] },
  coil: { puffs: [0.5, 3], dizzy: [2, 8] },
  'keen-ears': { range: [300, 2400], gain: [5, 60] },
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const chars = (s) => Array.from(s).length;

/**
 * Check one level.
 * @param {unknown} data the parsed JSON
 * @param {string} [expectedId] the file name without .json
 * @returns {string[]} one line per problem; empty when the level is good
 */
export function checkLevel(data, expectedId) {
  const bad = [];
  const say = (path, msg) => bad.push(`${path}: ${msg}`);

  const keys = (obj, path, required, optional = []) => {
    if (!isObj(obj)) {
      say(path, 'must be an object');
      return false;
    }
    for (const k of required) if (!Object.hasOwn(obj, k)) say(path === 'level' ? k : `${path}.${k}`, 'is missing');
    for (const k of Object.keys(obj))
      if (!required.includes(k) && !optional.includes(k)) say(path === 'level' ? k : `${path}.${k}`, 'is not a known field');
    return true;
  };
  const num = (v, path, min, max, whole = false) => {
    if (v === undefined) return;
    if (typeof v !== 'number' || !Number.isFinite(v)) say(path, 'must be a number');
    else if (v < min || v > max) say(path, `must be from ${min} to ${max}, got ${v}`);
    else if (whole && !Number.isInteger(v)) say(path, `must be a whole number, got ${v}`);
  };
  const one = (v, path, list) => {
    if (v === undefined) return;
    if (!list.includes(v)) say(path, `must be one of ${list.join(', ')}; got ${JSON.stringify(v)}`);
  };
  const color = (v, path) => {
    if (v === undefined) return;
    if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) say(path, `must be a color like #1a2b3c, got ${JSON.stringify(v)}`);
  };
  const text = (v, path, zhMax, enMax) => {
    if (v === undefined) return;
    if (!keys(v, path, ['zh', 'en'])) return;
    for (const [k, max] of [['zh', zhMax], ['en', enMax]]) {
      if (v[k] === undefined) continue;
      if (typeof v[k] !== 'string' || v[k].trim() === '') say(`${path}.${k}`, 'must be text that is not empty');
      else if (/[<>\n\r\t]/.test(v[k])) say(`${path}.${k}`, 'must be one line without < or >');
      else if (chars(v[k]) > max) say(`${path}.${k}`, `must be at most ${max} characters, got ${chars(v[k])}`);
    }
  };
  const list = (v, path, min, max) => {
    if (v === undefined) return false;
    if (!Array.isArray(v)) {
      say(path, 'must be a list');
      return false;
    }
    if (v.length < min || v.length > max) say(path, `must have ${min} to ${max} entries, got ${v.length}`);
    return true;
  };

  if (!isObj(data)) return ['level: must be a JSON object'];
  keys(data, 'level', ['id', 'name', 'note', 'difficulty', 'goal', 'dawn', 'sleeper', 'skin', 'wake', 'attacks', 'room', 'twists', 'talk']);

  if (data.id !== undefined) {
    if (typeof data.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.id) || data.id.length > 40)
      say('id', 'must be 1 to 40 lowercase letters, digits and single hyphens');
    else if (data.id === 'index') say('id', 'must not be "index"');
    else if (expectedId !== undefined && data.id !== expectedId) say('id', `must match the file name "${expectedId}", got "${data.id}"`);
  }
  text(data.name, 'name', 10, 24);
  text(data.note, 'note', 28, 70);
  num(data.difficulty, 'difficulty', 1, 6, true);
  num(data.goal, 'goal', 40, 90, true);
  num(data.dawn, 'dawn', 40, 240, true);

  const s = data.sleeper;
  if (s !== undefined && keys(s, 'sleeper', ['pose', 'build', 'skin', 'hair', 'hairColor', 'top', 'blanket', 'voice', 'extras'])) {
    one(s.pose, 'sleeper.pose', POSES);
    one(s.build, 'sleeper.build', BUILDS);
    one(s.hair, 'sleeper.hair', HAIR);
    for (const k of ['skin', 'hairColor', 'top', 'blanket']) color(s[k], `sleeper.${k}`);
    num(s.voice, 'sleeper.voice', 0.5, 2);
    if (list(s.extras, 'sleeper.extras', 0, 4)) s.extras.forEach((x, i) => one(x, `sleeper.extras[${i}]`, EXTRAS));
  }

  const spots = new Set();
  if (list(data.skin, 'skin', 1, 6))
    data.skin.forEach((p, i) => {
      const at = `skin[${i}]`;
      if (!keys(p, at, ['at', 'flow', 'alarm'])) return;
      one(p.at, `${at}.at`, SPOTS);
      if (spots.has(p.at)) say(`${at}.at`, `"${p.at}" is listed twice`);
      spots.add(p.at);
      num(p.flow, `${at}.flow`, 0.5, 2);
      num(p.alarm, `${at}.alarm`, 0.3, 3);
      if (isObj(s) && s.pose === 'covered' && p.at !== 'foot') say(`${at}.at`, 'a covered sleeper can only show "foot"');
    });

  const w = data.wake;
  if (w !== undefined && keys(w, 'wake', ['start', 'buzz', 'bite', 'calm', 'awakeFor'])) {
    num(w.start, 'wake.start', 0, 60);
    num(w.buzz, 'wake.buzz', 5, 40);
    num(w.bite, 'wake.bite', 2, 20);
    num(w.calm, 'wake.calm', 2, 20);
    num(w.awakeFor, 'wake.awakeFor', 3, 15);
  }

  const a = data.attacks;
  if (a !== undefined && keys(a, 'attacks', ['every', 'warn', 'slap', 'slipper', 'racket', 'racketSpeed'])) {
    num(a.every, 'attacks.every', 0.9, 5);
    num(a.warn, 'attacks.warn', 0.6, 1.6);
    for (const k of ['slap', 'slipper', 'racket']) num(a[k], `attacks.${k}`, 0, 10, true);
    num(a.racketSpeed, 'attacks.racketSpeed', 120, 300);
    if (a.slap === 0 && a.slipper === 0 && a.racket === 0) say('attacks', 'at least one of slap, slipper, racket must be above 0');
  }

  const types = new Set();
  if (list(data.twists, 'twists', 1, 3))
    data.twists.forEach((t, i) => {
      const at = `twists[${i}]`;
      if (!isObj(t)) return say(at, 'must be an object');
      if (!Object.hasOwn(TWISTS, t.type)) return say(`${at}.type`, `must be one of ${Object.keys(TWISTS).join(', ')}; got ${JSON.stringify(t.type)}`);
      if (types.has(t.type)) say(`${at}.type`, `"${t.type}" is listed twice`);
      types.add(t.type);
      const params = TWISTS[t.type];
      keys(t, at, ['type', ...Object.keys(params)]);
      for (const [k, [min, max]] of Object.entries(params)) num(t[k], `${at}.${k}`, min, max);
    });
  if (types.has('foot-hide') && !spots.has('foot')) say('twists', '"foot-hide" needs a "foot" entry in skin');
  if (types.has('snore') && isObj(s) && s.pose === 'covered') say('twists', '"snore" needs a sleeper with the "open" pose');

  const r = data.room;
  if (r !== undefined && keys(r, 'room', ['wall', 'floor', 'props'])) {
    color(r.wall, 'room.wall');
    color(r.floor, 'room.floor');
    const slots = new Set();
    if (list(r.props, 'room.props', 1, 4))
      r.props.forEach((p, i) => {
        const at = `room.props[${i}]`;
        if (!keys(p, at, ['slot', 'kind'])) return;
        one(p.slot, `${at}.slot`, [...WALL_SLOTS, ...FLOOR_SLOTS]);
        if (WALL_SLOTS.includes(p.slot)) one(p.kind, `${at}.kind`, WALL_PROPS);
        else if (FLOOR_SLOTS.includes(p.slot)) one(p.kind, `${at}.kind`, FLOOR_PROPS);
        if (slots.has(p.slot)) say(`${at}.slot`, `"${p.slot}" is used twice`);
        slots.add(p.slot);
      });
    if (types.has('fan') && slots.has('floor-right')) say('room.props', 'leave "floor-right" empty: the fan stands there');
  }

  const t = data.talk;
  if (t !== undefined && keys(t, 'talk', ['asleep', 'restless', 'awake', 'win', 'lose'])) {
    for (const k of ['asleep', 'restless', 'awake'])
      if (list(t[k], `talk.${k}`, 1, 6)) t[k].forEach((l, i) => text(l, `talk.${k}[${i}]`, 14, 36));
    text(t.win, 'talk.win', 14, 36);
    text(t.lose, 'talk.lose', 14, 36);
  }
  return bad;
}

/**
 * Check levels/index.json.
 * @param {unknown} data
 * @returns {string[]}
 */
export function checkIndex(data) {
  if (!isObj(data) || !Array.isArray(data.levels)) return ['index: must be an object with a "levels" list'];
  if (data.levels.length === 0) return ['levels: must list at least one level'];
  const bad = [];
  const seen = new Set();
  data.levels.forEach((e, i) => {
    const p = checkIndexEntry(e);
    if (p) bad.push(`levels[${i}]: ${p}`);
    else if (seen.has(e.id)) bad.push(`levels[${i}]: "${e.id}" is listed twice`);
    else seen.add(e.id);
  });
  return bad;
}

/** @param {any} e @returns {string | null} */
export function checkIndexEntry(e) {
  if (!isObj(e)) return 'must be an object with id, name and icon';
  if (typeof e.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id) || e.id === 'index') return 'id is not valid';
  if (!isObj(e.name)) return 'name needs zh and en text';
  for (const [k, max] of [['zh', 10], ['en', 24]])
    if (typeof e.name[k] !== 'string' || !e.name[k].trim() || chars(e.name[k]) > max) return `name.${k} must be 1 to ${max} characters`;
  if (!ICONS.includes(e.icon)) return `icon must be one of ${ICONS.join(', ')}`;
  return null;
}
