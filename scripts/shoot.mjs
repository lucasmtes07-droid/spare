// Walks the whole path with the burner wallet and takes captures. Needs `npm run dev -- --port 5199`.
import { chromium } from 'playwright';
const out = process.argv[2], base = 'http://localhost:5199';
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
const errors = [];
await Promise.all([['desktop', 1440, 900], ['mobile', 390, 844]].map(async ([n, width, height]) => {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: n === 'mobile' ? 2 : 1 });
  const open = async (path) => {
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(`${n} ${path} ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && errors.push(`${n} ${path} ${m.text().slice(0, 200)}`));
    await p.goto(base + path); await p.evaluate(() => document.fonts.ready); return p;
  };
  const shot = (p, name, o = {}) => p.screenshot({ path: `${out}/${n}-${name}.png`, ...o });
  const wide = async (p, name) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errors.push(`${n} ${name} overflows by ${o}px`); };
  await Promise.all([
    (async () => { const p = await open('/'); await p.waitForTimeout(1800); await shot(p, 'home', { fullPage: true }); await wide(p, 'home'); if (n === 'desktop') await shot(p, 'hero'); })(),
    ...['verify', 'spec'].map(async (x) => { const p = await open(`/${x}`); await shot(p, x); await wide(p, x); }),
    (async () => {
      const p = await open('/make?burner'); await p.waitForTimeout(1000); await shot(p, 'make-1-connect');
      await p.getByRole('button', { name: /Burner/ }).click(); await p.waitForTimeout(300); await shot(p, 'make-2-sign');
      await p.getByRole('button', { name: 'Make my spare key' }).click();
      for (const [i, t] of [1100, 2000, 2000].entries()) { await p.waitForTimeout(t); await shot(p, `make-3-pour${i + 1}`); }
      await p.waitForTimeout(3600); await shot(p, 'make-4-engrave');
      await p.getByTestId('memo').waitFor(); await p.waitForTimeout(500); await shot(p, 'make-5-ready');
      await p.getByRole('button', { name: 'Prove it' }).click(); await p.getByText('With one bit').waitFor(); await shot(p, 'make-6-proof', { fullPage: true }); await wide(p, 'make');
    })(),
  ]);
}));
console.log(errors.length ? errors.join('\n') : 'no errors, no overflow');
await b.close();
