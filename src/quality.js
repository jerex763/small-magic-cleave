// Florence's cut: how much the page asks of the machine. Read once, from the address:
//   &quality=low     for a laptop that stutters: the view drawn at 1x, smaller shadows, one physics step a frame,
//                    less dust, and the hand model's lighter build
//   &pr=1.25         the view's pixel ratio, overriding the default (1.25 at most, as a retina screen's 2 is
//                    nearly three times the pixels for little to see)
//   &shadow=2048     the size of the sun's shadow map (4096 as made; 3072 here by default)
//   &shadowevery=2   the shadows drawn again every so many frames (every frame as made: the sun's map is the
//                    dearest pass after the view itself; half as often is not to be seen)
const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const low = q.get('quality') === 'low';
export const QUALITY = {
  low,
  pixelRatio: (capture) => (capture ? 1 : Math.min(devicePixelRatio, num('pr', low ? 1 : 1.25))),
  shadow: num('shadow', low ? 2048 : 3072),
  shadowEvery: Math.max(1, Math.round(num('shadowevery', low ? 3 : 2))),
  substeps: low ? 1 : 2,
  dust: low ? 0.12 : 0.3,
  handModel: low ? 0 : 1,
  handFps: num('handfps', low ? 20 : 30),
};
