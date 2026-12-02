// Florence: R and a fist rebuild the house only — the player keeps their place and view.
// If they would be inside the rebuilt house, they are stepped out. Run against dist/ at 5550 (unset SMC_URL).
//   node tools/florence-rebuild-check.mjs [--gpu]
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
  await p.goto((process.env.SMC_URL ?? 'http://127.0.0.1:5550/') + '?cleave&nomusic&hands=sim');
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const pose = () => p.evaluate(() => {
    const w = lab.walker, mid = { x: w.feet.x, y: w.feet.y + 0.9, z: w.feet.z };
    return { x: +w.feet.x.toFixed(3), y: +w.feet.y.toFixed(3), z: +w.feet.z.toFixed(3), yaw: +w.yaw.toFixed(4), pitch: +w.pitch.toFixed(4), broken: lab.ruin.broken, inside: lab.ruin.touches(mid, 0.3), phase: lab.spells.cleave.phase };
  });
  const near = (a, b, e = 0.08) => Math.hypot(a.x - b.x, a.z - b.z) < e && Math.abs(a.yaw - b.yaw) < 0.01 && Math.abs(a.pitch - b.pitch) < 0.01;
  const waitRebuilt = async () => {
    let last;
    for (let i = 0; i < 20; i++) { last = await pose(); if (last.broken === 0) return last; await p.waitForTimeout(150); }
    return last;
  };
  await p.waitForTimeout(600);
  const start = await pose();
  // walk away from the start, then look a little to the side
  await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    lab.input.override = () => ({ move: { x: 0, y: 1 }, walk: false, sprint: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, dash: false, spell: 0, resetHold: 0, strafe: false, device: 'keyboard' });
    await wait(900);
    lab.input.override = null;
    lab.walker.yaw += 0.35; lab.walker.pitch += 0.12;
  });
  const away = await pose();
  check(Math.hypot(away.x - start.x, away.z - start.z) > 1.5, 'walked away from the start', `${start.x},${start.z} -> ${away.x},${away.z}`);
  // Shift must not dash or sprint
  await p.evaluate(() => { lab.walker.vel.set(0, 0, 0); lab.walker.speed = 0; });
  const beforeShift = await pose();
  await p.keyboard.down('ShiftLeft');
  await p.waitForTimeout(250);
  await p.keyboard.up('ShiftLeft');
  await p.waitForTimeout(400);
  const afterShift = await pose();
  check(Math.hypot(afterShift.x - beforeShift.x, afterShift.z - beforeShift.z) < 0.15, 'Shift does not dash', `${JSON.stringify(beforeShift)} -> ${JSON.stringify(afterShift)}`);
  // cut the house (so a rebuild does something), then R
  await p.evaluate(() => { lab.walker.vel.set(0, 0, 0); lab.walker.speed = 0; lab.ruin.blast(new lab.THREE.Vector3(-10, lab.world.ground(-10, 30) + 2, 30), 8, 3); });
  await p.waitForTimeout(800);
  const broke = await pose();
  check(broke.broken > 20, 'the house was broken before rebuild', `broken ${broke.broken}`);
  await p.evaluate(() => { lab.walker.vel.set(0, 0, 0); lab.walker.speed = 0; });
  const beforeR = await pose();
  await p.keyboard.press('KeyR');
  const afterR = await waitRebuilt();
  check(afterR.broken === 0, 'R rebuilt the house', `broken ${afterR.broken}`);
  check(near(afterR, beforeR), 'R kept position and view', `${JSON.stringify(beforeR)} -> ${JSON.stringify(afterR)}`);
  // stand inside the footprint, rebuild, must be pushed out and not overlapping, view kept
  await p.evaluate(() => {
    lab.walker.place(-10, 30.3, lab.walker.yaw);
    lab.walker.pitch = 0.15;
  });
  const inHouse = await pose();
  const yaw0 = inHouse.yaw, pitch0 = inHouse.pitch;
  await p.evaluate(() => { lab.ruin.blast(new lab.THREE.Vector3(-10, lab.world.ground(-10, 30) + 2, 30), 8, 3); });
  await p.waitForTimeout(400);
  await p.keyboard.press('KeyR');
  const nudged = await waitRebuilt();
  const outPad = Math.abs(nudged.x + 10) >= 4.9 + 0.6 || Math.abs(nudged.z - 30.0) >= 4.0 + 0.6;
  check(outPad && !nudged.inside, 'standing in the house, R steps them out and they do not overlap it', JSON.stringify(nudged));
  check(Math.abs(nudged.yaw - yaw0) < 0.01 && Math.abs(nudged.pitch - pitch0) < 0.01, 'view is unchanged after the nudge', `yaw ${yaw0}->${nudged.yaw} pitch ${pitch0}->${nudged.pitch}`);
  // fist-hold path (lab.reset is what the fist calls)
  await p.evaluate(() => {
    lab.walker.place(-6, 38, 1.1);
    lab.walker.pitch = -0.2;
    lab.reset();
  });
  const fist = await pose();
  check(Math.abs(fist.x + 6) < 0.08 && Math.abs(fist.z - 38) < 0.08 && Math.abs(fist.yaw - 1.1) < 0.01 && Math.abs(fist.pitch + 0.2) < 0.01, 'fist/reset outside the house leaves them there', JSON.stringify(fist));
  check(said.length === 0, 'no page errors', [...new Set(said)].slice(0, 3).join(' ; '));
} finally { await b.close(); }
if (bad) { console.log(`${bad} FAILED`); process.exit(1); }
console.log('ALL PASSED');
