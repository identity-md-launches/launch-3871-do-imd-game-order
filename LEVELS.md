# Levels

A level is one sleeper in one room. Levels are data: you can add one without touching any code.

- `levels/<id>.json` holds one level.
- `levels/index.json` lists the levels in playing order. The first screen reads only this list.
- `tools/validate-level.mjs` checks one level file with plain Node.

```sh
node tools/validate-level.mjs levels/snoring-uncle.json
```

It prints `ok` and exits with 0, or it names every problem and exits with 1. The game runs the same checks (`tools/level-rules.mjs`) when a level is opened. A level that fails is skipped, its card is switched off, and the next good level starts instead.

## Add a level

1. Copy an existing file to `levels/<id>.json` and set `id` to the same `<id>`.
2. Change the values, using the tables below.
3. Run `node tools/validate-level.mjs levels/<id>.json` until it prints `ok`.
4. Add an entry to `levels/index.json` where it belongs in the order.
5. Run `npm run build`, which copies `levels/` into `dist/levels/`. Without a build, copy both files into `dist/levels/` by hand; nothing else changes.
6. Run `npm test`. A bot plays the level on four screen sizes and fails if it cannot be won.

## The list: levels/index.json

```json
{
  "levels": [
    { "id": "snoring-uncle", "icon": "snore", "name": { "zh": "打呼噜的大叔", "en": "Snoring Uncle" } }
  ]
}
```

| Field | Allowed |
| --- | --- |
| `id` | The file name without `.json`. Each id once. |
| `icon` | `snore`, `foot`, `phone`, `cat`, `fan`, `ear` or `moon` |
| `name` | The same two names as in the level file |

## The level file

Every field is required. A field that is not in these tables is an error. Text is always a pair, `{ "zh": "…", "en": "…" }`, on one line, without `<` or `>`. Colors are `#` and six hex digits.

### Top level

| Field | Allowed | What it does |
| --- | --- | --- |
| `id` | 1 to 40 lowercase letters, digits and single hyphens; not `index` | Must match the file name |
| `name` | zh up to 10 characters, en up to 24 | The sleeper's name |
| `note` | zh up to 28, en up to 70 | One sentence about the twist, shown when the round starts |
| `difficulty` | whole number, 1 to 6 | For sorting and for people reading the file; it changes nothing in play |
| `goal` | whole number, 40 to 90 | Percent of belly needed before the window counts as an escape |
| `dawn` | whole number, 40 to 240 | Seconds from 3:00 until the alarm at 6:00. After that the sleeper stays awake. Every second left when you escape is worth 5 points |

### sleeper

| Field | Allowed | What it does |
| --- | --- | --- |
| `pose` | `open`, `covered` | `covered` hides the whole body until the sleeper wakes; then `skin` may only list `foot` |
| `build` | `small`, `medium`, `big` | Head and belly size |
| `skin` | color | Skin |
| `hair` | `bald`, `short`, `messy`, `spiky`, `bun`, `curlers`, `long`, `silver` | Hair style |
| `hairColor` | color | Hair, brows, moustache and beard |
| `top` | color | Pyjamas and the sleeve of the slapping hand |
| `blanket` | color | Blanket |
| `voice` | 0.5 to 2 | Pitch of the mumbling. Low is deep |
| `extras` | list of 0 to 4: `moustache`, `stubble`, `beard`, `glasses`, `headset`, `nightcap`, `freckles`, `bags`, `snot-bubble` | Face details |

### skin

A list of 1 to 6 places to bite. Each place once.

| Field | Allowed | What it does |
| --- | --- | --- |
| `at` | `forehead`, `cheek`, `nose`, `arm`, `belly`, `foot` | Where |
| `flow` | 0.5 to 2 | Drinking speed. 1 fills 5.6% of the belly each second |
| `alarm` | 0.3 to 3 | How much louder a bite here is |

### wake

The wake meter runs from 0 to 100. From 50 the sleeper stirs and may slap the itch. At 100 the sleeper wakes and attacks, and goes back to sleep below 45.

| Field | Allowed | What it does |
| --- | --- | --- |
| `start` | 0 to 60 | Meter at the start |
| `buzz` | 5 to 40 | Added by each finished buzz at the ear |
| `bite` | 2 to 20 | Added per second of drinking, times `alarm` |
| `calm` | 2 to 20 | Speed of calming down. Hiding uses 1.6 times this, staying far away about half |
| `awakeFor` | 3 to 15 | Seconds awake if nothing else happens. Hiding shortens it, staying in sight doubles it |

### attacks

Used while the sleeper is awake.

| Field | Allowed | What it does |
| --- | --- | --- |
| `every` | 0.9 to 5 | Seconds between attacks. This shrinks by up to 30% towards dawn |
| `warn` | 0.6 to 1.6 | Seconds the shadow shows before a hit |
| `slap`, `slipper`, `racket` | whole numbers, 0 to 10 | How often each one is chosen. At least one must be above 0 |
| `racketSpeed` | 120 to 300 | Chasing speed. A light mosquito flies at 580, a full one at 250. Required even if `racket` is 0 |

