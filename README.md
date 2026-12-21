# goyago.dev

A personal site where every page is a game cartridge. Pick one from the box and it plays on an old CRT TV.

```sh
bun install
bun dev          # local server with hot reload
bun test
bun run build    # static site in dist/
bun start        # production server
```

**To change the words, colours or timings, edit [`src/site.ts`](src/site.ts).** Nothing else needs touching.

## Where things are

| Where | What it holds |
| --- | --- |
| `src/site.ts` | Your content and settings |
| `src/App.tsx`, `src/Reader.tsx`, `src/useRoom.ts` | The page around the room, the text version, and browser events |
| `src/room/room.js` | The composition root: which things exist, and who hears whom |
| `src/room/core/` | The message runtime, the list of all messages, drawing helpers |
| `src/room/entities/` | One file per thing in the room: TV, console, box, cartridge, lamp, colour picker |
| `src/room/behaviors/` | Small abilities entities share: having a model, travelling to a pose |
| `src/room/systems/` | Services: pressing things, modes, camera, final image, page overlay |
| `src/room/screen/` | The picture tube, and the programs a cartridge can run |
| `src/room/models/`, `shaders/`, `art/`, `content/` | Geometry, shaders, label artwork, cartridge content |

## Rules

1. An entity is an id and a list of behaviors. A behavior owns its state; nobody else touches it.
2. Behaviors talk only by messages listed in `core/protocols.js`. They never import or name another entity.
3. `room.js` is the only file that knows who is connected to whom.
4. Anything pressable is offered once with `target.offer`. Touch, mouse, keyboard and screen reader support all come from that one list.

## Common changes

- **New object in the room:** write `entities/plant.js`, add it to `THINGS`, wire the messages it cares about.
- **New kind of cartridge:** write a program with `draw`, `action` and `press`, and register it in `screen/programs.js`.
- **New camera view:** add a line to `SHOTS` in `systems/shots.js`.
- **Something else with choices:** send `choice.open`; the floating picker already knows what to do.

Three.js is pinned to 0.147 because later versions changed how colours and lights are calculated, which would change the look.
