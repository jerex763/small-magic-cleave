// Florence: gesture view-turn is off by default (only &turn enables it). The Cleave still starts
// from an off-centre palm, a pinch alone, after a hand at the edge, and after a fist rebuild.
//   node tools/florence-turn-check.mjs [--gpu]     (unset SMC_URL for local dist at 5550)
import { chromium } from 'playwright-core';
const gpu = process.argv.includes('--gpu');
const flags = [...(gpu ? ['--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']), '--mute-audio'];
const chrome = process.env.CHROME ?? '/usr/bin/google-chrome';
const base = (process.env.SMC_URL ?? 'http://127.0.0.1:5550/');
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };

const POSE_SRC = `const POSE = {
  palm: [[0, 0], [-0.3, -0.15], [-0.55, -0.3], [-0.75, -0.45], [-0.95, -0.55], [-0.3, -0.95], [-0.35, -1.35], [-0.37, -1.6], [-0.38, -1.85], [0, -1], [0, -1.45], [0, -1.72], [0, -2], [0.25, -0.95], [0.28, -1.35], [0.3, -1.6], [0.31, -1.82], [0.48, -0.85], [0.55, -1.15], [0.58, -1.35], [0.6, -1.52]],
  fist: [[0, 0], [-0.3, -0.15], [-0.45, -0.4], [-0.35, -0.65], [-0.1, -0.75], [-0.3, -0.95], [-0.38, -1.25], [-0.33, -0.95], [-0.3, -0.62], [0, -1], [-0.02, -1.3], [0, -0.98], [0, -0.64], [0.25, -0.95], [0.26, -1.22], [0.25, -0.95], [0.24, -0.64], [0.48, -0.85], [0.5, -1.08], [0.48, -0.86], [0.45, -0.62]],
};
POSE.pinch = POSE.palm.map((v, i) => (i === 4 ? [-0.7, -1.0] : i === 8 ? [-0.68, -1.12] : i === 7 ? [-0.6, -1.3] : i === 6 ? [-0.45, -1.2] : i === 3 ? [-0.65, -0.75] : v));
const A = 4 / 3, s = 0.2;
let now = 2000;
const feed = (pose, u, v, frames) => {
  const C = lab.hands.cfg, pr = C.region / C.gain;
  const px = C.cx + (-1 - (C.xoff ?? 0)) * pr + u * 2 * pr;
  const py = C.cy + (-1 - C.yoff) * pr + v * 2 * pr;
  const mid = [0, -0.5];
  for (let k = 0; k < frames; k++) {
    now += 1000 / 30;
    lab.hands.frame(POSE[pose].map(([x, y]) => ({ x: 1 - (px + ((x - mid[0]) * s) / A), y: py + (y - mid[1]) * s, z: 0 })), now, A, 1);
    lab.step(1 / 60, 2);
  }
};
const stroke = (u0, v0, u1, v1, frames) => {
  for (let k = 0; k < frames; k++) feed('pinch', u0 + (u1 - u0) * (k / (frames - 1)), v0 + (v1 - v0) * (k / (frames - 1)), 1);
};
const snap = () => ({ yaw: +lab.walker.yaw.toFixed(4), pitch: +lab.walker.pitch.toFixed(4), turn: +lab.hands.state.turn.x.toFixed(3), want: +lab.hands.state.wantTurn.x.toFixed(3), pinch: lab.hands.state.pinch, palm: lab.hands.state.palm, mode: lab.hands.state.mode, phase: lab.spells.cleave.phase, cuts: lab.hands.state.cuts, aims: lab.hands.state.aims, resets: lab.hands.state.resets, broken: lab.ruin.broken, zone: lab.hands.cfg.turnZone, region: lab.hands.cfg.region });
`;

async function withPage(url, fn) {
  const b = await chromium.launch({ executablePath: chrome, headless: true, args: flags });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const said = [];
    p.on('pageerror', (e) => said.push(e.message.slice(0, 240)));
    await p.goto(url);
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
    const res = await p.evaluate(new Function(`return (async () => { ${POSE_SRC} ${fn} })();`));
    return { res, said };
  } finally { await b.close(); }
}

