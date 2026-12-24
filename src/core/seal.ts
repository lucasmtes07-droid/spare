import { PublicKey, Transaction, TransactionInstruction, type VersionedTransactionResponse } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { formatMemo, parseMemo } from './protocol';

export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

/** One instruction, one account: the sealing wallet, as a signer. The Memo Program checks the signature. */
export function buildSealTransaction(wallet: PublicKey, rootHex: string, blockhash: string, lastValidBlockHeight: number): Transaction {
  return new Transaction({ feePayer: wallet, blockhash, lastValidBlockHeight }).add(
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: wallet, isSigner: true, isWritable: false }],
      data: Buffer.from(formatMemo(rootHex), 'utf8'),
    }),
  );
}

/**
 * The root sealed by `wallet` in this transaction, or null. Rules: the transaction succeeded, a top-level
 * Memo Program instruction carries exactly one SPARE memo, and its only account is `wallet` as a signer.
 * Other instructions are ignored, because wallets may add their own (priority fee, guards).
 */
export function readSeal(tx: Pick<VersionedTransactionResponse, 'meta' | 'transaction'>, wallet: PublicKey): string | null {
  if (!tx.meta || tx.meta.err) return null;
  const { message } = tx.transaction;
  const keys = message.staticAccountKeys;
  for (const ix of message.compiledInstructions) {
    if (!keys[ix.programIdIndex]?.equals(MEMO_PROGRAM_ID) || ix.accountKeyIndexes.length !== 1) continue;
    const signer = ix.accountKeyIndexes[0];
    if (!keys[signer]?.equals(wallet) || signer >= message.header.numRequiredSignatures) continue;
    const root = parseMemo(new TextDecoder().decode(ix.data));
    if (root) return root;
  }
  return null;
}
