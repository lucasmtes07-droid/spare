import type { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { buildSealTransaction } from '../core/seal';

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
