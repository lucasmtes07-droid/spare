/**
 * Seal, feed, share card and verify, end to end, against a fake Solana node. The site, the Worker and /api are the real
 * ones; only the chain is simulated. Usage: npm run e2e [folder for captures]
 */
import { createServer } from 'node:http';
import { VersionedTransaction } from '@solana/web3.js';
import { chromium } from 'playwright';
import { createServer as vite } from 'vite';

const out = process.argv[2], chain = new Map();
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58 = (b) => { let n = BigInt('0x' + Buffer.from(b).toString('hex')), s = ''; while (n) { s = B58[Number(n % 58n)] + s; n /= 58n; } return s; };
const ctx = (value) => ({ context: { slot: 1 }, value });
const methods = {
  getBalance: () => ctx(1e9), getBlockHeight: () => 100,
  getLatestBlockhash: () => ctx({ blockhash: '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM', lastValidBlockHeight: 250 }),
  sendTransaction: ([raw]) => { const tx = VersionedTransaction.deserialize(Buffer.from(raw, 'base64')), id = b58(tx.signatures[0]); chain.set(id, { tx, time: Math.floor(Date.now() / 1000) }); return id; },
  getSignatureStatuses: ([ids]) => ctx(ids.map((i) => (chain.has(i) ? { slot: 1, confirmations: 1, err: null, confirmationStatus: 'confirmed' } : null))),
  getSignaturesForAddress: ([a]) => [...chain].filter(([, { tx }]) => tx.message.staticAccountKeys.some((k) => k.toBase58() === a)).map(([signature, { tx, time }]) => ({ signature, slot: 1, err: null, blockTime: time, confirmationStatus: 'confirmed', memo: `[73] ${Buffer.from(tx.message.compiledInstructions[0].data)}` })),
  getTransaction: ([id]) => { const f = chain.get(id); if (!f) return null; const m = f.tx.message; return { slot: 1, blockTime: f.time, version: 'legacy', meta: { err: null, fee: 5000, innerInstructions: [], preBalances: [], postBalances: [], logMessages: [] }, transaction: { signatures: [id], message: { header: m.header, accountKeys: m.staticAccountKeys.map(String), recentBlockhash: m.recentBlockhash, instructions: m.compiledInstructions.map((i) => ({ programIdIndex: i.programIdIndex, accounts: i.accountKeyIndexes, data: b58(i.data) })) } } }; },
};
const node = createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const { id, method, params } = JSON.parse(body);
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(methods[method] ? { jsonrpc: '2.0', id, result: methods[method](params) } : { jsonrpc: '2.0', id, error: { code: -32601, message: method } }));
}).listen(0);
await new Promise((r) => node.once('listening', r));
process.env.SOLANA_RPC_URL = `http://localhost:${node.address().port}`;
delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.KV_REST_API_URL;
const server = await vite({ server: { port: 0 }, cacheDir: 'node_modules/.vite-e2e', logLevel: 'error' }); await server.listen();
const base = `http://localhost:${server.httpServer.address().port}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
let failed = 0;
const check = (name, ok) => { console.log(ok ? 'ok  ' : 'FAIL', name); if (!ok) failed++; };
try {
  // 1. The demo: no wallet, no call to our API with data, nothing stored.
  const d = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), calls = [];
  d.setDefaultTimeout(20000);
  d.on('pageerror', (e) => check(`demo page error: ${e.message}`, false));
  d.on('request', (r) => { if (r.method() !== 'GET') calls.push(r.url()); });
  await d.goto(base); await d.locator('.hero').waitFor(); await d.getByRole('button', { name: 'Forge a demo key' }).click(); await d.getByRole('button', { name: 'Skip the show' }).click();
  await d.getByRole('button', { name: 'Prove it' }).click(); await d.getByText('With one bit').waitFor();
  check('demo: three valid proofs', (await d.locator('.stations .valid').count()) === 3);
  check('demo: the tree ends in the root', /^[0-9a-f]{64}$/.test(await d.locator('.top-root').textContent()));
  check('demo: nothing sent, nothing stored', calls.length === 0 && (await d.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)) === 0);
  check('with no seals the counter says 0', await d.getByRole('heading', { name: '0 wallets have a spare key' }).isVisible());
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => check(`page error: ${e.message}`, false));
  const shot = (n) => out && p.screenshot({ path: `${out}/${n}.png` });
  await p.goto(`${base}/app?burner`);
  await p.getByRole('button', { name: /Burner/ }).click();
  await p.getByRole('button', { name: 'Derive my keys' }).click();
  await p.getByRole('button', { name: 'Skip the show' }).click();
  const memo = await p.getByTestId('memo').textContent();
  await p.getByRole('button', { name: 'Seal on Solana' }).click();
  await p.getByRole('heading', { name: 'Sealed', exact: true }).waitFor();
  const root = await p.getByTestId('root').textContent();
  check('one transaction, holding only the memo shown', chain.size === 1 && [...chain.values()].every(({ tx }) => tx.message.compiledInstructions.length === 1 && String(Buffer.from(tx.message.compiledInstructions[0].data)) === memo));
  check('the sealed root is the one shown', memo === `SPARE:v1:${root}`);
  check('the X link carries the root', decodeURIComponent(await p.getByRole('link', { name: 'Post on X' }).getAttribute('href')).includes(`${root.slice(0, 4)}…${root.slice(-4)}`));
  // 2. The front page, open all along in another tab, receives the seal.
  await d.getByRole('heading', { name: '1 wallet has a spare key' }).waitFor();
  check('the seal arrives live, and its tag falls', (await d.locator('.terminal li.fresh').count()) === 1);
  await d.locator(`.latest [aria-label$="${root}"]`).first().waitFor(); check('the plate is engraved again with the new root', true);
  if (out) { await d.locator('.latest').scrollIntoViewIfNeeded(); await d.waitForTimeout(600); await d.screenshot({ path: `${out}/desktop-live-plate.png` }); await d.locator('.log').scrollIntoViewIfNeeded(); await d.waitForTimeout(400); await d.screenshot({ path: `${out}/desktop-log.png` }); }
  await p.bringToFront(); await p.waitForTimeout(1200); await shot('desktop-app-4-sealed');
  const [card] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save the image' }).click()]);
  if (out) await card.saveAs(`${out}/share-card.png`);
  check('the share card is a PNG', card.suggestedFilename().endsWith('.png'));
  const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export public keys' }).click()]);
  let json = ''; for await (const c of await file.createReadStream()) json += c;
  const data = JSON.parse(json);
  check('the export has the root and the transaction', data.root === root && data.transaction.includes([...chain.keys()][0]));
  // Inside the app, so that the burner wallet survives.
  check('the app shows the wallet, and the result links to Solscan', /Burner Wallet connected/.test(await p.getByTestId('connection').textContent()) && (await p.getByRole('link', { name: 'on Solscan' }).getAttribute('href')).startsWith(`https://solscan.io/tx/${[...chain.keys()][0]}`));
  await p.getByRole('link', { name: 'Verify', exact: true }).click();
  await p.getByRole('textbox').fill(data.wallet); await p.getByRole('button', { name: 'Read the chain' }).click();
  check('verify reads the root from chain', (await p.getByTestId('chain-root').textContent()) === root);
  await p.getByRole('button', { name: 'Sign again and compare' }).click();
  check('signing again rebuilds the root', (await p.getByTestId('match').textContent()) === 'Match ✓');
  await shot('desktop-verify-match');
  await p.getByRole('link', { name: 'SPARE', exact: true }).click();
  await p.getByRole('heading', { name: '1 wallet has a spare key' }).waitFor();
  check('the seal is in the live feed', (await p.locator('.terminal li').count()) === 1);
  await p.getByRole('link', { name: 'Status' }).first().click(); await p.getByText('Answering').waitFor();
  check('status: RPC, last seal and count come from the chain', /at block 100/.test(await p.getByTestId('rpc').textContent()) && /Wallets with a seal\s*1/.test(await p.locator('.status dl').innerText()));
  await p.goto(`${base}/docs`); await p.getByRole('heading', { name: 'Overview' }).waitFor(); await p.keyboard.press('/'); await p.keyboard.type('empty leaf'); await p.keyboard.press('Enter');
  await p.waitForURL('**/docs/merkle-commitment#the-empty-leaf'); check('docs: search opens the right section', true);
  for (const [from, to] of [['make', 'app'], ['verify', 'app/verify'], ['spec', 'docs/key-derivation']]) { await p.goto(`${base}/${from}`); await p.waitForURL(`${base}/${to}`); }
  check('old addresses still work', true);
  await p.goto(base); await p.locator('.hero').waitFor();
  const stored = await p.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  check('the browser stores only the wallet name', stored === '[{"walletName":"\\"Burner Wallet\\""},{},""]');
  if (out) { await p.addStyleTag({ content: '.top,.telemetry{display:none!important}' }); await p.setViewportSize({ width: 1200, height: 630 }); await p.mouse.move(600, 620); await p.waitForTimeout(1500); await p.screenshot({ path: 'public/og.png' }); }
} catch (e) { check(e.message.split('\n')[0], false); } finally { await browser.close(); await server.close(); node.close(); }
process.exit(failed ? 1 : 0);
