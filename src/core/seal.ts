import { PublicKey, Transaction, TransactionInstruction, type VersionedTransactionResponse } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { formatMemo, parseMemo } from './protocol.js';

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

type ReadableTransaction = Pick<VersionedTransactionResponse, 'meta' | 'transaction'>;

/**
 * Seals in a transaction. Rules: the transaction succeeded, and a top-level Memo Program instruction carries
 * exactly one SPARE memo, whose only account is the sealing wallet, as a signer. Other instructions are ignored,
 * because wallets may add their own (priority fee, guards).
 */
export function sealsIn(tx: ReadableTransaction): { wallet: string; root: string }[] {
  if (!tx.meta || tx.meta.err) return [];
  return memosIn(tx.transaction.message);
}

export function memosIn(message: ReadableTransaction['transaction']['message']): { wallet: string; root: string }[] {
  const keys = message.staticAccountKeys;
  return message.compiledInstructions.flatMap((ix) => {
    if (!keys[ix.programIdIndex]?.equals(MEMO_PROGRAM_ID) || ix.accountKeyIndexes.length !== 1) return [];
    const signer = ix.accountKeyIndexes[0];
    const root = parseMemo(new TextDecoder().decode(ix.data));
    if (!root || !keys[signer] || signer >= message.header.numRequiredSignatures) return [];
    return [{ wallet: keys[signer].toBase58(), root }];
  });
}

/** The root sealed by `wallet` in this transaction, or null. */
export const readSeal = (tx: ReadableTransaction, wallet: PublicKey): string | null =>
  sealsIn(tx).find((s) => s.wallet === wallet.toBase58())?.root ?? null;
