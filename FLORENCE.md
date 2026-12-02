# Florence's cut: the Cleave on a Japanese house

A small customisation of **Small Magic** by **Blendi** (https://patch.gg/play/blendi/small-magic, source
https://git.patch.gg/blendi/small-magic, MIT licence, see `LICENSE`). Built on its version 2.2.1 (commit 5a8fc4b).
All the magic, physics and rendering are Blendi's; this only changes what stands in the meadow and how it is framed.

## Live (GitHub Pages)

- Hands: https://jerex763.github.io/small-magic-cleave/?cleave&hands
- Hands, no HUD: https://jerex763.github.io/small-magic-cleave/?cleave&clean&hands
- Recording (30 fps, no shadows, lighter physics; use this on a MacBook while screen-recording): https://jerex763.github.io/small-magic-cleave/?cleave&clean&hands&rec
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
aim the blade, hold the left button and drag across the house to draw the cut, release to strike. **R** (or a fist
held a second, with `&hands`) rebuilds the house; you stay where you are and keep looking the same way. If that would
leave you inside the house, you are stepped out. WASD moves, Space jumps, V changes view, P pauses, H hides the hint.

## What changed

- `src/tokyo.js` (new): the house, made with Small Magic's own procedural builder (every piece a box, welded to what
  it touches): dark wood posts and beams on a stone plinth, white plaster, lit shoji, an engawa veranda, a curved grey
  kawara roof with upturned eaves and a heavy ridge with onigawara, red paper lanterns under the eaves, two stone
  lanterns and a red torii.
- `src/structures.js`: with `?cleave`, only the cottage's site is raised, and it is the Japanese house.
- `src/ruin.js`: colours for the house's pieces.
- `src/meadow/world.js`: with `?cleave`, the near trees are cherries in blossom, two more stand by the house, and
  distant low-poly mountains (a Fuji-like snow peak and softer ranges, no shadows, no physics) sit in the sky behind it.
- `src/main.js`, `src/spells.js`, `index.html`: the `?cleave` / `?clean` modes, camera placement, portrait framing, credit line.
- `src/stub-sounds.js`, `src/sound.js`: code-made stand-ins for the Cleave's recordings, which this repo does not carry.
- `tools/florence-shots.mjs`, `tools/florence-hud.mjs`: headless stills (`--gpu` to use the graphics card).
- `src/hands.js`, `src/arm.js`, `public/vendor/hands` (MediaPipe Hands 0.4, Apache-2.0, from the Fog Mirror), `src/staff.js` (exposes its parts): hand control.

## Hand control (`&hands`)

Tracking is MediaPipe Hands (Apache-2.0, `public/vendor/hands`, served locally, works offline), set up the same way
as Florence's Fog Mirror, with a pinch of 0.22 / 0.38 (held 3 frames, one missed frame is tolerated), using a palm width that stays stable when the hand tilts and the fist test and two-pass smoothing.
A fast swipe does not cut unless `&swipe` is in the address (it fired before a pinch). Allow the camera when Chrome
asks (fine on 127.0.0.1). Code: `src/hands.js` (gestures, preview), `src/hand3d.js` (the hand in the game),
`src/cleave.js` (`point()`, which puts the brush at a spot on screen).

| Gesture | What it does |
| --- | --- |
| Open palm, fingers spread, held still about 0.3 s | Time stops: the Cleave is drawn, as the first click |
| Then pinch thumb and index and move, or pinch without a palm-aim first | Draws the cut where the pinch goes; open the pinch (about 0.25 s) to strike |
| Fast swipe (`&swipe` only) | Draws the cut along the swipe; off by default |
| Fist held about 1 s | Rebuilds the house, as R (you stay where you are) |

