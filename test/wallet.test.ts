import { ed25519 } from '@noble/curves/ed25519.js';
import { PublicKey } from '@solana/web3.js';
import { describe, expect, it, vi } from 'vitest';
import { signDerivationMessage, signTwice } from '../src/wallet/signature';
import { buildExport } from '../src/core/export';
import { Keyring } from '../src/core/keyring';
import { toHex } from '../src/core/protocol';
import { MEMO_PROGRAM_ID, buildSealTransaction } from '../src/core/seal';
import { findSeals, sealRoot } from '../src/wallet/chain';

const secret = new Uint8Array(32).fill(1);
const wallet = new PublicKey(ed25519.getPublicKey(secret));
const good = async (m: Uint8Array) => ed25519.sign(m, secret);
/** A valid but non-deterministic Ed25519 signer, as an MPC wallet could be: random nonce r, S = r + k·a. */
const randomised = async (m: Uint8Array) => {
  const { Point } = ed25519;
  const { sha512 } = await import('@noble/hashes/sha2.js');
  const le = (b: Uint8Array) => BigInt('0x' + toHex(b.slice().reverse()));
  const N = Point.Fn.ORDER;
  const r = le(crypto.getRandomValues(new Uint8Array(64))) % N;
  const R = Point.BASE.multiply(r).toBytes();
  const A = wallet.toBytes();
  const k = le(sha512(Buffer.concat([R, A, m]))) % N;
  const S = (r + k * ed25519.utils.getExtendedPublicKey(secret).scalar) % N;
  return new Uint8Array(Buffer.concat([R, Buffer.from(S.toString(16).padStart(64, '0'), 'hex').reverse()]));
};

describe('wallet signature', () => {
  it('accepts a deterministic wallet, after two prompts', async () => {
    const second = vi.fn();
    await expect(signTwice(good, wallet, second)).resolves.toHaveLength(64);
    expect(second).toHaveBeenCalledOnce();
  });
  it('stops a wallet whose valid signatures change each time', async () => {
    await expect(signDerivationMessage(randomised, wallet)).resolves.toHaveLength(64);
    await expect(signTwice(randomised, wallet, () => {})).rejects.toThrow('different signature each time');
  });
  it('stops a wallet that signs a wrapped message', async () => {
    await expect(signDerivationMessage((m) => good(new Uint8Array([0xff, ...m])), wallet)).rejects.toThrow('exact SPARE message');
  });
});

describe('export', () => {
  it('contains public data only', async () => {
    const ring = new Keyring();
    const signature = await signDerivationMessage(good, wallet);
    const sigHex = toHex(signature);
    const pub = ring.forge(signature);
    const out = buildExport(wallet.toBase58(), pub, 'devnet', null);
    const json = JSON.stringify(out);
    expect(Object.keys(out).sort()).toEqual(['format', 'memo', 'network', 'notice', 'publicKeys', 'root', 'spec', 'transaction', 'wallet']);
    expect(json).not.toContain(sigHex);
    // FIPS 204 secret keys start with rho, which is public, and FIPS 205 ones end with the public key.
    const secretPart = { 'ml-dsa-44': [32, 64], 'falcon-512': [1, 33], 'slh-dsa-sha2-128s': [0, 32] } as const;
    const { keys } = ring as unknown as { keys: Map<keyof typeof secretPart, { secretKey: Uint8Array }> };
    expect(keys.size).toBe(3);
    for (const [id, { secretKey }] of keys) {
      expect(json).not.toContain(toHex(secretKey.slice(...secretPart[id])));
    }
  });
});

describe('findSeals', () => {
  const memoRow = { signature: 'x', err: null, memo: `[73] SPARE:v1:${'3f'.repeat(32)}`, blockTime: 1 };
  it('skips a newer transaction version, but reports real RPC errors', async () => {
    const connection = (code: number) => ({
      getSignaturesForAddress: async () => [memoRow],
      getTransaction: async () => { throw Object.assign(new Error('rpc'), { code }); },
    }) as never;
    await expect(findSeals(connection(-32015), wallet)).resolves.toEqual({ seals: [], complete: true });
    await expect(findSeals(connection(-32005), wallet)).rejects.toThrow('rpc');
  });
  it('reads a seal back, and ignores one that belongs to another wallet', async () => {
    const connection = (owner: PublicKey) => {
      const message = buildSealTransaction(owner, '3f'.repeat(32), PublicKey.default.toBase58(), 1).compileMessage();
      return { getSignaturesForAddress: async () => [memoRow], getTransaction: async () => ({ meta: { err: null }, transaction: { message } }) } as never;
    };
    await expect(findSeals(connection(wallet), wallet)).resolves.toEqual({ complete: true, seals: [{ root: '3f'.repeat(32), signature: 'x', blockTime: 1 }] });
    await expect(findSeals(connection(MEMO_PROGRAM_ID), wallet)).resolves.toEqual({ complete: true, seals: [] });
  });
  it('says so when the history is longer than the scan', async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({ signature: `s${i}`, err: null, memo: null }));
    const getSignaturesForAddress = vi.fn().mockResolvedValue(page);
    await expect(findSeals({ getSignaturesForAddress } as never, wallet)).resolves.toEqual({ seals: [], complete: false });
    expect(getSignaturesForAddress).toHaveBeenCalledTimes(5);
  });
});

describe('sealRoot', () => {
  it('stops before the wallet prompt when the wallet cannot pay the fee', async () => {
    const signTransaction = vi.fn();
    await expect(sealRoot({ getBalance: async () => 0 } as never, wallet, '3f'.repeat(32), signTransaction, () => {})).rejects.toThrow('no SOL');
    expect(signTransaction).not.toHaveBeenCalled();
  });
});
