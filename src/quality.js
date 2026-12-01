// Florence's cut: how much the page asks of the machine. Read from the address, and may drop itself if
// a second of frames each take more than 20 ms (a MacBook's retina screen and its integrated GPU, after a cut).
//   &quality=low     drawn at 1x, smaller shadows, one physics step a frame, less dust, lite hand model
//   &quality=high    keep the heavier defaults even on a retina screen
//   &pr=1            the view's pixel ratio, overriding the default (1 on a retina screen, else 1.25 at most)
//   &shadow=2048     the size of the sun's shadow map
//   &shadowevery=3   the shadows drawn again every so many frames
//   &handmodel=1     the heavier MediaPipe model (0, the lite one, is the default)
//   &handsize=256    the hand tracker's input, in pixels (the long side)
//   &handfps=20
const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const locked = q.has('quality') || q.has('pr');
const wantLow = q.get('quality') === 'low';
const wantHigh = q.get('quality') === 'high';
const retina = typeof devicePixelRatio === 'number' && devicePixelRatio >= 2;
let low = wantLow;

export const QUALITY = {
  get low() { return low; },
  retina,
  pixelRatio: (capture) => (capture ? 1 : Math.min(devicePixelRatio, num('pr', low || (retina && !wantHigh) ? 1 : 1.25))),
  get shadow() { return num('shadow', low || (retina && !wantHigh) ? 2048 : 3072); },
  get shadowEvery() { return Math.max(1, Math.round(num('shadowevery', low || (retina && !wantHigh) ? 3 : 2))); },
  get substeps() { return low || (retina && !wantHigh) ? 1 : 2; },
  get cutSubsteps() { return 1; },
  get iterations() { return low || (retina && !wantHigh) ? 8 : 12; },
  get cutIterations() { return low || retina ? 6 : 8; },
  get dust() { return low ? 0.1 : (retina && !wantHigh ? 0.14 : 0.22); },
  get dustPerFrame() { return low ? 4 : 8; },
  handModel: Math.max(0, Math.min(1, Math.round(num('handmodel', 0)))),
  handFps: num('handfps', low || (retina && !wantHigh) ? 15 : 20),
  handSize: Math.max(128, Math.round(num('handsize', 256))),
  sleepAfter: 3.2,
};

const hooks = [];
/** Called when the page itself drops to low quality, so the renderer and the shadows can follow. */
export const onQualityChange = (fn) => hooks.push(fn);

let over = 0, dropped = false;
/** One real frame, `ms` milliseconds long. After about a second of frames over 20 ms, quality drops itself. */
export function watchFrame(ms, capture = false) {
  if (capture || locked || dropped || wantHigh) return;
  if (ms > 20) over += ms;
  else over = Math.max(0, over - ms * 0.6);
  if (over >= 1000) {
    dropped = true; low = true; over = 0;
    console.info('quality: low (frames over 20 ms for about a second)');
    for (const fn of hooks) fn();
  }
}
