// Florence's cut: stills of the Cleave on the lone cottage (?cleave&clean), headless, the clock stepped by hand.
//   node tools/florence-shots.mjs <WxH> <prefix> [--tilt=deg] [--span=rad] [--extra=url params]
// Served dist/ at http://127.0.0.1:5550/. Stills go to ../shots/<prefix>-*.jpg (read from the canvas itself).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const args = process.argv.slice(2), flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [size = '960x540', prefix = 'land'] = args.filter((a) => !a.startsWith('--'));
const [W, H] = size.split('x').map(Number), tilt = Number(flag('tilt', '-18')), span = Number(flag('span', '0.5'));
const OUT = (process.env.SHOTS ?? fileURLToPath(new URL('../../shots/', import.meta.url))).replace(/[\\/]?$/, '/'); mkdirSync(OUT, { recursive: true });
// (--gpu: the machine's own graphics card, as on a desktop; else SwiftShader, as on a box with none)
const gpu = args.includes('--gpu');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: gpu ? ['--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader'] });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) errors.push(m.text().slice(0, 200)); if (m.type() === 'info') log('page:', m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:5550/?cleave&clean&capture&nopad&nomusic&q=${flag('q', 'medium')}${flag('extra', '')}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 300000 });
  log('ready', JSON.stringify(await p.evaluate(() => ({ ruin: !!lab.ruin, sel: lab.spells.selected, cleave: !!lab.spells.cleave, pos: lab.walker.feet.toArray().map((v) => +v.toFixed(1)), fov: +lab.camera.fov.toFixed(1) }))));
  const grab = async (name, n = 1) => {
    const d = await p.evaluate((n) => { lab.step(1 / 60, n); return lab.renderer.domElement.toDataURL('image/jpeg', 0.9); }, n);
    writeFileSync(`${OUT}${prefix}-${name}.jpg`, Buffer.from(d.split(',')[1], 'base64')); log('shot', name);
  };
  await grab('0-before', 2);
  await p.evaluate(({ tilt, span }) => {
    const C = lab.spells.cleave, tl = (tilt * Math.PI) / 180;
    lab.spells.press(); lab.step(1 / 60, 2); lab.spells.release(); lab.step(1 / 60, 14);
    C.steer(-span * 0.5 * Math.cos(tl), -Math.sin(tl) * span * 0.5); lab.step(1 / 60, 8);
    let was = 0;
    window.__sweep = (u) => { C.steer((u - was) * span * Math.cos(tl), Math.sin(tl) * (u - was) * span); was = u; };
  }, { tilt, span });
  await grab('1-slowmo-aim', 1);
  await p.evaluate(() => { lab.spells.press(); lab.step(1 / 60, 1); });
  for (let i = 1; i <= 30; i++) { if (i === 18) { await p.evaluate((u) => window.__sweep(u), i / 30); await grab('2-mid-trail', 1); } else await p.evaluate((u) => { window.__sweep(u); lab.step(1 / 60, 1); }, i / 30); }
  await grab('3-drawn', 1);
  await p.evaluate(() => { lab.spells.release(); });
  const frames = [[6, '4-release'], [14, '5-flash'], [30, '6-cut-glow'], [60, '7-lift'], [100, '8-hang'], [160, '9-falling'], [320, '10-collapsed']];
  let at = 0;
  for (const [f, name] of frames) { await grab(name, f - at); at = f; }
  log('cut:', JSON.stringify(await p.evaluate(() => ({ stats: lab.spells.cleave.stats, broken: lab.ruin.broken, fallen: lab.ruin.fallen }))));
  // R: built again, and stood where it is seen from
  await p.evaluate(() => { lab.reset(); lab.step(1 / 60, 30); });
  await grab('11-rebuilt', 1);
  log(errors.length ? `errors: ${[...new Set(errors)].join(' | ')}` : 'no errors');
} finally { await b.close(); }
