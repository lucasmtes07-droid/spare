import { Connection } from '@solana/web3.js';
import { sealsIn } from '../src/core/seal.js';
import { NETWORK, rpcUrl } from './_lib/env.js';
import { guarded, json, limited } from './_lib/http.js';
import { hasDatabase, store } from './_lib/store.js';

/** `count: null` means that no database is connected, so nobody can say how many. Never sent as 0. */
export const GET = guarded(async () =>
  process.env.VERCEL && !hasDatabase() ? json({ network: NETWORK, count: null, latest: [] }) : json({ network: NETWORK, ...(await store().live(12)) }, 200, { 'cache-control': 'public, max-age=0, s-maxage=4, stale-while-revalidate=20' }));

/** Body: { signature }. Nothing the caller says is trusted: wallet, root and time are read from chain. */
export const POST = guarded(async (request) => {
  if (await limited(request, 'seal', 20)) return json({ error: 'Too many requests. Wait a minute.' }, 429);
  const body = (await request.json().catch(() => null)) as { signature?: unknown } | null;
  const signature = body?.signature;
  if (typeof signature !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature)) return json({ error: 'Send a transaction signature.' }, 400);
  const tx = await new Connection(rpcUrl(), { commitment: 'confirmed', fetch: (url, init) => fetch(url, init) }).getTransaction(signature, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 });
  if (!tx) return json({ error: 'Transaction not found yet.' }, 404);
  const [seal] = sealsIn(tx);
  if (!seal || !tx.blockTime) return json({ error: 'This transaction does not hold a SPARE seal.' }, 422);
  await store().add({ ...seal, signature, time: tx.blockTime });
  return json({ ok: true });
});
