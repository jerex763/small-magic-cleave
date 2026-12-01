// Florence's cut: frame times before and after a cut, in real time (not ?capture), with the made-up hand of
// florence-hands-check.mjs driving ?hands=sim. A MacBook's screen is stood in for: 1440x900 at devicePixelRatio 2.
//   node tools/florence-perf.mjs [--gpu] [extra query, e.g. "&quality=low"]     (CHROME; SMC_URL as for the check)
import { chromium } from 'playwright-core';
const args = process.argv.slice(2), gpu = args.includes('--gpu'), extra = args.find((a) => a.startsWith('&')) ?? '';
const flags = [...(gpu ? ['--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']), '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'];
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: flags });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto((process.env.SMC_URL ?? 'http://127.0.0.1:5550/') + '?cleave&nomusic&hands=sim' + extra);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 300000 });
  const res = await p.evaluate(async () => {
    const POSE = {
      palm: [[0, 0], [-0.3, -0.15], [-0.55, -0.3], [-0.75, -0.45], [-0.95, -0.55], [-0.3, -0.95], [-0.35, -1.35], [-0.37, -1.6], [-0.38, -1.85], [0, -1], [0, -1.45], [0, -1.72], [0, -2], [0.25, -0.95], [0.28, -1.35], [0.3, -1.6], [0.31, -1.82], [0.48, -0.85], [0.55, -1.15], [0.58, -1.35], [0.6, -1.52]],
      fist: [[0, 0], [-0.3, -0.15], [-0.45, -0.4], [-0.35, -0.65], [-0.1, -0.75], [-0.3, -0.95], [-0.38, -1.25], [-0.33, -0.95], [-0.3, -0.62], [0, -1], [-0.02, -1.3], [0, -0.98], [0, -0.64], [0.25, -0.95], [0.26, -1.22], [0.25, -0.95], [0.24, -0.64], [0.48, -0.85], [0.5, -1.08], [0.48, -0.86], [0.45, -0.62]],
    };
    POSE.point = POSE.fist.map((v, i) => (i >= 5 && i <= 8 ? POSE.palm[i] : v));
    POSE.pinch = POSE.palm.map((v, i) => (i === 4 ? [-0.7, -1.0] : i === 8 ? [-0.68, -1.12] : i === 7 ? [-0.6, -1.3] : i === 6 ? [-0.45, -1.2] : i === 3 ? [-0.65, -0.75] : v));
    const A = 4 / 3, s = 0.2, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const feed = (pose, px, py) => { const C = lab.hands.cfg; px = C.cx + ((px - 0.5) / 0.36 - (C.xoff ?? 0)) * C.region / C.gain; py = C.cy + ((py - 0.5) / 0.36 - C.yoff) * C.region / C.gain; const T = POSE[pose][8]; lab.hands.frame(POSE[pose].map(([x, y]) => ({ x: 1 - (px + ((x - T[0]) * s) / A), y: py + (y - T[1]) * s, z: 0 })), performance.now(), A); };
    // (the hand fed at 30 a second, as the camera; `to` moves it over `ms`)
    let stirs = [], sleeps = 0;
    const hold = async (pose, x, y, ms) => { const end = performance.now() + ms; while (performance.now() < end) { feed(pose, x, y); stirs.push(lab.ruin.stir); if (lab.ruin.asleep) sleeps++; await wait(33); } };
    const to = async (pose, [x0, y0], [x1, y1], ms) => { const t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); feed(pose, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); if (k >= 1) break; await wait(33); } };
    // the time of each frame, and of the parts of one, by wrapping them
    const parts = { ruin: 0, post: 0, fx: 0, world: 0 }, most = { ruin: 0, post: 0, fx: 0, world: 0 }, wrap = (o, f, key) => { const g = o[f].bind(o); o[f] = (...a) => { const t = performance.now(); const r = g(...a), took = performance.now() - t; parts[key] += took; most[key] = Math.max(most[key], took); return r; }; };
    wrap(lab.ruin, 'update', 'ruin'); wrap(lab.post, 'render', 'post'); wrap(lab.fx, 'update', 'fx'); wrap(lab.world, 'update', 'world');
    const gl = lab.renderer.getContext(), px = new Uint8Array(4);
    let frames = [], last = 0, on = true;
    const loop = (t) => { if (last) frames.push(t - last); last = t; if (on) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const span = async (name, go) => { frames = []; for (const k in parts) parts[k] = most[k] = 0; const b0 = lab.ruin.broken; stirs = []; sleeps = 0; await go(); const st = stirs.slice().sort((a, b) => a - b); const f = frames.slice().sort((a, b) => a - b), n = f.length || 1;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { name, frames: f.length, mean: +(f.reduce((a, b) => a + b, 0) / n).toFixed(1), p95: +(f[Math.floor(n * 0.95)] ?? 0).toFixed(1), max: +(f[n - 1] ?? 0).toFixed(1), over33: f.filter((x) => x > 33.4).length,
        perFrame: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, +(v / n).toFixed(2)])), worst: Object.fromEntries(Object.entries(most).map(([k, v]) => [k, +v.toFixed(0)])), broken: lab.ruin.broken, brokenBefore: b0, stirMedian: +(st[st.length >> 1] ?? 0).toExponential(1), stirP90: +(st[Math.floor(st.length * 0.9)] ?? 0).toExponential(1), stirMax: +(st[st.length - 1] ?? 0).toExponential(1), overStir: st.filter((v) => v > 1.5e-3).length + '/' + st.length, asleepShare: +(sleeps / (stirs.length || 1)).toFixed(2), restless: JSON.stringify(lab.ruin.restless), pr: lab.renderer.getPixelRatio() }; };
    await wait(3000);
    const out = [];
    out.push(await span('standing (before)', () => hold('point', 0.5, 0.6, 3000)));
    await hold('palm', 0.5, 0.6, 900);
    await to('palm', [0.5, 0.6], [0.32, 0.45], 400);
    // (a pinch drawn across: steadier than a swipe at the frame rates of a slow machine)
    out.push(await span('the cut (pinch drawn, strike, 4 s)', async () => { await hold('pinch', 0.32, 0.45, 250); await to('pinch', [0.32, 0.45], [0.72, 0.62], 800); await hold('point', 0.72, 0.62, 2950); }));
    out.push(await span('after the cut, 4-10 s', () => hold('point', 0.72, 0.62, 6000)));
    out.push(await span('after the cut, 10-16 s', () => hold('point', 0.72, 0.62, 6000)));
    on = false;
    return { out, cuts: lab.hands.state.cuts, log: lab.hands.state.log.join(', '), phase: lab.spells.cleave.phase, sel: lab.spells.selected, gpu: (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() };
  });
  console.log('GPU', res.gpu, 'cuts', res.cuts, res.phase, res.sel, res.log);
  for (const r of res.out) console.log(JSON.stringify(r));
  if (errors.length) console.log('page errors:', errors.join(' | '));
} finally { await b.close(); }
