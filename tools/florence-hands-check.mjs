// Florence's cut, ?hands: the gestures checked with no camera, by a made-up hand fed to lab.hands.frame().
//   node tools/florence-hands-check.mjs [--gpu] [--fake-camera]       (CHROME, SHOTS as for florence-shots.mjs)
// --fake-camera: instead, opens ?cleave&hands with Chrome's fake camera, and checks the camera and the model load.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const args = process.argv.slice(2), gpu = args.includes('--gpu'), fake = args.includes('--fake-camera');
const OUT = (process.env.SHOTS ?? fileURLToPath(new URL('../../shots/', import.meta.url))).replace(/[\\/]?$/, '/'); mkdirSync(OUT, { recursive: true });
const flags = [...(gpu ? ['--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']), '--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: flags });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
let failed = 0; const check = (ok, what) => { console.log(ok ? 'PASS' : 'FAIL', what); if (!ok) failed++; };
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'warning' && /hand/.test(m.text())) log('page:', m.text().slice(0, 200)); });
  if (fake) {
    await p.goto((process.env.SMC_URL ?? 'http://127.0.0.1:5550/') + '?cleave&hands&nomusic');
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 300000 });
    await p.waitForFunction(() => lab.hands?.state.status === 'tracking' && lab.hands.state.frames > 20 || /blocked|missing|cannot|Error/i.test(lab.hands?.state.status), null, { timeout: 120000 }).catch(() => {});
    const st = await p.evaluate(() => ({ status: lab.hands.state.status, frames: lab.hands.state.frames, hand: Boolean(lab.hands.state.pts) }));
    log(JSON.stringify(st));
    check(st.status === 'tracking' && st.frames > 20, 'fake camera opened, MediaPipe Hands loaded from public/vendor/hands and running on its frames');
    check(!st.hand, 'no hand found in the fake camera\'s test pattern (nothing fires)');
    await p.screenshot({ path: `${OUT}hands-fakecam.jpg`, quality: 85 });
  } else {
    await p.goto((process.env.SMC_URL ?? 'http://127.0.0.1:5550/') + '?cleave&capture&nopad&nomusic&hands=sim');
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 300000 });
    await p.evaluate(() => {
      // a right hand, as the screen shows it (the mirror's), palm at (px, py), s high from wrist to the middle finger's root
      const POSE = {
        palm: [[0, 0], [-0.3, -0.15], [-0.55, -0.3], [-0.75, -0.45], [-0.95, -0.55], [-0.3, -0.95], [-0.35, -1.35], [-0.37, -1.6], [-0.38, -1.85], [0, -1], [0, -1.45], [0, -1.72], [0, -2], [0.25, -0.95], [0.28, -1.35], [0.3, -1.6], [0.31, -1.82], [0.48, -0.85], [0.55, -1.15], [0.58, -1.35], [0.6, -1.52]],
        fist: [[0, 0], [-0.3, -0.15], [-0.45, -0.4], [-0.35, -0.65], [-0.1, -0.75], [-0.3, -0.95], [-0.38, -1.25], [-0.33, -0.95], [-0.3, -0.62], [0, -1], [-0.02, -1.3], [0, -0.98], [0, -0.64], [0.25, -0.95], [0.26, -1.22], [0.25, -0.95], [0.24, -0.64], [0.48, -0.85], [0.5, -1.08], [0.48, -0.86], [0.45, -0.62]],
        point: null, pinch: null,
      };
      POSE.point = POSE.fist.map((v, i) => (i >= 5 && i <= 8 ? POSE.palm[i] : v));
      POSE.pinch = POSE.palm.map((v, i) => (i === 4 ? [-0.7, -1.0] : i === 8 ? [-0.68, -1.12] : i === 7 ? [-0.6, -1.3] : i === 6 ? [-0.45, -1.2] : i === 3 ? [-0.65, -0.75] : v));
      // (thumb and index close, but not under pinchon 0.30: about 0.37 of the palm width)
      POSE.near = POSE.palm.map((v, i) => (i === 4 ? [-0.7, -0.95] : i === 8 ? [-0.68, -1.32] : i === 7 ? [-0.6, -1.42] : i === 6 ? [-0.45, -1.25] : i === 3 ? [-0.65, -0.75] : v));
      const A = 4 / 3, s = 0.2;
      let now = 1000;
      window.__hand = (pose, px, py, frames = 1) => {
        // ((px, py) are given as they were mapped before yoff and gain: put where the mapping now puts them there)
        { const C = lab.hands.cfg; px = (C.cx ?? 0.5) + ((px - 0.5) / 0.36 - (C.xoff ?? 0)) * C.region / C.gain; py = C.cy + ((py - 0.5) / 0.36 - C.yoff) * C.region / C.gain; }
        for (let k = 0; k < frames; k++) {
          now += 1000 / 30;
          // ((px, py) is where the index fingertip is: the hand hangs below it)
          const T = pose ? POSE[pose][8] : [0, 0];
          lab.hands.frame(pose ? POSE[pose].map(([x, y]) => ({ x: 1 - (px + ((x - T[0]) * s) / A), y: py + (y - T[1]) * s, z: 0 })) : null, now, A);
          lab.step(1 / 60, 2);
        }
        return { phase: lab.spells.cleave.phase, mode: lab.hands.state.mode, ...['aims', 'cuts', 'resets'].reduce((o, k) => ((o[k] = lab.hands.state[k]), o), {}) };
      };
      window.__move = (pose, [x0, y0], [x1, y1], frames) => { let r; for (let k = 1; k <= frames; k++) r = window.__hand(pose, x0 + ((x1 - x0) * k) / frames, y0 + ((y1 - y0) * k) / frames); return r; };
    });
    const H = (...a) => p.evaluate(([pose, x, y, n]) => window.__hand(pose, x, y, n), a);
    const M = (...a) => p.evaluate(([pose, a0, a1, n]) => window.__move(pose, a0, a1, n), a);
    const shot = (name) => p.screenshot({ path: `${OUT}hands-${name}.jpg`, quality: 85 });
    // nothing fires by accident: no hand; a pointing hand drifting about; an open hand waved fast past the camera; a palm shown for less than the hold
    await H(null, 0, 0, 10);
    await M('point', [0.3, 0.5], [0.6, 0.55], 20);
    await M('palm', [0.2, 0.6], [0.8, 0.6], 8);
    let r = await H('palm', 0.5, 0.6, 6);
    await H(null, 0, 0, 5);
    check(r.aims === 0 && r.phase === 'idle', `no accidental aim from drifting, waving, or a short palm (${JSON.stringify(r)})`);
    // a fist shown only half a second: nothing
    r = await H('fist', 0.5, 0.6, 15); await H(null, 0, 0, 5);
    check(r.resets === 0, 'a fist for half a second does not rebuild');
    // 1. open palm held: the Cleave out (a still of the open hand on the way)
    await H('palm', 0.5, 0.6, 6); await shot('0-open-hand');
    r = await H('palm', 0.5, 0.6, 8);
    check(r.phase === 'aim', `open palm held ~0.45 s: aim (${r.phase})`);
    r = await H('palm', 0.5, 0.6, 6);
    await M('point', [0.5, 0.6], [0.28, 0.48], 12);
    check(r.phase === 'aim', 'still aiming while the hand moves slowly');
    await shot('1-aim');
    // 2. an open hand moved fast must not cut (the old swipe path is off unless &swipe)
    const before = await p.evaluate(() => ({ cuts: lab.hands.state.cuts, phase: lab.spells.cleave.phase, mode: lab.hands.state.mode }));
    await M('point', [0.28, 0.48], [0.74, 0.63], 6);
    await M('palm', [0.2, 0.45], [0.8, 0.55], 6);
    r = await H('palm', 0.5, 0.55, 4);
    check(r.cuts === before.cuts && r.phase === 'aim' && r.mode === 'aim', `open hand moving fast does not cut (${JSON.stringify(r)})`);
    // 3. thumb and index close, but not a pinch: must not cut
    r = await H('near', 0.4, 0.5, 12);
    await M('near', [0.4, 0.5], [0.65, 0.58], 10);
    r = await H('near', 0.65, 0.58, 6);
    const ratio = await p.evaluate(() => lab.hands.state.ratio);
    check(r.cuts === before.cuts && r.mode !== 'draw' && r.phase === 'aim', `near-pinch not closed does not cut (ratio ${Number(ratio).toFixed(3)}, ${JSON.stringify(r)})`);
    await shot('2-near-pinch');
    // 4. a confirmed pinch: drawn, and let go
    await M('palm', [0.65, 0.58], [0.32, 0.45], 8);
    r = await H('pinch', 0.32, 0.45, 8);
    await shot('5a-pinch');
    check(r.mode === 'draw' && r.cuts === before.cuts, `pinch starts drawing (${JSON.stringify(r)})`);
    await M('pinch', [0.32, 0.45], [0.72, 0.62], 24);
    await shot('5-pinch-draw');
    r = await H('palm', 0.72, 0.62, 12);
    check(r.cuts === before.cuts + 1 && r.phase !== 'aim' && r.phase !== 'draw', `pinch let go: cut (${JSON.stringify(r)})`);
    await p.evaluate(() => lab.step(1 / 60, 120));
    let after = await p.evaluate(() => ({ broken: lab.ruin.broken, fallen: lab.ruin.fallen, stats: lab.spells.cleave.stats }));
    log('pinch cut', JSON.stringify(after));
    check(after.broken > 50, `the pinch cut the house (broken ${after.broken})`);
    await shot('6-pinch-cut');
    // 4b. a second pinch-draw after a cut (no need to "open fully" first; cooldown is short)
    await p.evaluate(() => lab.step(1 / 60, 40));
    r = await H('palm', 0.4, 0.42, 14);
    r = await H('pinch', 0.35, 0.45, 8);
    await M('pinch', [0.35, 0.45], [0.68, 0.58], 24);
    r = await H('palm', 0.68, 0.58, 12);
    check(r.cuts === before.cuts + 2, `a second pinch-draw after a cut still cuts (${JSON.stringify(r)})`);
    // 5. a fist held a second: built again
    await p.evaluate(() => lab.step(1 / 60, 100));
    r = await H('fist', 0.5, 0.6, 36);
    await p.evaluate(() => lab.step(1 / 60, 20));
    after = await p.evaluate(() => ({ broken: lab.ruin.broken }));
    check(r.resets === 1, `fist held ~1.2 s: rebuilt (${JSON.stringify(r)}, broken now ${after.broken})`);
    await shot('4-rebuilt');
    // 6. &swipe (here flipped on in place): a fast swipe still cuts when asked for
    await p.evaluate(() => { lab.hands.cfg.swipe = true; });
    await H(null, 0, 0, 30);
    r = await H('palm', 0.5, 0.6, 14); await H('palm', 0.5, 0.6, 6);
    await M('point', [0.5, 0.6], [0.28, 0.48], 12);
    await M('point', [0.28, 0.48], [0.5, 0.55], 4);
    const mid = await p.evaluate(() => ({ phase: lab.spells.cleave.phase, mode: lab.hands.state.mode }));
    await shot('2-swipe');
    await M('point', [0.5, 0.55], [0.74, 0.63], 4);
    r = await H('point', 0.74, 0.63, 8);
    check(mid.phase === 'draw' && mid.mode === 'draw', `with &swipe, a fast swipe starts drawing (${JSON.stringify(mid)})`);
    check((r.phase === 'strike' || r.phase === 'idle') && r.cuts === 3, `swipe slowed: cut made (${JSON.stringify(r)})`);
    await p.evaluate(() => lab.step(1 / 60, 80));
    log('log:', JSON.stringify(await p.evaluate(() => lab.hands.state.log)));
  }
  check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
} finally { await b.close(); }
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exitCode = failed ? 1 : 0;
