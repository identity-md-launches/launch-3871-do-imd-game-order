# I Am That Mosquito 我就是那只蚊子

It is 3 a.m. in a dark hotel room and you are the mosquito. Land on bare skin, hold to drink, and slip out of the window before you get swatted.

Six sleepers, each with one twist: a snoring uncle, a kid under a blanket, a gamer who is not really asleep, a cat keeper, a grandpa with a fan and a mosquito coil, and a mom who hears everything.

![The mosquito dodges a giant slap](public/cover.webp)

## How to play

| Do this | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Fly | Move | Drag one finger; the mosquito stays above it, except on a pink ring | Arrow keys or WASD |
| Drink | Hold the button on a pink ring | Rest the finger on a pink ring | Hold Space or Enter on a pink ring |
| Stop drinking | Let go | Lift or drag away | Let go |
| Fly softly | Move a little at a time | Move slowly | Hold Shift |
| Pause | Pause button | Pause button | P or Escape |
| Restart | Pause, then Restart | Pause, then Restart | R |
| Mute | Speaker button | Speaker button | M |

- **Win:** fill the belly past the yellow mark, then fly to the window.
- **Lose:** get hit by a hand, a slipper, a racket or the cat, or pass out in the smoke. The meal is lost.
- **Score:** each percent of belly is worth 10 points, times the sweetness of the blood. Buzz by the ear until the ring closes to make it sweeter, up to ×4. It cools down again. Dodges, leaving early and waking nobody add points.
- **The choice:** a full belly scores more, but it makes you slow and clumsy.
- **Wake meter:** biting and buzzing raise it. Staying away lowers it, and sitting still on something dark lowers it faster. While the sleeper is awake, a shadow shows where the next hit lands.
- **Dawn:** at 6:00 the alarm rings and the sleeper stays up.

Best scores and the mute setting stay in this browser. If the browser blocks storage, they last until the page closes.

## Run it

Needs Node 22 or later.

```sh
npm ci            # install
npm run dev       # develop, with levels served from levels/
npm run build     # typecheck, check every level, write dist/
npm run preview   # serve dist/ at http://127.0.0.1:4173
npm test          # bots play every level; the validator is tested
```

`dist/` is the finished site and is committed. It uses relative paths, so any static host or subfolder works. It has to be served over HTTP; opening `dist/index.html` from the disk does not work, because browsers block module scripts and level files there. Rebuild and commit `dist/` after any change to `src/`, `levels/`, `public/` or `index.html`.

If you frame the game with `sandbox` and without `allow-same-origin`, the host must send `Access-Control-Allow-Origin: *`.

## Add a level

A level is one JSON file. [LEVELS.md](LEVELS.md) explains every field and has a complete example.

```sh
node tools/validate-level.mjs levels/snoring-uncle.json
```

## Where things are

| Path | What |
| --- | --- |
| `levels/` | One file per level, and `index.json` with their order |
| `tools/level-rules.mjs` | The level checks shared by the game and the validator |
| `src/game/sim.ts` | All game rules, with no drawing or browser code |
| `src/game/layout.ts` | Where the bed, window and props go on each screen shape |
| `src/game/engine.ts` | Loop, input, camera, effects |
| `src/game/art-*.ts`, `pen.ts` | The drawings |
| `src/game/audio.ts` | Every sound, made from oscillators and noise |
| `src/ui/` | First screen, bar, dialogs, all interface text |
| `DESIGN.md` | Colors, type, layout and components |
| `VALIDATION.md` | What was checked, what was fixed, and what was not checked |

## Checks

The last run against the committed `dist/`:

| Command | Result |
| --- | --- |
| `npm run build` (runs `tsc --noEmit` and the level checks first) | Passed, 6 levels |
| `npm test` | 14 of 14 passed |
| Browser run in Chromium with real mouse, touch and key input | 35 of 35 passed |
| Design probe `taste.mjs` at 320, 390 and 1440 wide | 16 of 16 passed |

Not checked: Safari, Firefox, a physical phone, and a screen reader. [VALIDATION.md](VALIDATION.md) has the details.

## License

Code, art, sounds and levels: [MIT](LICENSE). The two bundled typefaces, Grandstander and ZCOOL KuaiLe, are under the SIL Open Font License 1.1; see `public/font-licenses.txt`.
