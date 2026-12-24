// Captures of the design mock-ups. Needs `npm run dev -- --port 5199`.
import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
await Promise.all(['a', 'b'].flatMap((d) => [['desktop', 1440, 900], ['mobile', 390, 844]].map(async ([n, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: n === 'mobile' ? 2 : 1 });
  p.on('pageerror', (e) => console.log(d, n, 'ERROR', e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(d, n, m.text().slice(0, 200)));
  await p.goto(`http://localhost:5199/design/${d}.html`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
  if (n === 'desktop') { await p.screenshot({ path: `${out}/${d}-hero.png` }); await p.locator('.seal').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('.seal').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${d}-live.png` }); }
  else await p.screenshot({ path: `${out}/${d}-mobile.png`, fullPage: true });
  console.log(d, n, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
})));
await b.close();
