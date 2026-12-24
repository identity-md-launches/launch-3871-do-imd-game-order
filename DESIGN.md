# Design

What is built, where it lives, and what to reuse. Values are taken from the source.

## Overview

A comic about one bad night in a hotel. The room is a flat cartoon with thick ink outlines, drawn in code on one full-window canvas. The interface around it is quiet: solid plum panels, cream text, one yellow action. The joke belongs to the sleeper's face, so the interface never competes with it.

System rules:

- The room fills the window. Panels are solid and sit at its edges.
- One filled yellow button per view.
- Every line of game text appears in Chinese and English, through `Bi` in `src/ui/copy.tsx`.
- State is never shown by color alone: the wake meter also changes its icon and its word.

## Colors

Interface tokens are CSS custom properties at the top of `src/styles.css`. Components use the roles, never the primitives.

| Role | Value | Job |
| --- | --- | --- |
| `--bg` | `#140c2c` | Behind the canvas |
| `--surface` | `#1f1442` | Heads-up bar, title panel, dialogs, intro card |
| `--control` | `#2f2160` | Cards, secondary and icon buttons |
| `--control-hover` | `#43317f` | Their hover state; the warm part of the sweetness badge |
| `--control-edge` | `#140c2c` | Lower lip of secondary buttons |
| `--track` | `#140c2c` | Meter background |
| `--text` | `#fff6e0` | Main text |
| `--text-soft` | `#cfc4ee` | Second language, captions |
| `--action`, `--action-edge`, `--on-action` | `#ffd23f`, `#d99b12`, `#140c2c` | The one primary button; also goal marks and best scores |
| `--focus` | `#fff6e0` | Focus ring |
| `--belly` | `#ff6f8c` | Belly meter |
| `--wake` | `#ff8a3d` | Wake meter |

The canvas shares the same meanings: orange (`#ff8a3d`) is danger, pink is blood, yellow is go. Its ink is `INK` (`#1c1236`) in `src/game/pen.ts`. Wall, floor, skin, hair, pyjama and blanket colors come from the level file; `light()` and `dark()` in `pen.ts` derive the shades.

Contrast computed from the declared pairs: text on surface 15.77, text on control 12.94, text on hovered control 9.83, soft text on surface 10.33, soft text on control 8.48, yellow on control 9.65, button text on yellow 13.0, wake on track 8.0, belly on track 7.07. The yellow goal mark on the pink fill is only 1.84, so the mark has a dark outline.

## Typography

| Face | File | Use |
| --- | --- | --- |
| Grandstander, variable | `src/assets/fonts/grandstander.woff2` | Latin text and numbers |
| ZCOOL KuaiLe, small set | `src/assets/fonts/kuaile-set.woff2` | The Chinese characters in the shipped game |
| ZCOOL KuaiLe, full | `src/assets/fonts/kuaile-full.woff2` | Loaded only when a new level uses a character missing from the small set |

Both are under the SIL Open Font License (`public/font-licenses.txt`). System Chinese fonts follow as fallbacks. KuaiLe has one weight, so Chinese hierarchy comes from size.

| Token | Size | Use |
| --- | --- | --- |
| `--size-s` | 14px | Captions, meter labels, hint |
| `--size-m` | 16px | Body, cards, buttons |
| `--size-l` | 20px | Start, score, clock, Chinese title |
| `--size-xl` | 28px | Dialog headings and totals |
| `--size-hero` | 36px; 52px on wide screens and tablets; 32px on phones held sideways | The title |

Weights: 500 body, 700 labels and buttons, 800 title, headings and big numbers. Body line height is 1.4, headings 1 to 1.2. Changing numbers use `.num` (tabular figures). Canvas text uses the `FONT` constant and is sized in CSS pixels, so bubbles stay 14 to 20px on every screen.

## Layout

Side padding is `--pad` (16px, 32px on tablets). Gaps are 8px within a group and 12 to 20px between groups. Safe-area insets are added at every screen edge.

First screen (`.title`, a CSS grid):

