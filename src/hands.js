// Florence's cut, ?hands: the Cleave by hand, through the webcam.
//
// Tracking is MediaPipe Hands (Apache-2.0), bundled under public/vendor/hands and loaded from there, nothing from
// other hosts. It is set up, and the pinch, fist and smoothing are read, as in Florence's Fog Mirror
// (prototypes/fog-mirror/dev/index.html): one hand, model 1, detection 0.6, tracking 0.5; a pinch is the thumb and index
// tips within PINCH_DOWN of the palm's size and let go past PINCH_UP; a fist is every fingertip nearer the wrist than its
// middle joint; the point is eased twice (EASE1, EASE2); a pinch let go for RELEASE_FRAMES frames and RELEASE_MS ms is let go.
//
// The gestures (each read on the hand as seen in a mirror, as a selfie is):
//   an open palm, raised and held still PALM_MS     the Cleave is taken out (time stops): as the first click
//   then, a pinch moved across the view               draws the cut where it goes; let the pinch go and it falls
//   or a fast swipe of the index finger               draws the cut along the swipe; it falls when the hand slows or closes
//   a fist held FIST_MS                               the house is built again: as R
// The mouse goes on working as before. C shows or hides the preview (?clean starts with it hidden).
import { QUALITY } from './quality.js';

const CFG = {
  // from the Fog Mirror
  pinchDown: 0.22, pinchUp: 0.38, ease1: 0.45, ease2: 0.22, releaseMs: 250, releaseFrames: 2, freshMs: 300,
  // the Cleave's own
  palmMs: 300, palmStill: 0.9, minSize: 0.09, aimSettleMs: 350, swipeStart: 1.6, swipeFrames: 2, swipeStop: 0.45,
  swipeStopMs: 90, swipeMinTravel: 0.18, swipeMaxMs: 1600, fistMs: 1000, coolMs: 900, resetCoolMs: 2200,
  // where the hand is put on the screen. The camera's view is mapped about (0.5, cy), REGION of it each way out from
  // there filling the screen; GAIN > 1 needs less movement for the same reach. YOFF moves the point down the screen
  // (in halves of its height): a hand held comfortably in front of a laptop sits high in its camera's view, and the
  // point stood too high over it (Florence, 2 Dec). The address can change any of them: &yoff=0.3&gain=1.2&cy=0.5
  region: 0.36, gain: 1, yoff: 0.3, cy: 0.5,
};
{ const q = new URLSearchParams(location.search); for (const k of ['yoff', 'gain', 'cy', 'region']) if (q.has(k) && Number.isFinite(Number(q.get(k)))) CFG[k] = Number(q.get(k)); }
const FIST = [[8, 6], [12, 10], [16, 14], [20, 18]];
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];

