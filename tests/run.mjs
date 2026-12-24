// Plays every level with a simple bot, checks the rules, and checks the level validator.
// Run with: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeLayout } from '../src/game/layout.ts';
import { Sim } from '../src/game/sim.ts';
import { checkIndex, checkLevel } from '../tools/level-rules.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (id) => JSON.parse(readFileSync(join(root, 'levels', `${id}.json`), 'utf8'));
const index = read('index');
const DT = 1 / 60;

const rngFrom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A cautious player: reacts late, drinks, hides when it gets loud, then leaves. */
function play(level, layout, seed, { buzz = 0, fill = level.goal / 100 + 0.02, react = 0.3 } = {}) {
  const sim = new Sim(level, layout, rngFrom(seed));
  const input = { kind: 'pointer', x: sim.x, y: sim.y, dx: 0, dy: 0, hold: false, touch: false };
  const spots = [...level.skin].sort((a, b) => b.flow / b.alarm - a.flow / a.alarm);
  let resting = false;
  let safe = null;
  while (sim.state === 'play' && sim.t < level.dawn + 25) {
    let goal = null;
    let hold = false;
    // 1. get out of the way of anything seen for longer than the reaction time
    for (const a of sim.attacks) {
      if (a.t < react) continue;
      if (a.kind === 'slap' && a.t < a.warn && Math.hypot(sim.x - a.x, sim.y - a.y) < a.r + 60) goal = away(sim, a.x, a.y);
      if (a.kind === 'slipper') {
        const px = sim.x - a.x;
        const py = sim.y - a.y;
        const along = px * a.dx + py * a.dy;
        const side = px * -a.dy + py * a.dx;
        if (along > -60 && Math.abs(side) < 110) {
          const s = side >= 0 ? 1 : -1;
          goal = keepIn(sim, sim.x - a.dy * s * 260, sim.y + a.dx * s * 260);
        }
      }
      if (a.kind === 'racket' && Math.hypot(sim.x - a.x, sim.y - a.y) < 260) goal = away(sim, a.x, a.y);
    }
    const c = sim.cat;
    if (c && ((c.state === 'crouch' && c.t > react) || c.state === 'leap') && Math.hypot(sim.x - c.tx, sim.y - c.ty) < 170) goal = away(sim, c.tx, c.ty);
    // 2. otherwise follow the plan
    if (!goal) {
      if (sim.phase === 'awake' || sim.wake > 66) resting = true;
      if (resting && sim.phase !== 'awake' && sim.wake < 20) resting = false;
      const full = sim.belly >= fill;
      if (full) goal = layout.window;
      else if (resting) {
        safe ??= nearestProp(sim);
        goal = safe;
      } else {
        safe = null;
        if (sim.mult < 1 + buzz) goal = sim.ear();
        else {
          const s = spots.find((k) => sim.canBite(k.at));
          if (s) {
            goal = sim.spotAt(s.at);
            hold = Math.hypot(sim.x - goal.x, sim.y - goal.y) < 40;
          } else goal = { x: layout.W * 0.6, y: layout.H * 0.4 };
        }
      }
    }
    // hold still while someone is looking; fly softly near keen ears
    if (sim.peek === 'look' && !hold && sim.phase !== 'awake') goal = { x: sim.x, y: sim.y };
    let gx = goal.x;
    let gy = goal.y;
    if (sim.twist('keen-ears') && sim.phase !== 'awake') {
      const d = Math.hypot(gx - sim.x, gy - sim.y);
      if (d > 28) {
        gx = sim.x + ((gx - sim.x) / d) * 28;
        gy = sim.y + ((gy - sim.y) / d) * 28;
      }
    }
    input.x = gx;
    input.y = gy;
    input.hold = hold;
    sim.step(DT, input);
    sim.events.length = 0;
    assert.ok(Number.isFinite(sim.x + sim.y + sim.wake + sim.belly + sim.meal), 'numbers stay finite');
    assert.ok(sim.x >= 0 && sim.x <= layout.W && sim.y >= 0 && sim.y <= layout.H, 'the mosquito stays in the room');
  }
  return sim;
}
const keepIn = (sim, x, y) => ({ x: Math.max(60, Math.min(sim.layout.W - 60, x)), y: Math.max(sim.layout.top + 60, Math.min(sim.layout.H - 60, y)) });
function away(sim, x, y) {
  let dx = sim.x - x;
  let dy = sim.y - y;
  const d = Math.hypot(dx, dy);
  if (d < 5) [dx, dy] = [0.6, -0.8];
  else [dx, dy] = [dx / d, dy / d];
  const p = keepIn(sim, sim.x + dx * 260, sim.y + dy * 260);
  // cornered: slide along the wall instead
  if (Math.hypot(p.x - sim.x, p.y - sim.y) < 90) return keepIn(sim, sim.x - dy * 260, sim.y + dx * 260);
  return p;
}
function nearestProp(sim) {
  const c = sim.level.room.props.map((p) => sim.layout.slots[p.slot]);
  return c.sort((a, b) => Math.hypot(a.x - sim.x, a.y - sim.y) - Math.hypot(b.x - sim.x, b.y - sim.y))[0];
}

