/**
 * Live check, not part of `npm test`: runs the exact seal transaction through the real Memo Program with
 * simulateTransaction. Nothing is signed or sent. Usage: npm run simulate
 */
import { Connection, PublicKey, VersionedTransaction, clusterApiUrl } from '@solana/web3.js';
import { expect, it } from 'vitest';
import { MEMO_PROGRAM_ID, buildSealTransaction } from '../src/core/seal';
import vector from '../packages/spare-keys/test/vector.json';

it.concurrent.each(['devnet', 'mainnet-beta'] as const)('%s', async (cluster) => {
  const c = new Connection(clusterApiUrl(cluster), 'confirmed');
  // Any funded account can be the simulated payer: take one from a recent memo transaction.
  let payer: PublicKey | undefined;
  for (const s of await c.getSignaturesForAddress(MEMO_PROGRAM_ID, { limit: 20 })) {
    const tx = await c.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch((e: Error) => { console.log(cluster, 'skipped:', e.message.slice(0, 120)); return null; });
    const key = tx?.transaction.message.staticAccountKeys[0];
    if (key && (await c.getBalance(key)) > 2_000_000) { payer = key; break; }
  }
  expect(payer).toBeDefined();
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash();
  const message = buildSealTransaction(payer!, vector.root, blockhash, lastValidBlockHeight).compileMessage();
  const { value } = await c.simulateTransaction(new VersionedTransaction(message), { sigVerify: false });
  const fee = (await c.getFeeForMessage(message)).value;
  console.log(cluster, 'fee', fee, 'lamports', value.err, value.logs);
  expect(value.err).toBeNull();
  expect(value.logs?.join('\n')).toContain(`SPARE:v1:${vector.root}`);
  expect(fee).toBe(5000);
}, 45_000);
