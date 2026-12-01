# Florence's cut: the Cleave on a Japanese house

A small customisation of **Small Magic** by **Blendi** (https://patch.gg/play/blendi/small-magic, source
https://git.patch.gg/blendi/small-magic, MIT licence, see `LICENSE`). Built on its version 2.2.1 (commit 5a8fc4b).
All the magic, physics and rendering are Blendi's; this only changes what stands in the meadow and how it is framed.

## Run

    npm install
    npm run build
    npm run serve          # http://127.0.0.1:5550/

Open **http://127.0.0.1:5550/?cleave** (Chrome or Edge, hardware acceleration on). Click to begin.

| URL | What it does |
| --- | --- |
| `?cleave` | Sandbox with only the Japanese house, the Cleave selected and locked in, the camera placed to see it |
| `?cleave&clean` | The same with every HUD element hidden, for screen recording |
| `?cleave&cottage` | Blendi's original cottage instead of the Japanese house |
| `?cleave&allspells` | Lets the number keys / wheel change spell again |
| `&far=14&angle=32` | Camera distance (m) and angle (degrees) from the house |

A window taller than it is wide (9:16) is framed for portrait: a narrower view, a little further off.

## Controls

Click to begin (the mouse is captured; Esc frees it). Left click starts the Cleave: time slows. Move the mouse to
aim the blade, hold the left button and drag across the house to draw the cut, release to strike. **R** rebuilds the
house and puts the camera back. WASD moves, Space jumps, Shift dashes, V changes view, P pauses, H hides the hint.

## What changed

- `src/tokyo.js` (new): the house, made with Small Magic's own procedural builder (every piece a box, welded to what
  it touches): dark wood posts and beams on a stone plinth, white plaster, lit shoji, an engawa veranda, a curved grey
  kawara roof with upturned eaves and a heavy ridge with onigawara, red paper lanterns under the eaves, two stone
  lanterns and a red torii.
- `src/structures.js`: with `?cleave`, only the cottage's site is raised, and it is the Japanese house.
- `src/ruin.js`: colours for the house's pieces.
- `src/meadow/world.js`: with `?cleave`, the near trees are cherries in blossom, and two more stand by the house.
- `src/main.js`, `src/spells.js`, `index.html`: the `?cleave` / `?clean` modes, camera placement, portrait framing, credit line.
- `src/stub-sounds.js`, `src/sound.js`: code-made stand-ins for the Cleave's recordings, which this repo does not carry.
- `tools/florence-shots.mjs`, `tools/florence-hud.mjs`: headless stills (`--gpu` to use the graphics card).