The hand in the game copies the tracked one: each finger bends as yours does, a pinch closes its thumb and index
together, a fist closes it, and while drawing it leans after the stroke. The light of the spell comes from its index
fingertip. The mouse works as before. Headless check: `node tools/florence-hands-check.mjs --gpu` (made-up hand)
and `--fake-camera` (Chrome's fake webcam: camera and model load).

## Tuning in the address (no rebuild)

| Add | What it does |
| --- | --- |
| `&yoff=0.3` | moves the hand's point down the screen, in halves of its height (default 0.3; 0 is the old mapping, negative moves it up) |
| `&xoff=0.1` | moves the point right (default 0; negative moves it left). A hand in the middle of the camera is the middle of the screen |
| `&turn` | opt in to view turning: an open hand in the outer fifth of the camera box yaws the view (off by default). `&turnzone=` and `&turnspeed=` only apply with `&turn` |
| `&gain=1.2` | more reach for the same movement of the hand (default 1) |
| `&cx=0.5`, `&cy=0.5` | the place in the camera's view that is the middle of the screen (0 left/top, 1 right/bottom) |
| `&pinchon=0.30`, `&pinchoff=0.45` | how close thumb and index must be, as a fraction of a tilt-stable palm width, to start and to let go of a pinch |
| `&debug` | shows the live pinch ratio in the camera preview |
| `&swipe` | also let a fast swipe of the index draw the cut (off by default) |
| `&region=0.45` | how much of the camera's view, out from its middle, spans the screen (default fills most of the camera; was 0.36) |
| `&rec` | recording-friendly: caps the game at 30 fps, pixel ratio 0.75 on a retina screen (1 otherwise), shadows off, earlier debris sleep, lite hands at 15 fps / 192 px, smaller camera preview. Also on by default for `?cleave&clean&hands`. `&rec=0` turns it off. `&pr=` and `&shadow=` still override |
| `&quality=low` | drawn at 1x, 2048 shadows every 3rd frame, one physics step a frame, less dust, lite hand model at 15 a second |
| `&quality=high` | keep the heavier defaults even on a retina screen |
| `&pr=1` | the pixel ratio (default is already 1 on a retina screen, otherwise 1.25 at most; 0.75 in `&rec`) |
| `&shadow=2048`, `&shadowevery=3` | the sun's shadow map size (default 3072) and how often it is drawn again (default every 2nd frame) |
| `&handfps=20` | how often the hand model looks at the camera (default 30) |
| `&oldhand` | the hand made of plain shapes (arm.js) instead of the rigged one |

The point is between thumb and index while they pinch, else the index tip. The dashed box in the camera preview
shows the part of the camera's view that spans the screen. In the preview, a ring on the thumb and index is white
until a pinch is confirmed, then gold.

## Walking

WASD (or the arrow keys) move, Space jumps, V changes the view. They work in every
gesture, including an open palm (aim) and a pinch (the cut): the Cleave still slows the world, but you do not
stand still. The mouse looks around; in mouse-only mode the look aims the brush while you cut, and WASD still move.

## Speed (2 Dec)

`node tools/florence-perf.mjs --gpu ["&quality=low"]` times frames in real time, a MacBook's screen stood in for
(1440x900 at 2x), before and after a pinch cut. What changed:

- the view is drawn at 1.25x at most (was 1.5x), the shadow map is 3072 (was 4096) and drawn every 2nd frame;
- MediaPipe runs at most 30 times a second, and only on new camera frames (it ran on every frame drawn);
- after a cut the physics now comes to rest: it was kept awake for ever by a stone flung 140 m out past the meadow
  (now held once it is that far out) and by lone pops of clods and loose pieces (now only a busy stretch of movement
  wakes it), so every piece was worked out every frame for as long as the ruin stood.

## The hand

The rigged right hand of the WebXR Input Profiles (`public/vendor/xr-hand`, MIT, Amazon), its 25 joints posed each
frame from MediaPipe's 21 landmarks (src/hand3d.js): palm turned as hers is turned, each finger and thumb bone laid
along hers. Toon shaded with a dark outline, one skin tone; long slender fingers with sharp dark nails; a bare
muscled forearm with two black bands at the wrist (an original design after the traits Florence asked for).

On a retina screen (devicePixelRatio 2 and up, a MacBook), the page now starts close to `&quality=low`: drawn at
1x, 2048 shadows every third frame, one physics step a frame, the lite hand model on a 256-pixel picture at 15
frames a second. After a cut, solver iterations drop, small debris stops throwing shadows and is frozen once it
settles (~1–2 s), and the physics sleeps after about 3.2 s. If frames stay over 20 ms for about a second, quality
drops the rest of the way to low on its own. `&quality=high` or `&pr=1.25` keeps the heavier look.