// ---- 1. turn behaviour + off-centre / pinch / rebuild / after-turn casts ----
{
  const { res, said } = await withPage(base + '?cleave&capture&nopad&nomusic&hands=sim', `
    const yaw0 = lab.walker.yaw;
    const restYaw = () => { lab.walker.yaw = yaw0; lab.hands.state.turn.x = lab.hands.state.turn.y = 0; lab.hands.state.wantTurn.x = lab.hands.state.wantTurn.y = 0; };
    feed('palm', 0.5, 0.5, 24);
    const centre = snap(); const dCentre = lab.walker.yaw - yaw0;
    restYaw();
    feed('palm', 0.93, 0.5, 30);
    const right = snap(); const dRight = lab.walker.yaw - yaw0;
    restYaw();
    feed('palm', 0.07, 0.5, 30);
    const left = snap(); const dLeft = lab.walker.yaw - yaw0;
    restYaw();
    feed('pinch', 0.93, 0.5, 30);
    const pinchedEdge = snap(); const dPinch = lab.walker.yaw - yaw0;

    // drop an unfinished draw so the next press can take the Cleave out again
    const cancel = () => {
      if (lab.spells.cleave.phase !== 'idle') { lab.spells.release(); lab.spells.cleave.clear(); }
      lab.hands.state.mode = 'idle'; lab.hands.state.coolUntil = 0; lab.hands.state.pinchGo = false;
      lab.hands.state.pinch = false; lab.hands.state.pinchRun = 0;
    };

    // off-centre open palm (in the old "blocked" left band), then pinch-draw across the house
    const cuts0 = lab.hands.state.cuts, broken0 = lab.ruin.broken;
    cancel();
    restYaw();
    feed('palm', 0.12, 0.55, 18);
    const offAim = snap();
    restYaw(); // (the palm at the edge was turning the view; put it back so the stroke crosses the house)
    stroke(0.30, 0.50, 0.74, 0.60, 24);
    feed('palm', 0.74, 0.60, 16);
    for (let i = 0; i < 20; i++) lab.step(1 / 60, 2);
    const offCut = snap();

    // pinch alone, no palm-aim first, from a slightly off-centre place
    cancel();
    const cuts1 = lab.hands.state.cuts;
    // wait out leftover cooldown on the spell
    for (let i = 0; i < 40; i++) lab.step(1 / 60, 2);
    stroke(0.38, 0.48, 0.72, 0.58, 28);
    feed('palm', 0.72, 0.58, 12);
    const pinchOnly = snap();

    // after turning at the edge, move in and pinch-draw
    cancel();
    for (let i = 0; i < 40; i++) lab.step(1 / 60, 2);
    feed('palm', 0.92, 0.5, 20);
    const afterTurn = snap();
    feed('palm', 0.45, 0.5, 18);
    stroke(0.40, 0.50, 0.74, 0.60, 24);
    feed('palm', 0.74, 0.60, 12);
    const afterTurnCut = snap();

    // fist rebuild, then cast again
    lab.hands.state.mode = 'idle'; lab.hands.state.coolUntil = 0;
    feed('fist', 0.5, 0.55, 40);
    const rebuilt = snap();
    for (let i = 0; i < 40; i++) lab.step(1 / 60, 2); // coolMs + spell cooldown
    lab.hands.state.coolUntil = 0;
    feed('palm', 0.34, 0.52, 18);
    stroke(0.34, 0.52, 0.70, 0.62, 24);
    feed('palm', 0.70, 0.62, 12);
    const afterRebuild = snap();

    // a pinch with the wrist foreshortened (hand tilted at the camera): old d(0,9) scale would look open
    lab.spells.cleave.clear(); lab.hands.state.mode = 'idle'; lab.hands.state.coolUntil = 0; lab.hands.state.pinch = false; lab.hands.state.pinchRun = 0;
    for (let i = 0; i < 30; i++) lab.step(1 / 60, 2);
    const tilt = POSE.pinch.map((v, i) => (i === 0 ? [0, -0.7] : v));
    const mid = [0, -0.5];
    const C = lab.hands.cfg, pr = C.region / C.gain, u = 0.5, v = 0.35;
    const px = C.cx + (-1 - (C.xoff ?? 0)) * pr + u * 2 * pr;
    const py = C.cy + (-1 - C.yoff) * pr + v * 2 * pr;
    for (let k = 0; k < 16; k++) {
      now += 1000 / 30;
      lab.hands.frame(tilt.map(([x, y]) => ({ x: 1 - (px + ((x - mid[0]) * s) / A), y: py + (y - mid[1]) * s, z: 0 })), now, A, 0.5);
      lab.step(1 / 60, 2);
    }
    const tilted = { ...snap(), pinch: lab.hands.state.pinch, ratio: +lab.hands.state.ratio.toFixed(3), want: +lab.hands.state.wantTurn.x.toFixed(3) };
    return { dCentre, dRight, dLeft, dPinch, centre, right, left, pinchedEdge, offAim, offCut, cuts0, broken0, pinchOnly, cuts1, afterTurn, afterTurnCut, rebuilt, afterRebuild, tilted };
  `);
  check(res.centre.zone === 0 && res.centre.region > 0.4, 'view turning is off by default, camera box stays large', JSON.stringify({ zone: res.centre.zone, region: res.centre.region }));
  check(Math.abs(res.dCentre) < 0.03 && Math.abs(res.centre.want) < 0.02 && Math.abs(res.centre.turn) < 0.02, 'open hand at the centre does not turn', JSON.stringify({ dYaw: res.dCentre, ...res.centre }));
  check(Math.abs(res.dRight) < 0.03 && Math.abs(res.right.want) < 0.02 && Math.abs(res.right.turn) < 0.02, 'open hand at the right edge does not turn the view', JSON.stringify({ dYaw: res.dRight, ...res.right }));
  check(Math.abs(res.dLeft) < 0.03 && Math.abs(res.left.want) < 0.02 && Math.abs(res.left.turn) < 0.02, 'open hand at the left edge does not turn the view', JSON.stringify({ dYaw: res.dLeft, ...res.left }));
  check(Math.abs(res.dPinch) < 0.03 && res.pinchedEdge.pinch && Math.abs(res.pinchedEdge.want) < 0.02, 'pinch at the right edge does not turn', JSON.stringify({ dYaw: res.dPinch, ...res.pinchedEdge }));
  check(res.offAim.aims > 0 && (res.offAim.phase === 'aim' || res.offAim.mode === 'aim' || res.offCut.cuts > res.cuts0), 'open palm off-centre still starts aim', JSON.stringify(res.offAim));
  check(res.offCut.cuts > res.cuts0 && (res.offCut.broken > res.broken0 || res.offCut.phase === 'strike' || res.offCut.phase === 'idle'), 'off-centre palm then pinch-draw cuts the house', JSON.stringify({ cuts: res.offCut.cuts, broken: res.offCut.broken, phase: res.offCut.phase }));
  check(res.pinchOnly.cuts > res.cuts1 && (res.pinchOnly.broken > 0 || res.pinchOnly.phase === 'strike' || res.pinchOnly.phase === 'idle'), 'a pinch alone, with no palm-aim first, starts a cut', JSON.stringify(res.pinchOnly));
  check(res.afterTurnCut.cuts > res.afterTurn.cuts, 'after a hand at the edge, a pinch-draw still cuts', JSON.stringify({ afterTurn: res.afterTurn, cut: res.afterTurnCut }));
  check(res.rebuilt.resets === 1 || res.rebuilt.mode === 'idle', 'fist rebuilds', JSON.stringify(res.rebuilt));
  check(res.afterRebuild.cuts > res.rebuilt.cuts, 'after a fist rebuild, the cut works again', JSON.stringify({ rebuilt: res.rebuilt, again: res.afterRebuild }));
  check(res.tilted.pinch && res.tilted.ratio < 0.22, 'a foreshortened pinch (wrist close to the knuckles) is still a pinch', JSON.stringify(res.tilted));
  check(Math.abs(res.tilted.want) < 0.05, 'turning is off while the ratio is in the pinch range', JSON.stringify(res.tilted));
  check(said.length === 0, 'no page errors', [...new Set(said)].slice(0, 3).join(' ; '));
}

