import { PublicKey, type Connection, type Transaction } from '@solana/web3.js';
import { buildSealTransaction, readSeal } from '../core/seal';
import { MEMO_PREFIX } from '../core/protocol';

export type Seal = { root: string; signature: string; blockTime: number | null };

const BASE_FEE_LAMPORTS = 5000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sealRoot(
  connection: Connection, wallet: PublicKey, root: string,
  signTransaction: (tx: Transaction) => Promise<Transaction>, onSent: (signature: string) => void,
): Promise<string> {
  if ((await connection.getBalance(wallet, 'confirmed')) < BASE_FEE_LAMPORTS) {
    throw new Error('This wallet has no SOL for the network fee (~0.000005 SOL). Nothing was sent.');
  }
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  const signed = await signTransaction(buildSealTransaction(wallet, root, blockhash, lastValidBlockHeight));
  const signature = await connection.sendRawTransaction(signed.serialize());
  onSent(signature);
  for (;;) {
    // Height first: a transaction that lands just before expiry is still seen by the status check after it.
    const height = await connection.getBlockHeight('confirmed');
    const status = (await connection.getSignatureStatuses([signature])).value[0];
    if (status?.err) throw new Error('The transaction failed on-chain. Nothing was sealed.');
    if (status && status.confirmationStatus !== 'processed') return signature;
    if (height > lastValidBlockHeight) throw new Error('The transaction expired before it was confirmed. Check your wallet history, then try again.');
    await sleep(1500);
  }
}

const UNSUPPORTED_TRANSACTION_VERSION = -32015;
const PAGE = 1000;
const MAX_PAGES = 5;

/** Reads a wallet's seals from chain, newest first. `complete` is false if its history is longer than we scan. */
export async function findSeals(connection: Connection, wallet: PublicKey): Promise<{ seals: Seal[]; complete: boolean }> {
  const seals: Seal[] = [];
  let before: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const batch = await connection.getSignaturesForAddress(wallet, { limit: PAGE, before }, 'confirmed');
    for (const s of batch) {
      if (s.err || !s.memo?.includes(MEMO_PREFIX)) continue;
      const tx = await connection
        .getTransaction(s.signature, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 })
        .catch((e: { code?: number }) => {
          // Seals are legacy transactions. Without this, anyone could block a lookup by naming the wallet in a newer format.
          if (e.code === UNSUPPORTED_TRANSACTION_VERSION) return null;
          throw e;
        });
      const root = tx && readSeal(tx, wallet);
      if (root) seals.push({ root, signature: s.signature, blockTime: s.blockTime ?? null });
    }
    if (batch.length < PAGE) return { seals, complete: true };
    before = batch[batch.length - 1].signature;
  }
  return { seals, complete: false };
}
