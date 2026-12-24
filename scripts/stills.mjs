/** Renders the still images from the real scenes, and the metal textures. Run it after changing a scene: npm run stills */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0 }, cacheDir: 'node_modules/.vite-stills', logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
const page = await (await browser.newContext({ viewport: { width: 2500, height: 1500 }, reducedMotion: 'reduce' })).newPage();
await page.goto(`http://localhost:${server.httpServer.address().port}/spec`); await page.waitForTimeout(1500);
const images = await page.evaluate(async () => {
  const canvas = (w, h) => { const c = document.createElement('canvas'); Object.assign(c.style, { position: 'fixed', top: 0, left: 0, width: `${w}px`, height: `${h}px` }); document.body.append(c); return c; };
  const out = {};
  const keys = await import('/src/scene/keys.ts');
  // Same numbers as .keyring in the theme: scale 1.3, ring centre at 50% 21%.
  const k = canvas(1400, 1400); for (const [n, v] of [['--kx', 0.5], ['--ky', 0.21], ['--ks', 1.3]]) k.style.setProperty(n, v);
  const ring = keys.hangKeyring(k, keys.VAULT); await new Promise((r) => setTimeout(r, 300)); ring.render(); out['stills/keyring'] = k.toDataURL('image/webp', 0.86);
  const b = canvas(2400, 1000), shop = await (await import('/src/scene/workshop.ts')).openWorkshop(b); await new Promise((r) => setTimeout(r, 300));
  shop.bench.visible = false; // The page draws the bench top itself, from edge to edge.
  shop.render(); out['stills/bench-empty'] = b.toDataURL('image/webp', 0.8);
  for (let i = 0; i < 3; i++) await shop.pour(i, () => {}); await new Promise((r) => setTimeout(r, 300));
  shop.render(); out['stills/bench-keys'] = b.toDataURL('image/webp', 0.8);
  const p = canvas(1611, 700), s = keys.stage(p, { ...keys.VAULT, shadow: 0 }), plate = await keys.makePlate(keys.VAULT);
  s.scene.add(plate.mesh); s.renderer.setPixelRatio(1); s.renderer.setSize(1611, 700, false); s.camera.aspect = 1611.2 / 699.6; s.camera.position.z = 8.42; s.camera.updateProjectionMatrix();
  s.renderer.render(s.scene, s.camera); out['stills/plate'] = p.toDataURL('image/webp', 0.86);
  // Brushed steel: long horizontal strokes, neutral grey, tileable across.
  const t = document.createElement('canvas'); t.width = 1024; t.height = 640; const g = t.getContext('2d');
  let n = 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 9000; i++) { const x = rnd() * 1024, y = rnd() * 640, l = 80 + rnd() * 520, c = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${c},${c},${c},${rnd() * 0.09})`; for (const o of [0, -1024]) g.fillRect(x + o, y, l, rnd() * 1.5 + 0.4); }
  out['tex/brushed'] = t.toDataURL('image/webp', 0.55);
  return out;
});
for (const [name, url] of Object.entries(images)) { const data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`public/${name}.webp`, data); console.log(name, `${(data.length / 1024).toFixed(0)} kB`); }
await browser.close(); await server.close();
