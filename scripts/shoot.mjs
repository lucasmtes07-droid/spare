// Desktop and mobile captures of every page and step. Needs `npm run dev -- --port 5199`. Usage: node scripts/shoot.mjs docs/captures
import { chromium } from 'playwright';
const out = process.argv[2], base = 'http://localhost:5199';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
const errors = [];
await Promise.all([['desktop', 1440, 900], ['mobile', 390, 844]].map(async ([n, width, height]) => {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: n === 'mobile' ? 2 : 1 });
  const open = async (path) => {
    const p = await c.newPage(); p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errors.push(`${n} ${path} ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && errors.push(`${n} ${path} ${m.text().slice(0, 200)}`));
    await p.goto(base + path); await p.evaluate(() => document.fonts.ready); return p;
  };
  const shot = (p, name, o = {}) => p.screenshot({ path: `${out}/${n}-${name}.png`, ...o });
  const wide = async (p, name) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errors.push(`${n} ${name} overflows by ${o}px`); };
  await Promise.all([
    (async () => {
      const p = await open('/'); await p.waitForTimeout(1500); await shot(p, 'hero');
      await p.getByRole('button', { name: 'Forge a demo key' }).click(); await p.waitForTimeout(3300); await shot(p, 'demo-1-forge');
      await p.getByRole('heading', { name: 'Into the press.' }).waitFor(); await p.waitForTimeout(4400); await shot(p, 'demo-2-press');
      await p.getByRole('button', { name: 'Prove it' }).click(); await p.getByText('With one bit').waitFor(); await shot(p, 'demo-3-proved');
      await shot(p, 'home', { fullPage: true }); await wide(p, 'home');
    })(),
    ...['verify', 'spec'].map(async (x) => { const p = await open(`/${x}`); await p.locator('h1').waitFor(); await p.waitForTimeout(500); await shot(p, x); await wide(p, x); }),
    (async () => { const p = await open('/make'); await p.locator('h1').waitFor(); await p.waitForTimeout(1500); await shot(p, 'make-0-no-wallet'); await wide(p, 'make'); })(),
    (async () => {
      const p = await open('/make?burner'); await p.getByRole('button', { name: /Burner/ }).click(); await p.waitForTimeout(1500); await shot(p, 'make-1-sign');
      await p.getByRole('button', { name: 'Make my spare key' }).click(); await p.waitForTimeout(3300); await shot(p, 'make-2-forge');
      await p.getByTestId('memo').waitFor(); await p.waitForTimeout(400); await shot(p, 'make-3-ready', { fullPage: true }); await wide(p, 'make ready');
    })(),
  ]);
}));
console.log(errors.length ? errors.join('\n') : 'no errors, no overflow');
await b.close();