// ---- 2. a leftover &turnzone= does not enable turning; only an explicit &turn does ----
{
  const { res, said } = await withPage(base + '?cleave&capture&nopad&nomusic&hands=sim&turnzone=0.2', `
    const yaw0 = lab.walker.yaw;
    feed('palm', 0.93, 0.5, 30);
    const edge = snap();
    const dYaw = lab.walker.yaw - yaw0;
    return { zone: lab.hands.cfg.turnZone, dYaw, edge };
  `);
  check(res.zone === 0, '&turnzone= without &turn does not enable turning', String(res.zone));
  check(Math.abs(res.dYaw) < 0.03 && Math.abs(res.edge.want) < 0.02 && Math.abs(res.edge.turn) < 0.02, '&turnzone= alone: an open hand at the edge does not turn', JSON.stringify({ dYaw: res.dYaw, ...res.edge }));
  check(said.length === 0, 'no page errors (&turnzone= alone)', [...new Set(said)].slice(0, 3).join(' ; '));
}
{
  const { res, said } = await withPage(base + '?cleave&capture&nopad&nomusic&hands=sim&turn', `
    const yaw0 = lab.walker.yaw;
    feed('palm', 0.93, 0.5, 30);
    const right = snap(); const dRight = lab.walker.yaw - yaw0;
    return { zone: lab.hands.cfg.turnZone, dRight, right };
  `);
  check(res.zone === 0.2, '&turn enables view turning', String(res.zone));
  check(res.dRight < -0.15 && res.right.want > 0.4 && res.right.palm, '&turn: an open hand at the right edge turns the view right', JSON.stringify({ dYaw: res.dRight, ...res.right }));
  check(said.length === 0, 'no page errors (&turn)', [...new Set(said)].slice(0, 3).join(' ; '));
}