### room

| Field | Allowed | What it does |
| --- | --- | --- |
| `wall`, `floor` | color | Mid or dark tones keep the night look and make the hero easy to see |
| `props` | list of 1 to 4 `{ "slot", "kind" }` | Dark things to hide on. Each slot once |

| Slot | Kinds |
| --- | --- |
| `wall-left`, `wall-mid` | `painting`, `tv`, `coat`, `speaker` |
| `floor-left`, `floor-right` | `suitcase`, `minibar`, `armchair`, `boots` |

The game places the slots, the bed and the window for tall and wide screens, so a level never needs coordinates.

### twists

A list of 1 to 3. Each type once. Give every parameter of the type.

| `type` | Parameters | What it does |
| --- | --- | --- |
| `snore` | `power` 60 to 420, `inhale` 1 to 4, `exhale` 1 to 4 | Breath pulls you in, then blows you away. The last two are seconds. Needs the `open` pose |
| `foot-hide` | `out` 2 to 10, `in` 1 to 5 | The foot comes out and goes back, in seconds. Needs `foot` in `skin` |
| `faker` | `every` 3 to 12, `look` 0.8 to 4 | Peeks with one eye. Moving in sight fills the wake meter |
| `cat` | `speed` 80 to 400, `every` 2 to 8, `reach` 250 to 900 | A cat follows you and pounces, up to `reach` above the floor |
| `fan` | `power` 60 to 400, `period` 3 to 12 | A swinging fan pushes you. It stands on `floor-right`, so leave that slot empty |
| `coil` | `puffs` 0.5 to 3, `dizzy` 2 to 8 | Smoke puffs per second, and the seconds in smoke before you pass out |
| `keen-ears` | `range` 300 to 2400, `gain` 5 to 60 | Fast flight within `range` fills the meter by up to `gain` a second |

### talk

| Field | Allowed | When |
| --- | --- | --- |
| `asleep`, `restless`, `awake` | lists of 1 to 6 lines; zh up to 14 characters, en up to 36 | Speech bubbles in each state |
| `win` | one line, same limits | The sleeper's last word when you escape |
| `lose` | one line, same limits | The sleeper's last word when you do not |

Keep it original and suitable for all ages: no real people, brands or characters.

## A complete example

This file passes the checks. Save it as `levels/night-guard.json`.

<!-- example:start -->
```json
{
  "id": "night-guard",
  "name": { "zh": "下夜班的保安", "en": "Off-duty Guard" },
  "note": { "zh": "他打呼噜，还会偷看。", "en": "He snores, and he peeks." },
  "difficulty": 4,
  "goal": 60,
  "dawn": 110,
  "sleeper": {
    "pose": "open",
    "build": "big",
    "skin": "#d79a6e",
    "hair": "short",
    "hairColor": "#33261f",
    "top": "#5470b8",
    "blanket": "#8a6d3b",
    "voice": 0.75,
    "extras": ["stubble", "nightcap"]
  },
  "skin": [
    { "at": "arm", "flow": 1, "alarm": 0.9 },
    { "at": "nose", "flow": 1.6, "alarm": 1.6 },
    { "at": "foot", "flow": 0.9, "alarm": 0.6 }
  ],
  "wake": { "start": 10, "buzz": 14, "bite": 9, "calm": 8.5, "awakeFor": 5.5 },
  "attacks": { "every": 2.2, "warn": 0.95, "slap": 5, "slipper": 2, "racket": 1, "racketSpeed": 175 },
  "room": {
    "wall": "#3d4f7a",
    "floor": "#4a3b57",
    "props": [
      { "slot": "wall-left", "kind": "coat" },
      { "slot": "wall-mid", "kind": "tv" },
      { "slot": "floor-left", "kind": "boots" }
    ]
  },
  "twists": [
    { "type": "snore", "power": 150, "inhale": 1.8, "exhale": 1.6 },
    { "type": "faker", "every": 7, "look": 1.4 }
  ],
  "talk": {
    "asleep": [{ "zh": "请出示房卡……", "en": "Room card, please…" }],
    "restless": [{ "zh": "谁在走廊？", "en": "Who is in the corridor?" }],
    "awake": [{ "zh": "站住！别飞！", "en": "Halt! No flying!" }],
    "win": { "zh": "居然让它跑了。", "en": "It got past me." },
    "lose": { "zh": "抓到一个。", "en": "Caught one." }
  }
}
```
<!-- example:end -->

Its entry in `levels/index.json`:

```json
{ "id": "night-guard", "icon": "moon", "name": { "zh": "下夜班的保安", "en": "Off-duty Guard" } }
```