let count = 0;
const test = (name, fn) => {
  const note = fn();
  count++;
  console.log(`ok ${count} ${name}${note ? ` (${note})` : ''}`);
};

const screens = { phone: makeLayout(390, 844, 112), small: makeLayout(360, 640, 112), desktop: makeLayout(1440, 900, 84), phoneFlat: makeLayout(844, 390, 60) };

test('levels/index.json and every level pass the checks', () => {
  assert.deepEqual(checkIndex(index), []);
  for (const e of index.levels) assert.deepEqual(checkLevel(read(e.id), e.id), []);
  return `${index.levels.length} levels`;
});

for (const e of index.levels)
  test(`${e.id} can be won and lost`, () => {
    const level = read(e.id);
    const out = [];
    for (const [name, layout] of Object.entries(screens)) {
      let won = 0;
      let time = 0;
      const causes = {};
      const N = 40;
      for (let i = 0; i < N; i++) {
        const sim = play(level, layout, i * 7919 + 13);
        if (sim.state === 'won') {
          won++;
          time += sim.t;
        } else causes[sim.cause ?? 'none'] = (causes[sim.cause ?? 'none'] ?? 0) + 1;
      }
      assert.ok(won >= N * 0.1, `${e.id} on ${name}: only ${won} of ${N} rounds won`);
      out.push(`${name} ${won}/${N} ${won ? Math.round(time / won) : '-'}s ${Object.entries(causes).map(([k, v]) => `${k}:${v}`).join(',')}`);
    }
    // a player who never moves away from the ear must lose
    const sim = new Sim(level, screens.desktop, rngFrom(5));
    for (let i = 0; i < 60 * 260 && sim.state === 'play'; i++) {
      const p = sim.ear();
      sim.step(DT, { kind: 'pointer', x: p.x, y: p.y, dx: 0, dy: 0, hold: false, touch: false });
    }
    assert.equal(sim.state, 'dead');
    return out.join('; ');
  });

test('greed pays and slows you down', () => {
  const level = read('snoring-uncle');
  const best = (opt) => {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const s = play(level, screens.desktop, i + 500, opt);
      if (s.state === 'won') (sum += s.result().score), n++;
    }
    return { avg: Math.round(sum / Math.max(1, n)), n };
  };
  const lean = best({});
  const greedy = best({ buzz: 2, fill: 0.95 });
  assert.ok(greedy.avg > lean.avg * 1.5);
  const sim = new Sim(level, screens.desktop, rngFrom(1));
  const light = sim.maxSpeed();
  sim.belly = 1;
  assert.ok(sim.maxSpeed() < light * 0.5);
  return `lean ${lean.avg} pts, ${lean.n}/30 won; greedy ${greedy.avg} pts, ${greedy.n}/30 won`;
});

test('the window only opens for a full enough belly, and a squash banks nothing', () => {
  const level = read('snoring-uncle');
  const sim = new Sim(level, screens.phone, rngFrom(1));
  const w = screens.phone.window;
  const at = { kind: 'pointer', x: w.x, y: w.y, dx: 0, dy: 0, hold: false, touch: true };
  sim.belly = level.goal / 100 - 0.05;
  for (let i = 0; i < 180; i++) sim.step(DT, at);
  assert.equal(sim.state, 'play');
  sim.belly = level.goal / 100;
  for (let i = 0; i < 10; i++) sim.step(DT, at);
  assert.equal(sim.state, 'won');
  const lost = new Sim(level, screens.phone, rngFrom(1));
  lost.meal = 900;
  lost.die('slap');
  assert.equal(lost.result().score, 0);
});

test('hiding calms the sleeper and buzzing does the opposite', () => {
  const level = read('snoring-uncle');
  const sim = new Sim(level, screens.desktop, rngFrom(1));
  const p = screens.desktop.slots['wall-left'];
  Object.assign(sim, { x: p.x, y: p.y, wake: 45 });
  const sit = { kind: 'pointer', x: p.x, y: p.y, dx: 0, dy: 0, hold: false, touch: false };
  for (let i = 0; i < 120; i++) sim.step(DT, sit);
  assert.ok(sim.hidden && sim.wake < 25);
  const e = sim.ear();
  Object.assign(sim, { x: e.x, y: e.y });
  const before = sim.wake;
  for (let i = 0; i < 80; i++) sim.step(DT, { ...sit, x: sim.ear().x, y: sim.ear().y });
  assert.ok(sim.wake > before && sim.mult === 2);
});