export function createHands({ spells, cleave, reset, clean = false, sim = false, base = './vendor/hands/' }) {
  const S = {
    status: sim ? 'simulated' : 'starting', pts: null, t: 0, size: 0, ratio: 9, pinch: false, fist: false, palm: false, indexExt: false,
    mode: 'idle', palmSince: 0, fistSince: 0, coolUntil: 0, resetUntil: 0, aimAt: 0, swipeRun: 0, slowSince: 0, drawFrom: 0, travel: 0,
    raw: null, brush: null, hist: [], speed: 0, relCount: 0, relSince: 0, log: [], cuts: 0, resets: 0, aims: 0,
  };
  const queue = [];
  let pulse = 0;
  const say = (what) => { S.log.push(`${Math.round(S.t)} ${what}`); if (S.log.length > 40) S.log.shift(); };

  // ---------------------------------------------------------------------------------------------- the preview
  const box = document.createElement('div');
  box.id = 'hands';
  box.innerHTML = '<canvas width="320" height="240"></canvas><div class="said"></div>';
  document.body.append(box);
  const cv = box.querySelector('canvas'), cx = cv.getContext('2d'), said = box.querySelector('.said');
  // (Florence: the camera is to be seen the whole time the hands are playing, ?clean too; C hides it, and shows it again)
  let shown = true;
  box.hidden = !shown;
  addEventListener('keydown', (e) => { if (e.code === 'KeyC' && !e.repeat) { shown = !shown; box.hidden = !shown; } });
  const video = document.createElement('video');
  video.playsInline = true; video.muted = true;

  const draw = () => {
    if (!shown) return;
    const W = cv.width, H = cv.height;
    cx.save(); cx.clearRect(0, 0, W, H); cx.fillStyle = 'rgba(10,12,20,0.55)'; cx.fillRect(0, 0, W, H);
    if (video.readyState >= 2) { cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(video, 0, 0, W, H); cx.setTransform(1, 0, 0, 1, 0, 0); }
    // (the part of the view that is mapped onto the screen)
    const r = CFG.region / CFG.gain, y0 = CFG.cy + (-1 - CFG.yoff) * r; cx.strokeStyle = 'rgba(255,241,201,0.35)'; cx.setLineDash([4, 4]); cx.strokeRect((0.5 - r) * W, y0 * H, 2 * r * W, 2 * r * H); cx.setLineDash([]);
    if (S.pts && S.t - S.seen < CFG.freshMs) {
      const P = S.pts.map((p) => [p.x * W, p.y * H]);
      cx.lineWidth = 2; cx.strokeStyle = S.mode === 'draw' ? '#ffd76a' : S.fist ? '#ff7a6a' : S.palm ? '#9fe8a0' : '#ffffff';
      cx.beginPath(); for (const [a, b] of BONES) { cx.moveTo(...P[a]); cx.lineTo(...P[b]); } cx.stroke();
      cx.fillStyle = '#ffffff'; for (const [x, y] of P) { cx.beginPath(); cx.arc(x, y, 2.2, 0, 6.283); cx.fill(); }
      if (S.brush) { cx.fillStyle = S.mode === 'draw' ? '#ffd76a' : '#fff1c9'; cx.beginPath(); cx.arc(S.brush.x * W, S.brush.y * H, 5, 0, 6.283); cx.fill(); }
      // a ring that fills while a palm or a fist is held
      const held = S.palmSince ? (S.t - S.palmSince) / CFG.palmMs : S.fistSince ? (S.t - S.fistSince) / CFG.fistMs : 0;
      if (held > 0) { cx.strokeStyle = S.palmSince ? '#9fe8a0' : '#ff7a6a'; cx.lineWidth = 4; cx.beginPath(); cx.arc(W - 18, 18, 11, -1.571, -1.571 + 6.283 * Math.min(1, held)); cx.stroke(); }
    }
    cx.restore();
    const phase = cleave?.phase ?? 'idle';
    said.textContent = S.status !== 'tracking' && S.status !== 'simulated' ? S.status
      : !S.pts || S.t - S.seen > CFG.freshMs ? 'Show your hand' : S.mode === 'draw' ? (S.drawBy === 'pinch' ? 'Drawing: let the pinch go to cut' : 'Swipe!')
      : phase === 'aim' ? 'Pinch and move, or swipe fast' : phase === 'idle' ? (S.fistSince ? 'Fist: hold to rebuild' : 'Raise an open palm') : '';
  };

  // ---------------------------------------------------------------------------------------------- what the hand is doing
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  const toScreen = (p) => [clamp1(((p.x - 0.5) / CFG.region) * CFG.gain), clamp1(((p.y - CFG.cy) / CFG.region) * CFG.gain + CFG.yoff)];
  /** One frame of landmarks (MediaPipe's, normalised 0..1, as the camera sees them), at `now` ms. */
  function frame(lm, now, aspect = 4 / 3) {
    S.t = now;
    if (!lm) { if (S.mode === 'draw' && now - S.seen > CFG.freshMs) up('hand lost'); S.palmSince = 0; S.fistSince = 0; return; }
    // (mirrored, as a selfie; distances in heights of the frame, so a hand is the same size whichever way it turns)
    const pts = lm.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z ?? 0 }));
    S.aspect = aspect;
    const d = (a, b) => Math.hypot((pts[a].x - pts[b].x) * aspect, pts[a].y - pts[b].y);
    const size = d(0, 9);
    S.size = size; S.ratio = d(4, 8) / size;
    S.fist = FIST.every(([tip, mid]) => d(tip, 0) < d(mid, 0));
    if (S.fist || S.ratio > CFG.pinchUp) S.pinch = false; else if (S.ratio < CFG.pinchDown) S.pinch = true;
    S.indexExt = d(8, 0) > d(6, 0);
    S.palm = !S.fist && !S.pinch && FIST.every(([tip, mid]) => d(tip, 0) > d(mid, 0) * 1.12) && d(4, 17) / size > 0.85 && S.ratio > 0.5;
    S.pts = pts; S.seen = now;
    const near = size > CFG.minSize;
    // the point: between thumb and index while pinched, else the index tip; eased twice, as the Fog Mirror's pen
    const tip = S.pinch ? { x: (pts[4].x + pts[8].x) / 2, y: (pts[4].y + pts[8].y) / 2 } : { x: pts[8].x, y: pts[8].y };
    S.hist.push({ t: now, x: tip.x, y: tip.y }); while (S.hist.length > 12) S.hist.shift();
    const back = S.hist.find((h) => now - h.t <= 120) ?? S.hist[0];
    S.speed = now > back.t ? Math.hypot((tip.x - back.x) * aspect, tip.y - back.y) / ((now - back.t) / 1000) : 0;
    if (!S.raw) { S.raw = { ...tip }; S.brush = { ...tip }; }
    const swiping = S.mode === 'draw' && S.drawBy === 'swipe';
    S.raw.x += (tip.x - S.raw.x) * (swiping ? 0.85 : CFG.ease1); S.raw.y += (tip.y - S.raw.y) * (swiping ? 0.85 : CFG.ease1);
    S.brush.x += (S.raw.x - S.brush.x) * (swiping ? 0.7 : CFG.ease2); S.brush.y += (S.raw.y - S.brush.y) * (swiping ? 0.7 : CFG.ease2);

    const phase = cleave.phase;
    // a fist held: built again (not while a cut is being drawn)
    if (S.fist && near && S.mode !== 'draw') { S.fistSince ||= now; if (now - S.fistSince >= CFG.fistMs && now > S.resetUntil) { queue.push({ do: 'reset' }); S.resetUntil = now + CFG.resetCoolMs; S.coolUntil = now + CFG.coolMs; S.fistSince = 0; S.resets++; say('fist: rebuild'); } } else S.fistSince = 0;
    // an open palm held still: the Cleave taken out
    if (phase === 'idle' && S.mode === 'idle' && S.palm && near && S.speed < CFG.palmStill && now > S.coolUntil) {
      S.palmSince ||= now;
      if (now - S.palmSince >= CFG.palmMs) { queue.push({ do: 'click' }); S.mode = 'aim'; S.aimAt = now; S.palmSince = 0; S.aims++; say('palm: aim'); }
    } else S.palmSince = 0;
    if (S.mode === 'aim' && phase !== 'aim' && phase !== 'idle') S.mode = 'idle';
    if (S.mode === 'aim' && phase === 'idle' && now - S.aimAt > 600) S.mode = 'idle'; // (put away by the mouse, or never taken)
    if (S.mode === 'aim' && phase === 'aim') {
      queue.push({ do: 'point', at: toScreen(S.brush) });
      const settled = now - S.aimAt > CFG.aimSettleMs;
      S.swipeRun = S.speed > CFG.swipeStart && !S.fist ? S.swipeRun + 1 : 0;
      if (settled && S.pinch && S.indexExt) { S.mode = 'draw'; S.drawBy = 'pinch'; S.relCount = 0; S.relSince = 0; S.drawFrom = now; queue.push({ do: 'down', at: toScreen(S.brush) }); say('pinch: draw'); }
      else if (settled && S.swipeRun >= CFG.swipeFrames) {
        // (from where the swipe began, a few frames back)
        const from = S.hist.find((h) => now - h.t <= 160) ?? S.hist[0];
        S.raw = { x: tip.x, y: tip.y }; S.brush = { x: tip.x, y: tip.y };
        S.mode = 'draw'; S.drawBy = 'swipe'; S.drawFrom = now; S.slowSince = 0; S.travel = Math.hypot((tip.x - from.x) * aspect, tip.y - from.y);
        queue.push({ do: 'down', at: toScreen(from) }, { do: 'point', at: toScreen(tip) }); say('swipe: draw');
      }
    } else if (S.mode === 'draw') {
      queue.push({ do: 'point', at: toScreen(S.brush) });
      if (S.fist) up('fist');
      else if (S.drawBy === 'pinch') {
        if (S.pinch) { S.relCount = 0; S.relSince = 0; } else { S.relCount++; S.relSince ||= now; if (S.relCount >= CFG.releaseFrames && now - S.relSince >= CFG.releaseMs) up('pinch let go'); }
      } else {
        const last = S.hist[S.hist.length - 2]; if (last) S.travel += Math.hypot((tip.x - last.x) * aspect, tip.y - last.y);
        if (S.speed < CFG.swipeStop && S.travel > CFG.swipeMinTravel) { S.slowSince ||= now; if (now - S.slowSince >= CFG.swipeStopMs) up('swipe slowed'); } else S.slowSince = 0;
        if (now - S.drawFrom > CFG.swipeMaxMs) up('swipe too long');
      }
    }
  }
  function up(why) { queue.push({ do: 'up' }); S.mode = 'idle'; S.coolUntil = S.t + CFG.coolMs; S.cuts++; say(`cut (${why})`); }

  // ---------------------------------------------------------------------------------------------- each frame of the game
  function update() {
    if (pulse > 0 && --pulse === 0) spells.release();
    while (queue.length && pulse === 0) {
      const a = queue.shift();
      if (a.do === 'click') { spells.press(); pulse = 3; }
      else if (a.do === 'point') cleave.point(...a.at);
      else if (a.do === 'down') { cleave.point(...a.at); spells.press(); }
      else if (a.do === 'up') spells.release();
      else if (a.do === 'reset') reset();
    }
    draw();
  }

  // ---------------------------------------------------------------------------------------------- the camera, and MediaPipe on it
  async function start() {
    if (sim) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This page cannot use the camera here (open it from 127.0.0.1 or localhost)');
      S.status = 'Loading hand tracking';
      if (!window.Hands) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'hands.js'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('Hand tracking files missing (public/vendor/hands)')); document.head.append(s); });
      S.status = 'Asking for the camera';
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } });
      stream.getVideoTracks().forEach((tr) => { tr.onended = () => { S.status = 'Camera disconnected'; }; });
      video.srcObject = stream; await video.play();
      const hands = new window.Hands({ locateFile: (f) => base + f });
      hands.setOptions({ maxNumHands: 1, modelComplexity: QUALITY.handModel, minDetectionConfidence: 0.6, minTrackingConfidence: 0.5 });
      hands.onResults((res) => frame(res.multiHandLandmarks?.[0] ?? null, performance.now(), (video.videoWidth || 4) / (video.videoHeight || 3)));
      S.status = 'Loading hand model';
      await hands.initialize();
      S.status = 'tracking';
      let busy = false, sentAt = 0, sentFrame = -1;
      const kick = () => {
        requestAnimationFrame(kick);
        // (at most QUALITY.handFps a second, and only a frame the camera has not given before: the model was run on every
        // frame drawn, 60 or more a second on the same GPU as the game, for a camera that gives 30)
        const t = performance.now();
        if (busy || video.readyState < 2 || document.hidden || t - sentAt < 1000 / QUALITY.handFps - 4 || video.currentTime === sentFrame) return;
        busy = true; sentAt = t; sentFrame = video.currentTime; S.frames = (S.frames ?? 0) + 1;
        hands.send({ image: video }).catch((e) => console.warn('hand tracking frame:', e)).finally(() => { busy = false; });
      };
      kick();
    } catch (e) {
      S.status = e?.name === 'NotAllowedError' ? 'Camera blocked: allow it in the address bar and reload' : String(e?.message ?? e);
      console.warn('hands:', e);
    }
  }
  start();
  /** Where the hand points on the screen now (-1..1 each way), for the arm. */
  const pointing = () => (S.brush ? toScreen(S.brush) : [0, 0]);
  return { update, frame, pointing, state: S, cfg: CFG, get shown() { return shown; }, set shown(v) { shown = v; box.hidden = !v; } };
}
