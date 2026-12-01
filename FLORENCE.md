# Florence's cut: the Cleave on a Japanese house

A small customisation of **Small Magic** by **Blendi** (https://patch.gg/play/blendi/small-magic, source
https://git.patch.gg/blendi/small-magic, MIT licence, see `LICENSE`). Built on its version 2.2.1 (commit 5a8fc4b).
All the magic, physics and rendering are Blendi's; this only changes what stands in the meadow and how it is framed.

## Live (GitHub Pages)

- Hands: https://jerex763.github.io/small-magic-cleave/?cleave&hands
- Hands, no HUD: https://jerex763.github.io/small-magic-cleave/?cleave&clean&hands
- Mouse only: https://jerex763.github.io/small-magic-cleave/?cleave  (no HUD: https://jerex763.github.io/small-magic-cleave/?cleave&clean)

The page is plain static files with relative paths, so it works from any subpath. To republish: `npm run build`,
then put the contents of `dist` plus an empty `.nojekyll` on the `gh-pages` branch.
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
| `?cleave&hands` | Webcam hand control (below): no title to click, the camera preview top right, a first-person arm and hand in place of the staff |
| `?cleave&clean&hands` | The same for recording: HUD hidden, but the camera preview stays (C hides it) |
| `&hands&staff` | Hand control, but keep Blendi's staff instead of the arm |
| `?cleave&capture&hands=sim` | For tests: no camera; landmarks are fed through `lab.hands.frame()` |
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
- `src/hands.js`, `src/arm.js`, `public/vendor/hands` (MediaPipe Hands 0.4, Apache-2.0, from the Fog Mirror), `src/staff.js` (exposes its parts): hand control.

## Hand control (`&hands`)

Tracking is MediaPipe Hands (Apache-2.0, `public/vendor/hands`, served locally, works offline), set up the same way
as Florence's Fog Mirror, with the same pinch thresholds (0.22 / 0.38), fist test and two-pass smoothing. Allow the
camera when Chrome asks (fine on 127.0.0.1). Code: `src/hands.js` (gestures, preview), `src/arm.js` (the hand in the
game), `src/cleave.js` (`point()`, which puts the brush at a spot on screen).

| Gesture | What it does |
| --- | --- |
| Open palm, fingers spread, held still about 0.3 s | Time stops: the Cleave is drawn, as the first click |
| Then pinch thumb and index and move | Draws the cut where the pinch goes; open the pinch (about 0.25 s) to strike |
| Or a fast swipe of the index finger | Draws the cut along the swipe; it strikes when the hand slows down or closes |
| Fist held about 1 s | Rebuilds the house, as R |

The hand in the game copies the tracked one: each finger bends as yours does, a pinch closes its thumb and index
together, a fist closes it, and while drawing it leans after the stroke. The light of the spell comes from its index
fingertip. The mouse works as before. Headless check: `node tools/florence-hands-check.mjs --gpu` (made-up hand)
and `--fake-camera` (Chrome's fake webcam: camera and model load).