| Condition | Arrangement |
| --- | --- |
| Default, from 320px | Title over the scene, then a panel with the sentence, Start and two columns of cards |
| At least 640px wide and taller than wide | The same, with three columns of cards |
| Wider than tall, over 520px high | A panel on the left with everything, the scene on the right |
| At most 520px high, at least 560px wide | Three columns: title and Start, scene, one column of cards |

The card list scrolls inside itself when it is longer than its space, and the cut-off row shows there is more. The page never scrolls.

In play, `.hud` is a three-row bar on narrow screens and one row from 740px or on short screens. Between those widths and 1100px the hint hangs below the bar as a tab. `HudBar` reports its height to the engine, and `makeLayout` in `src/game/layout.ts` keeps the room's window, props and flight area below it.

The room has the shape of the screen. `makeLayout` returns a tall arrangement (below 0.85 width to height) or a wide one; both place the bed, window, props, fan, coil and cat. Nothing is cropped.

Touch: the mosquito flies 58px above the finger so it stays visible. A held finger inside a visible bite ring aims at the ring itself, and stays on it until it is dragged 92 world units away (`ringAt` in `src/game/sim.ts`, `aimFinger` in `src/game/engine.ts`).

## Elevation & Depth

Flat. Panels are separated by tone. Buttons have a solid inner lower lip (`inset 0 -4px 0`) in place of a shadow. Pause dims the room with a 55% plum backdrop; results leave it clear so the ending stays visible. On the canvas depth comes from a night tint with moonlight and a lamp that turns on when the sleeper wakes.

## Shapes

Radii: `--radius-s` 10px for cards and icon buttons, `--radius-m` 16px for buttons and small panels, `--radius-l` 24px for dialogs and the title panel. Drawn shapes use round joins and a 6 to 8 unit outline.

## Components

| Component | Source | Notes |
| --- | --- | --- |
| Button | `.btn`, `.btn-main`, `.btn-start` in `src/styles.css` | 48px high or more. States: hover, pressed (scale 0.96), focus ring, disabled |
| Icon button | `.icon-btn` | 44px square with an `aria-label`; mute uses `aria-pressed` |
| Level card | `.card` in `src/ui/App.tsx` | Starts that level. Shows the best score, or "Broken file" when skipped |
| Meter | `.gauge` and `.track` in `src/ui/HudBar.tsx` | `role="meter"`. The fill reads `--v` from 0 to 1 |
| Dialog | `Sheet` in `src/ui/App.tsx` | Native `<dialog>`: traps focus, Escape resumes or leaves, the main button gets focus. `side` puts it away from the ending |
| Dialog row | `Row` in `src/ui/App.tsx`, `.keys` and `.sums` in `src/styles.css` | Label at the start, value at the end. A value in two languages goes on two lines, and so does its label, so each language shares a line. At most 520px high or under 360px wide, `.keys` drops to `--size-s` so all buttons stay in view |
| Two-language text | `Bi` in `src/ui/copy.tsx` | Tags each language for screen readers. `stack` puts them on two lines |
| Icons | `src/ui/icons.tsx` | 24px grid, 2.2 stroke, `currentColor` |
| Drawing helpers | `src/game/pen.ts` | `blob`, `box`, `oval`, `line` with `ink` for fill and outline |

Motion: button and card feedback takes 0.12s, the intro card 0.3s. With reduced motion set, button movement, screen shake, flashes, the closing zoom and the spinning fan stop, and the title scene holds still apart from breathing.

## Do's and Don'ts

- Use the role tokens. Add a role before using a primitive directly.
- Keep one `.btn-main` per view.
- Keep orange for danger in the room and in the bar.
- Give every new line both languages and check it at 360px.
- Do not put a border and a shadow on the same panel, and do not put cards inside cards.
- Do not cover the room during play. Put new information in the bar or in the hint.

To add another panel or page: start from `Sheet`, use an `h2`, body text at `--size-m`, a `dl.sums` for numbers, and an `.actions` row with one `.btn-main`.
