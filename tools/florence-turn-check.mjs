// Florence: an open hand at the camera region's edge turns the view; the centre does not; a pinch at the edge does not.
//   node tools/florence-turn-check.mjs [--gpu]     (unset SMC_URL for local dist at 5550)
import { chromium } from 'playwright-core';
const gpu = process.argv.includes('--gpu');
const flags = [...(gpu ? ['--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']), '--mute-audio'];
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: flags });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const said = [];
  p.on('pageerror', (e) => said.push(e.message.slice(0, 240)));
  await p.goto((process.env.SMC_URL ?? 'http://127.0.0.1:5550/') + '?cleave&capture&nopad&nomusic&hands=sim');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const res = await p.evaluate(() => {
    const POSE = {
      palm: [[0, 0], [-0.3, -0.15], [-0.55, -0.3], [-0.75, -0.45], [-0.95, -0.55], [-0.3, -0.95], [-0.35, -1.35], [-0.37, -1.6], [-0.38, -1.85], [0, -1], [0, -1.45], [0, -1.72], [0, -2], [0.25, -0.95], [0.28, -1.35], [0.3, -1.6], [0.31, -1.82], [0.48, -0.85], [0.55, -1.15], [0.58, -1.35], [0.6, -1.52]],
    };
    POSE.pinch = POSE.palm.map((v, i) => (i === 4 ? [-0.7, -1.0] : i === 8 ? [-0.68, -1.12] : i === 7 ? [-0.6, -1.3] : i === 6 ? [-0.45, -1.2] : i === 3 ? [-0.65, -0.75] : v));
    const A = 4 / 3, s = 0.2;
    let now = 2000;
    const feedPalm = (pose, u, v, frames) => {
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
    const snap = () => ({ yaw: +lab.walker.yaw.toFixed(4), pitch: +lab.walker.pitch.toFixed(4), turn: { x: +lab.hands.state.turn.x.toFixed(3), y: +lab.hands.state.turn.y.toFixed(3) }, want: { x: +lab.hands.state.wantTurn.x.toFixed(3), y: +lab.hands.state.wantTurn.y.toFixed(3) }, pinch: lab.hands.state.pinch, palm: lab.hands.state.palm, fist: lab.hands.state.fist, mode: lab.hands.state.mode, phase: lab.spells.cleave.phase });
    const rest = () => { lab.walker.yaw = yaw0; lab.walker.pitch = pitch0; lab.hands.state.turn.x = lab.hands.state.turn.y = 0; lab.hands.state.wantTurn.x = lab.hands.state.wantTurn.y = 0; };
    const yaw0 = lab.walker.yaw, pitch0 = lab.walker.pitch;
    feedPalm('palm', 0.5, 0.5, 24);
    const centre = snap();
    const yawC = lab.walker.yaw, pitchC = lab.walker.pitch;
    rest();
    feedPalm('palm', 0.93, 0.5, 30);
    const right = snap();
    const yawR = lab.walker.yaw, pitchR = lab.walker.pitch;
    rest();
    feedPalm('palm', 0.07, 0.5, 30);
    const left = snap();
    const yawL = lab.walker.yaw;
    rest();
    feedPalm('pinch', 0.93, 0.5, 30);
    const pinched = snap();
    const yawP = lab.walker.yaw;
    return { yaw0, centre, right, left, pinched, dCentre: yawC - yaw0, dRight: yawR - yaw0, dLeft: yawL - yaw0, dPinch: yawP - yaw0, dPitchC: pitchC - pitch0, dPitchR: pitchR - pitch0 };
  });
  check(Math.abs(res.dCentre) < 0.03 && Math.abs(res.centre.turn.x) < 0.05, 'open hand at the centre does not turn', JSON.stringify({ dYaw: res.dCentre, ...res.centre }));
  check(res.dRight < -0.15 && res.right.want.x > 0.4 && res.right.palm && !res.right.pinch, 'open hand at the right edge turns the view right', JSON.stringify({ dYaw: res.dRight, ...res.right }));
  check(res.dLeft > 0.15 && res.left.want.x < -0.4 && res.left.palm, 'open hand at the left edge turns the view left', JSON.stringify({ dYaw: res.dLeft, ...res.left }));
  check(Math.abs(res.dPinch) < 0.05 && res.pinched.pinch && Math.abs(res.pinched.want.x) < 0.05, 'pinch at the right edge does not turn', JSON.stringify({ dYaw: res.dPinch, ...res.pinched }));
  check(said.length === 0, 'no page errors', [...new Set(said)].slice(0, 3).join(' ; '));
} finally { await b.close(); }
if (bad) { console.log(`${bad} FAILED`); process.exit(1); }
console.log('ALL PASSED');