test('a finger on a ring means that ring, and dragging away means leaving', () => {
  let rings = 0;
  for (const layout of [screens.phone, screens.small, screens.phoneFlat])
    for (const e of index.levels) {
      const level = read(e.id);
      for (const { at } of level.skin) {
        const sim = new Sim(level, layout, rngFrom(1));
        const f = sim.spotAt(at);
        const input = { kind: 'pointer', x: f.x, y: f.y, dx: 0, dy: 0, hold: true, touch: true };
        for (let i = 0; i < 150; i++) {
          Object.assign(input, sim.ringAt(f.x, f.y) ?? {});
          sim.step(DT, input);
        }
        assert.ok(sim.belly > 0.02, `${e.id} ${at}: belly ${sim.belly}`);
        rings++;
      }
    }
  const sim = new Sim(read('blanket-kid'), screens.phone, rngFrom(1));
  const p = sim.spotAt('foot');
  assert.ok(sim.ringAt(p.x + 57, p.y));
  assert.equal(sim.ringAt(p.x + 60, p.y), null);
  // while drinking, a wobbling finger does not let go
  sim.spot = 'foot';
  assert.ok(sim.ringAt(p.x + 90, p.y));
  assert.equal(sim.ringAt(p.x + 94, p.y), null);
  // a foot under the blanket and a full belly offer no ring
  sim.pose.foot = 0;
  assert.equal(sim.ringAt(sim.spotAt('foot').x, sim.spotAt('foot').y), null);
  sim.pose.foot = 1;
  Object.assign(sim, { spot: null, belly: 1 });
  assert.equal(sim.ringAt(p.x, p.y), null);
  return `${rings} rings`;
});

test('tools/validate-level.mjs names the problem and exits with 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'levels-'));
  const run = (name, text) => {
    const file = join(dir, `${name}.json`);
    writeFileSync(file, text);
    const r = spawnSync(process.execPath, [join(root, 'tools/validate-level.mjs'), file], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout.trim() };
  };
  const good = read('snoring-uncle');
  const change = (fn) => {
    const l = structuredClone(good);
    fn(l);
    return JSON.stringify(l);
  };
  assert.deepEqual(run('snoring-uncle', JSON.stringify(good)), { code: 0, out: 'ok' });
  const cases = [
    ['{', /not valid JSON/],
    ['[]', /must be a JSON object/],
    [change((l) => delete l.goal), /^goal: is missing/],
    [change((l) => (l.goal = 95)), /^goal: must be from 40 to 90/],
    [change((l) => (l.goal = 60.5)), /whole number/],
    [change((l) => (l.speed = 3)), /^speed: is not a known field/],
    [change((l) => (l.id = 'other')), /^id: must match the file name/],
    [change((l) => (l.sleeper.skin = 'red')), /^sleeper\.skin: must be a color/],
    [change((l) => (l.sleeper.pose = 'covered')), /covered sleeper/],
    [change((l) => (l.skin[1].at = 'belly')), /listed twice/],
    [change((l) => (l.twists = [{ type: 'laser' }])), /^twists\[0\]\.type/],
    [change((l) => (l.twists = [{ type: '__proto__' }])), /^twists\[0\]\.type/],
    [change((l) => (l.twists = [{ type: 'fan', power: 100, period: 6 }])), /fan stands there/],
    [change((l) => (l.room.props = [])), /^room\.props: must have 1 to 4/],
    [change((l) => (l.name.en = 'x'.repeat(40))), /^name\.en: must be at most 24/],
    [change((l) => (l.wake.bite = '7')), /^wake\.bite: must be a number/],
  ];
  for (const [text, want] of cases) {
    const r = run('snoring-uncle', text);
    assert.equal(r.code, 1);
    assert.match(r.out, want);
  }
  return `${cases.length} broken files refused`;
});

test('the example in LEVELS.md is a good level that can be won', () => {
  const md = readFileSync(join(root, 'LEVELS.md'), 'utf8');
  const level = JSON.parse(md.split('<!-- example:start -->')[1].split('<!-- example:end -->')[0].replace(/```(json)?/g, ''));
  assert.deepEqual(checkLevel(level, level.id), []);
  let won = 0;
  for (let i = 0; i < 20; i++) won += play(level, screens.phone, i + 90).state === 'won' ? 1 : 0;
  assert.ok(won > 2);
  return `${won}/20 won`;
});

test('dist/levels is a copy of levels', () => {
  if (!existsSync(join(root, 'dist'))) return 'no build yet';
  for (const f of readdirSync(join(root, 'levels'))) assert.equal(readFileSync(join(root, 'dist/levels', f), 'utf8'), readFileSync(join(root, 'levels', f), 'utf8'), `${f}: run npm run build`);
  return 'same files';
});

console.log(`${count} checks passed`);