// ---- 3. &rec and ?cleave&clean&hands recording defaults ----
{
  const { res, said } = await withPage(base + '?cleave&capture&nopad&nomusic&hands=sim&rec', `
    const Q = lab.quality;
    return { rec: Q.rec, fps: Q.fps, shadows: Q.shadows, shadow: Q.shadow, sleep: Q.sleepAfter, handFps: Q.handFps, handModel: Q.handModel, handSize: Q.handSize, preview: Q.previewWide, bodyRec: document.body.classList.contains('rec') };
  `);
  check(res.rec && res.fps === 30 && res.shadows === 'off' && res.shadow === 0, '&rec: 30 fps and shadows off', JSON.stringify(res));
  check(res.sleep <= 1.6 && res.handModel === 0 && res.handSize <= 192 && res.preview <= 200 && res.bodyRec, '&rec: earlier sleep, lite hands, smaller preview', JSON.stringify(res));
  check(said.length === 0, 'no page errors (&rec)', [...new Set(said)].slice(0, 3).join(' ; '));
}
{
  const { res, said } = await withPage(base + '?cleave&clean&capture&nopad&nomusic&hands=sim', `
    return { rec: lab.quality.rec, fps: lab.quality.fps, shadows: lab.quality.shadows };
  `);
  check(res.rec && res.fps === 30 && res.shadows === 'off', '?cleave&clean&hands turns recording mode on by default', JSON.stringify(res));
  check(said.length === 0, 'no page errors (clean+hands auto rec)', [...new Set(said)].slice(0, 3).join(' ; '));
}
{
  const { res, said } = await withPage(base + '?cleave&clean&capture&nopad&nomusic&hands=sim&rec=0', `
    return { rec: lab.quality.rec, fps: lab.quality.fps };
  `);
  check(!res.rec && res.fps === 0, '&rec=0 turns recording mode off', JSON.stringify(res));
  check(said.length === 0, 'no page errors (&rec=0)', [...new Set(said)].slice(0, 3).join(' ; '));
}

if (bad) { console.log(`${bad} FAILED`); process.exit(1); }
console.log('ALL PASSED');
