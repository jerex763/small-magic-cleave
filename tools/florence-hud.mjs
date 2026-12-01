// Florence's cut: one still of the page as a person sees it (HUD and all), to check what ?clean takes away.
//   node tools/florence-hud.mjs <WxH> <name> [url params]     (CHROME, SHOTS as for florence-shots.mjs; --gpu)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const [size = '1280x720', name = 'hud', extra = ''] = plain, [W, H] = size.split('x').map(Number);
const OUT = (process.env.SHOTS ?? fileURLToPath(new URL('../../shots/', import.meta.url))).replace(/[\\/]?$/, '/'); mkdirSync(OUT, { recursive: true });
const gpu = args.includes('--gpu');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: gpu ? ['--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-gpu'] : ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`http://127.0.0.1:5550/?cleave&nomusic${extra}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 300000 });
  await p.evaluate(() => lab.begin());
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}${name}.jpg`, quality: 88 });
  const vis = await p.evaluate(() => [...document.querySelectorAll('body > div')].filter((d) => d.offsetParent !== null && getComputedStyle(d).display !== 'none').map((d) => d.id || d.className));
  console.log('visible:', JSON.stringify(vis), 'spell:', await p.evaluate(() => lab.spells.selected), errors.length ? 'errors: ' + errors.join(' | ') : 'no errors');
} finally { await b.close(); }
