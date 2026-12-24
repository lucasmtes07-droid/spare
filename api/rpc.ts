import { VersionedTransaction } from '@solana/web3.js';
import { sealsOf } from '../src/core/seal.js';
import { rpcUrl } from './_lib/env.js';
import { guarded, json, limited } from './_lib/http.js';

const READS = new Set(['getLatestBlockhash', 'getBlockHeight', 'getBalance', 'getSignatureStatuses', 'getSignaturesForAddress', 'getTransaction']);

/** Relays only what the site needs, so the Helius key cannot be used for anything else. */
export const POST = guarded(async (request) => {
  if (await limited(request, 'rpc', 120)) return json({ error: 'Too many requests. Wait a minute.' }, 429);
  const text = await request.text();
  if (text.length > 4096) return json({ error: 'Request too large.' }, 413);
  let call: { method?: string; params?: unknown[] } | null = null;
  try { call = JSON.parse(text); } catch { /* handled below */ }
  if (!call?.method || !(READS.has(call.method) || (call.method === 'sendTransaction' && isSeal(call.params?.[0])))) {
    return json({ error: 'This call is not allowed.' }, 403);
  }
  const upstream = await fetch(rpcUrl(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
  return new Response(upstream.body, { status: upstream.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
});

function isSeal(encoded: unknown): boolean {
  try {
    return sealsOf(VersionedTransaction.deserialize(Buffer.from(String(encoded), 'base64')).message).length === 1;
  } catch { return false; }
}
