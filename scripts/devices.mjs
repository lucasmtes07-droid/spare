/**
 * Usage: node scripts/devices.mjs [url] [folder for captures]. Without a url: the production build in dist.
 * 1. Mobile load time in Chrome, on a slowed network and processor. 2. The demo in Chrome, Safari's engine and an
 * iPhone-sized WebKit, with and without WebGL.
 */
import { chromium, devices, webkit } from 'playwright';
import { preview } from 'vite';
const [url, out] = process.argv.slice(2);
const local = url ? null : await preview({ preview: { port: 0 }, logLevel: 'error' });
const base = url || `http://localhost:${local.httpServer.address().port}`;
const chrome = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
let failed = 0;
for (const [name, mbps, rtt] of [['4G', 9, 85], ['slow 4G', 1.6, 150]]) {
  const p = await (await chrome.newContext({ ...devices['iPhone 15'], defaultBrowserType: undefined })).newPage(), cdp = await p.context().newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: mbps * 125000, uploadThroughput: 90000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript(() => {
    const t0 = window.t = {}, watch = () => {
      const i = document.querySelector('.keyring'), c = document.querySelector('.hero canvas.live');
      if (!t0.image && i?.complete && i.naturalWidth) t0.image = performance.now();
      if (!t0.scene && c) t0.scene = performance.now();
      requestAnimationFrame(watch);
    }; watch();
  });
  await p.goto(base); await p.waitForTimeout(7000);
  const t = await p.evaluate(() => ({ ...window.t, still: Boolean(document.querySelector('.keyring')) }));
  const shown = Math.min(t.image ?? 1e9, t.scene ?? 1e9);
  console.log(`${name}, processor 4x slower: key ring visible at ${(shown / 1000).toFixed(1)} s, ${t.scene ? `3D at ${(t.scene / 1000).toFixed(1)} s` : 'image kept'}`);
  if (shown > 3000) failed++;
  await p.close();
}
await chrome.close();
const block = () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); }; };
const iphone = devices['iPhone 15'], desk = { viewport: { width: 1440, height: 900 } };
const cases = [['chrome', chromium, desk], ['safari', webkit, desk], ['iphone', webkit, iphone]].flatMap(([n, e, o]) => [[n, e, o, true], [`${n}-no-webgl`, e, o, false]]);
await Promise.all(cases.map(async ([name, engine, options, gl]) => {
  const b = await engine.launch(engine === chromium ? { channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] } : {});
  try {
    const p = await (await b.newContext(options)).newPage(), errors = []; p.setDefaultTimeout(25000);
    if (!gl) await p.addInitScript(block);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base); await p.waitForTimeout(3500);
    const hero = await p.evaluate(() => (document.querySelector('.hero canvas.live') ? '3D' : document.querySelector('.keyring')?.naturalWidth ? 'image' : 'EMPTY'));
    if (out) await p.screenshot({ path: `${out}/${name}-hero.png` });
    await p.getByRole('button', { name: 'Forge a demo key' }).click(); await p.waitForTimeout(3200);
    if (out) await p.screenshot({ path: `${out}/${name}-forge.png` });
    await p.getByRole('button', { name: 'Prove it' }).click(); await p.getByText('With one bit').waitFor();
    if (out) await p.screenshot({ path: `${out}/${name}-ready.png` });
    const bench = await p.evaluate(() => (document.querySelector('.floor canvas.live') ? '3D' : document.querySelector('.floor .plate-still img')?.naturalWidth ? 'image' : 'EMPTY'));
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), valid = await p.locator('.stations .valid').count();
    const good = hero !== 'EMPTY' && bench !== 'EMPTY' && valid === 3 && wide <= 0 && !errors.length && (gl || (hero === 'image' && bench === 'image'));
    if (!good) failed++;
    console.log(good ? 'ok  ' : 'FAIL', name, `hero ${hero}, bench ${bench}, ${valid}/3 valid`, wide > 0 ? `overflow ${wide}` : '', errors.join(' | '));
  } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); } finally { await b.close(); }
}));
await local?.close(); process.exit(failed ? 1 : 0);
