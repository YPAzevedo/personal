# goyago.dev

A personal site where every page is a game cartridge. Pick one from the box and it plays on an old CRT TV.

```sh
bun install
bun dev          # local server with hot reload
bun run debug    # the same, with the debug menu (Ctrl+K or Cmd+K)
bun run studio   # make and edit cartridges
bun test
bun run typecheck
bun run build    # static site in dist/
bun run build:debug  # static site with the debug menu, in dist-debug/
bun start        # production server
```

**To change the cartridges, use `bun run studio`. For your name, the timings and the look of the room, edit [`src/site.ts`](src/site.ts).** Nothing else needs touching.

## How it works

Built with [Effect](https://effect.website) and Effect UI (`effect/ui`), on Bun and Three.js.

```
message ─→ update ─→ Room ─→ sceneOf ─→ Scene ─→ Drawing
   ↑                                                │
   └──────────────── facts ─────────────────────────┘
```

`Room` is the only state that decides anything. The 3D room is a view of it, like the HTML is: it is handed a `Scene`, animates toward it, and reports what people did ("tapped the lamp", "turned the ring"). It never decides what that means.

## Where things are

| Where | What it holds |
| --- | --- |
| `src/site.ts` | Who you are, and how the room looks and moves |
| `src/content/shelf.json` | The cartridges and their designs. The studio writes it, and it can be edited by hand |
| `src/domain/` | Plain data and pure functions: what the room is doing, and what that looks like |
| `src/App.ts` | Messages, updates, commands and the page |
| `src/components/Reader.ts` | The text version |
| `src/preferences/` | What the browser remembers |
| `src/stage/` | The `Stage` service: the one door between the app and the 3D room |
| `src/stage/drawing/` | Three.js. `Drawing.ts` puts together one file per thing in `parts/` |
| `src/debug/` | The debug menu. Only the debug build has it |
| `src/studio/` | The cartridge studio. Only `bun run studio` has it |
| `src/main.ts` | The entry, where the browser's own services are plugged in |

Imports point one way: `domain ← services ← components ← App ← main`.

## Rules

1. If it matters after a reload, in a test or to a screen reader, it belongs in `Room`. If it is only how something moves, it belongs in a part.
2. Messages are facts in the past tense. `update` is pure; anything with an effect is a `Command`.
3. A part reads the scene and never another part. If two parts must agree, the scene says so.
4. `pinsOf` lists everything that can be pressed. Touch, mouse, keyboard and screen readers all use that one list.
5. The motion switch stops what moves by itself. What a visitor moves must still glide.
6. Shadows are kept until something moves. A part that moves anything casting a shadow calls `castMoved()` on the frame it was given.
7. What never moves goes through `fuse`, which draws everything sharing a material at once. Name what does move, and it is left alone.

## The cartridge studio

`bun run studio` opens a workbench for the labels, and the room beside it, which reloads when you save. It writes `src/content/shelf.json`.

**A label is a layer made of layers.** Each layer has a box, in percent of whatever holds it, and paints inside it knowing nothing else. A `Group` is a layer that holds layers, so a badge, a list or a whole label can go inside another and still fit. A design never names a cartridge: it says `{title}`, `accent` or `own`, and each cartridge that wears it fills those in.

The studio is built the same way:

- `tree.ts` has every edit there is: change, insert, remove and move, at a path. A cartridge, a row and a layer three groups deep all use them.
- `parts/list.ts` draws a list, and a group's layers are a list inside an entry of a list. `parts/form.ts` draws a form, and a field can hold a form.
- `fields.ts` says how each kind of thing is edited. The forms come from it.

**New kind of layer:** add it to `domain/Design.ts`. The compiler then asks how it is painted (`drawing/art/paint.ts`), how it is edited, and what a new one looks like (`studio/fields.ts`). A new picture goes in `drawing/art/scenes.js`, a new plastic in `drawing/models/shells.ts`.

## The debug menu

`bun run debug`, then Ctrl+K or Cmd+K, or the `debug` button on a phone. It goes to any view, plays any cartridge, makes rare things happen, and turns every value in `tuning` while the room runs. Changes stay in that browser until you reset them; **Copy tuning** gives you the code to paste into `src/site.ts`.

- It has its own entry, `src/debug/main.ts`, and nothing outside `src/debug/` imports that folder, so the site can't include it. `build.test.ts` checks the built files.
- **New value to tune:** add it to `domain/Tuning.ts` and `site.ts`, and read it where it matters with `tuning()`. The compiler then asks for its knob in `debug/knobs.ts`.
- **New action:** add a line to `debug/actions.ts` with the facts it reports. The app can't tell them from a visitor's.

## Staying fast

- `models/fuse.ts` joins still objects, so a hundred screws cost what one does.
- `Shadows.ts` redraws shadows only when something moved.
- `Sharpness.ts` draws fewer pixels on a device that can't keep up, and only if that helps.
- `Stage.ts` loads Three.js and the room on their own, so the page is usable before they arrive.
- Name what you need from Three.js in `three.ts`. Nothing else is downloaded.

## Common changes

- **New object in the room:** add `parts/plant.ts` and list it in `Drawing.ts`. If it can be pressed, add a `Target`, a pin in `Room.ts`, and what it does in `press`. The compiler points at what is missing.
- **New kind of cartridge:** write a program with `draw`, `action` and `press`, and register it in `drawing/screen/programs.js`.
- **The pinball table:** its shape is all in `drawing/pinball/layout.ts`. The ball, the model and the artwork read the same numbers, so moving a bumper moves all three. Rules and physics are in `Game.ts`, and its tests play thirty games to catch a ball that sticks or escapes.
- **How it looks and moves:** `tuning` in `src/site.ts` has the pixel art, lights and speeds; `pixels: false` brings back the smooth picture. The pixel art's colours are ramps in `drawing/shaders/palette.ts`.
- **New camera view:** add its name to `Scene.shot` and its framing to `drawing/shots.ts`.
- **Another poster:** replace `drawing/art/battle-of-ai.webp`. The current one is drawn by `assets/poster/art.py` and aged by `age.py`; `render.sh` runs both.

## Pinned versions

- `effect` is pinned because `effect/ui` is still marked experimental and may change between minor releases.
- `three` is pinned to 0.147 because later versions calculate colours and lights differently, which would change the look.
