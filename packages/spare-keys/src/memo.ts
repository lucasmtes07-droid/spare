import { MEMO_PREFIX, MEMO_PROGRAM } from './constants.js';

/** The exact text of the memo: "SPARE:v1:" and the root. 73 bytes. */
export function memoPayload(root: string): string {
  if (!/^[0-9a-f]{64}$/.test(root)) throw new Error('Root must be 64 lowercase hex characters');
  return MEMO_PREFIX + root;
}

/** Strict: exact prefix, 64 lowercase hex characters, nothing else. Returns the root or null. */
export function parseMemo(memo: string): string | null {
  return /^SPARE:v1:([0-9a-f]{64})(?![\s\S])/.exec(memo)?.[1] ?? null;
}

/** What a reader needs from a transaction message, whatever library decoded it. */
export type MessageView = {
  accountKeys: string[];
  /** The first accounts are the signers. This is how many. */
  signers: number;
  instructions: { program: number; accounts: readonly number[]; data: Uint8Array }[];
};

/**
 * Seals in a message. A seal is a top-level Memo Program instruction that carries exactly one SPARE memo and whose
 * only account is the sealing wallet, as a signer. Other instructions are ignored, because wallets may add their own
 * (priority fee, guards). The caller must check that the transaction succeeded.
 */
export function readSeals({ accountKeys, signers, instructions }: MessageView): { wallet: string; root: string }[] {
  return instructions.flatMap(({ program, accounts, data }) => {
    if (accountKeys[program] !== MEMO_PROGRAM || accounts.length !== 1 || accounts[0] >= signers) return [];
    const wallet = accountKeys[accounts[0]], root = parseMemo(new TextDecoder().decode(data));
    return wallet && root ? [{ wallet, root }] : [];
  });
}
