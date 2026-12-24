import { ComputeBudgetProgram, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, VersionedMessage } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';
import { MEMO_PROGRAM_ID, buildSealTransaction, readSeal } from '../src/core/seal';

const wallet = Keypair.generate().publicKey;
const other = Keypair.generate().publicKey;
const root = '3f'.repeat(32);
const blockhash = PublicKey.default.toBase58();

const asResponse = (tx: Transaction, err: unknown = null) =>
  ({ meta: { err }, transaction: { message: VersionedMessage.deserialize(tx.serializeMessage()), signatures: [] } }) as never;

describe('seal transaction', () => {
  it('holds one memo instruction and nothing else', () => {
    const tx = buildSealTransaction(wallet, root, blockhash, 1);
    expect(tx.instructions).toHaveLength(1);
    expect(tx.instructions[0].programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(tx.instructions[0].data.toString()).toBe(`SPARE:v1:${root}`);
    expect(tx.compileMessage().header.numRequiredSignatures).toBe(1);
  });
  it('is read back for the wallet that signed, and for no other', () => {
    const tx = buildSealTransaction(wallet, root, blockhash, 1);
    expect(readSeal(asResponse(tx), wallet)).toBe(root);
    expect(readSeal(asResponse(tx), other)).toBeNull();
  });
  it('ignores failed transactions', () => {
    expect(readSeal(asResponse(buildSealTransaction(wallet, root, blockhash, 1), { InstructionError: [0, 'x'] }), wallet)).toBeNull();
  });
  it('tolerates a priority fee added by the wallet', () => {
    const tx = buildSealTransaction(wallet, root, blockhash, 1);
    tx.instructions.unshift(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }));
    expect(readSeal(asResponse(tx), wallet)).toBe(root);
  });
  it('ignores a memo that does not list the wallet as its signer', () => {
    const tx = new Transaction({ feePayer: wallet, blockhash, lastValidBlockHeight: 1 }).add(
      new TransactionInstruction({ programId: MEMO_PROGRAM_ID, keys: [], data: Buffer.from(`SPARE:v1:${root}`) }));
    expect(readSeal(asResponse(tx), wallet)).toBeNull();
  });
  it('ignores the same bytes sent to another program', () => {
    const tx = new Transaction({ feePayer: wallet, blockhash, lastValidBlockHeight: 1 }).add(
      new TransactionInstruction({ programId: SystemProgram.programId, keys: [{ pubkey: wallet, isSigner: true, isWritable: false }], data: Buffer.from(`SPARE:v1:${root}`) }));
    expect(readSeal(asResponse(tx), wallet)).toBeNull();
  });
});
