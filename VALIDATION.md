# Validation

The builder's own record for the committed `dist/`. It is not an independent certification.

## Scope and assumptions

- Reviewed: first screen, play, pause, win and all five ways to lose (each ending triggered and looked at), a broken level, a missing level list. Build output in `dist/`, served under `/preview/` to test relative paths.
- "Show in-game text in Chinese and English" is read as both languages at once, with no language switch.
- "A round ends when you escape full" is read as reaching the level's `goal` mark. Leaving with more scores more.
- All levels are open from the start. Start opens the first sleeper you have not beaten.
- `levels/` at the root is the source, and the build copies it to `dist/levels/`.
- `og:image` is a relative address, because the final address is not known. Some link previews need an absolute one; set it once the site has an address.

## Commands and results

| Check | Result |
| --- | --- |
| `npm ci`, then `npm run build` | Passed: typecheck clean, `ok: 6 levels`; the output is the committed `dist/` |
| `npm test` | 14 of 14 |
| `node tools/validate-level.mjs` on each shipped level | `ok`, exit 0, six times |
| The same tool on 16 damaged files | Each problem named, exit 1 |
| `taste.mjs` on `dist/` | 16 of 16. Text over the canvas is not measured by the probe |

`npm test` includes a bot that reacts after 0.3 seconds. Rounds it won out of 40, per screen shape (390x844, 360x640, 1440x900, 844x390):

| Level | Won | Average round |
| --- | --- | --- |
| snoring-uncle | 40, 40, 40, 40 | 9 to 10 s |
| blanket-kid | 40, 40, 40, 40 | 15 to 17 s |
| pretend-gamer | 36, 36, 36, 36 | 21 to 25 s |
| cat-keeper | 32, 31, 39, 40 | 23 to 26 s |
| ready-grandpa | 40, 40, 40, 40 | 21 to 23 s |
| light-sleeper-mom | 13, 15, 14, 15 | 22 to 27 s |

The bot leaves as soon as it may, so people take longer. It finds the grandpa easier than the gamer and the cat, because it never strays into the smoke.

### Browser run on the committed build

Playwright 1.64.1 with its headless Chromium, real mouse, touch and key events, `dist/` served under `/preview/`. 35 of 35 checks passed, with no page errors. The same script failed all 28 checks it then had on the build before this revision.

| Checks | What | Result |
| --- | --- | --- |
| 6 | Pause dialog at 320x568, 360x640, 390x844, 667x375, 844x390, 1440x900: Fly, Drink and Fly softly explained in both languages, no overflow, no scrolling, the full Chinese font not fetched | Passed |
| 2 | 390x844 and 1440x900: all six level files answer 503, Start, Try again while the list also fails (error stays), then everything recovers: Try again enables Start and all cards, and Start opens a round | Passed |
| 21 | A finger held for 3 s on the center of a ring: all 19 rings of the six levels at 390x844, and the kid's foot at 360x640 and 844x390 | Belly 6 to 18% each; 0% before |
| 2 | A whole round by touch (390x844, with a wobbling finger) and by mouse (1280x800): drink, let go, drink again, leave, win | Passed |
| 1 | A finger that never moves on the kid's foot: drinking stops when the foot hides and goes on when it returns | Passed |
| 3 | Keyboard, mute, pause, one audio context and only after the first click, only `levels/index.json` read at first; a broken level is skipped; pausing with a finger down | Passed |

### Browser run on the first version

These ran before this revision. The items not repeated above (a full keyboard round, frames, resizing, focus loss, the ten sizes of the first screen and bar) were not run again; the code behind them did not change.

Playwright 1.64.1 with its headless Chromium. Input was sent as real mouse, touch and key events. The scripts lived in a scratch folder and are not part of the delivery.

1. Mouse, 1280x800: Start, drink, bank, new best shown, best still there after a reload. The first screen requested only `levels/index.json`. No request left the site. No console errors.
2. Touch, 390x844: a full round with one finger, then the next sleeper. The page did not scroll.
3. Keyboard, 1280x800: Tab to Start, a full round with arrows, Shift and Space, focus lands on "Next sleeper". This ran on an unminified build of the same source that let the script read positions.
4. No audio context exists before the first click. Mute, pause, resume, pause on lost focus, restart, and a resize during play.
5. A level that breaks a rule and one that is not JSON are skipped, and the next good one opens. A missing level list shows an error, and Try again recovers.
6. Plays inside a full-window frame, and inside a sandboxed frame without storage when the host allows cross-origin reads.
7. Nothing on the first screen or in the bar is cut off or overlaps at 320x568, 360x640, 390x844, 568x320, 667x375, 844x390, 768x1024, 1024x768, 1440x900 and 2560x1080.

