import { PublicKey, Transaction, TransactionInstruction, type VersionedMessage } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { MEMO_PROGRAM, memoPayload, readSeals } from 'spare-keys';

export const MEMO_PROGRAM_ID = new PublicKey(MEMO_PROGRAM);

/** One instruction, one account: the sealing wallet, as a signer. The Memo Program checks the signature. */
export function buildSealTransaction(wallet: PublicKey, root: string, blockhash: string, lastValidBlockHeight: number): Transaction {
  return new Transaction({ feePayer: wallet, blockhash, lastValidBlockHeight }).add(
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: wallet, isSigner: true, isWritable: false }],
      data: Buffer.from(memoPayload(root), 'utf8'),
    }),
  );
}

/** The seals in a message decoded by web3.js. The rules are those of the package. */
export const sealsOf = (message: VersionedMessage) => readSeals({
  accountKeys: message.staticAccountKeys.map((k) => k.toBase58()),
  signers: message.header.numRequiredSignatures,
  instructions: message.compiledInstructions.map((i) => ({ program: i.programIdIndex, accounts: i.accountKeyIndexes, data: i.data })),
});