Every level, the endings, pause and the error states were also looked at in screenshots at phone and desktop sizes.

### Speed

Game rules and drawing calls take about 0.6 ms of script per frame. The test machine has no graphics card, so Chromium painted on the processor, in the heaviest level with the sleeper awake: 61 frames a second at 390x844, 35 at the same size with double pixel density, 43 at 1440x900. Devices with a graphics chip should do better, but none was measured. A device that keeps missing frames gets a lower drawing resolution automatically.

## Better Interface review

| Domain | Status | Checked |
| --- | --- | --- |
| Accessibility | Checked | Native buttons, headings and dialogs; names on icon buttons; keyboard path; focus ring seen in the pause dialog; focus moves into dialogs; targets of 44px or more; reduced-motion rules read in source; live text for hint and wake state |
| Layout | Checked | The ten sizes above; safe areas in source; scrolling card list with a visible cut-off row |
| Writing | Checked | Verb buttons, one name per action, errors with a next step, both languages on every line |
| Typography | Checked | Four sizes and three weights on the first screen, tabular figures, wrapping at 320 and 360 |
| Colors | Checked | Contrast computed from the token pairs, listed in `DESIGN.md`; text on the canvas judged by eye only |
| UI | Checked | Hover, press, focus and disabled states in source; press scale 0.96; named transitions only |

### Found by a reviewer after the first version, all reproduced and fixed

| Severity | Where | Problem | Fix |
| --- | --- | --- | --- |
| High | `src/ui/App.tsx:319` | The three control instructions in the pause dialog were English only | Both languages, one per line. Their three new characters were added to the small Chinese font |
| Medium | `src/ui/App.tsx:97` | Try again left Start and every card disabled after a passing load failure | Reloading the list clears the skipped levels; opening one checks its file again. The message no longer says to reload the page |
| Medium | `src/game/engine.ts:285` | A finger held on a ring aimed 58px above it and never drank | A held finger on a visible ring aims at the ring, also when the skin moves under it |

The longer pause dialog no longer fitted at 320x568 and 844x390, so its rows are tighter on small screens (end of `src/styles.css`).

### Findings of the first version, all fixed

| Severity | Where | Problem | Fix |
| --- | --- | --- | --- |
| High | `src/styles.css:315` | The wide first screen used grid areas that are not rectangles, so its parts piled up | Two plain columns, with mute placed over the scene |
| High | `src/styles.css:565` | On phones held sideways the hint shrank to one word a line and the bar covered 40% of the height | The hint hangs below the bar as a tab |
| Medium | `src/styles.css:369` | Start was cut off at 568x320 | Smaller sentence and tighter gaps on short screens |
| Medium | `src/styles.css:194` | The last row of cards was cut off at 320x568 with no way to scroll | The list shrinks to fit and scrolls |
| Medium | `src/styles.css:498` | The goal mark had 1.84:1 contrast on the pink fill | Dark outline around the mark |
| Medium | `src/game/engine.ts:785` | The pointer is hidden in play, so a slow, full mosquito seemed to ignore the mouse | A small ring marks where it is heading |
| Medium | `src/game/engine.ts:572` | On phones the closing shot put the splat behind the bar | The camera aims between the bar and the dialog |
| Medium | `src/game/engine.ts:675` | The night tint was repainted as a large gradient every frame, half of the painting time | Painted once at low resolution and stretched |
| Low | `src/game/art-room.ts:429` | Losing to the cat showed an empty wall | The camera finds the cat, still chewing |
| Low | `src/styles.css:657` | Two-language buttons broke in the middle of a phrase | Lines break between the languages |
| Low | `src/game/engine.ts:477` | Sleeping letters floated over a sleeper who was awake | Cleared on waking |

## Not checked

- Safari, Firefox, and any physical phone or tablet.
- A screen reader session, forced colors, and browser zoom at 200%.
- With reduced motion set, only the first screen and one losing round were viewed.
- Sound was made and played without errors, but nobody listened to it.
- Whether people find the difficulty right. Only bots have played full sets of rounds.

## Completion

Complete for the stated scope, with the limits listed above.
