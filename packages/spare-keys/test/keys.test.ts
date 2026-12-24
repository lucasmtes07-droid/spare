import { createHash, createPrivateKey, hkdfSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { bytesToHex as toHex, hexToBytes } from '@noble/hashes/utils.js';
import {
  DERIVATION_MESSAGE, SCHEME_IDS, SEED_BYTES, deriveKeys, deriveMasterSeed, deriveSchemeSeed, emptyLeaf, generateKeyPair,
  leafHash, memoPayload, merkleRoot, merkleTree, parseMemo, sign as pqSign, verify, type SchemeId } from '../src/index';
import kat from './keygen-kat.json';
import vector from './vector.json';

const sha = (...parts: (string | Uint8Array)[]) => {
  const h = createHash('sha256');
  parts.forEach((p) => h.update(p));
  return h.digest();
};

describe('fixed vector: wallet seed 01×32', () => {
  // node:crypto (OpenSSL) signs, so this does not depend on noble.
  const key = createPrivateKey({
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, 1)]),
    format: 'der', type: 'pkcs8',
  });
  const walletSign = () => new Uint8Array(sign(null, Buffer.from(DERIVATION_MESSAGE), key));

  it('Ed25519 signs the fixed message deterministically', () => {
    expect(toHex(walletSign())).toBe(vector.signature);
    expect(toHex(walletSign())).toBe(vector.signature);
  });

  it('derives the same seeds as an independent HKDF', () => {
    const sig = hexToBytes(vector.signature);
    const master = deriveMasterSeed(sig);
    for (const id of SCHEME_IDS) {
      const got = toHex(deriveSchemeSeed(master, id));
      expect(got).toBe(vector.seeds[id]);
      expect(got).toBe(Buffer.from(hkdfSync('sha256', sig, 'SPARE-v1', id, SEED_BYTES[id])).toString('hex'));
    }
  });

  it('rebuilds the public keys and the root, twice, and matches an independent Merkle tree', () => {
    const signature = walletSign(), a = deriveKeys(signature);
    expect(deriveKeys(vector.signature)).toEqual(a); // hex works too
    expect(toHex(signature)).toBe(vector.signature); // the input is left as it was
    const leaves = SCHEME_IDS.map((id) => {
      expect(sha(a.publicKeys[id]).toString('hex')).toBe(vector.publicKeySha256[id]);
      return sha('SPARE-leaf-v1', id, a.publicKeys[id]);
    });
    const root = sha('SPARE-node-v1', sha('SPARE-node-v1', leaves[0], leaves[1]), sha('SPARE-node-v1', leaves[2], sha('SPARE-empty-v1')));
    expect(root.toString('hex')).toBe(vector.root);
    expect(merkleRoot(a.publicKeys)).toBe(vector.root);
    expect(merkleTree(a.publicKeys).leaves).toEqual(vector.leaves);
  });

  it('signs with each key, and rejects a changed message', () => {
    const { publicKeys, secretKeys } = deriveKeys(vector.signature), message = new Uint8Array(32).fill(9), other = message.slice(); other[0] ^= 1;
    for (const id of SCHEME_IDS) {
      const signature = pqSign(id, message, secretKeys[id]);
      expect(verify(id, signature, message, publicKeys[id])).toBe(true);
      expect(verify(id, signature, other, publicKeys[id])).toBe(false);
    }
  });
});

describe('keygen matches published vectors', () => {
  it.each(kat.vectors)('$scheme $pkSha256', ({ scheme, seed, pkSha256 }) => {
    const { publicKey } = generateKeyPair(scheme as SchemeId, hexToBytes(seed));
    expect(sha(publicKey).toString('hex')).toBe(pkSha256);
  });
});

describe('tree and memo', () => {
  it('pins the empty leaf', () => expect(toHex(emptyLeaf())).toBe(sha('SPARE-empty-v1').toString('hex')));
  it('refuses a public key of the wrong size', () => expect(() => leafHash('ml-dsa-44', new Uint8Array(3))).toThrow());
  it('refuses a signature of the wrong size', () => {
    expect(() => deriveMasterSeed(new Uint8Array(65))).toThrow();
    expect(() => deriveKeys('abcd')).toThrow('128 hex');
  });

  const root = 'ab'.repeat(32);
  it('round-trips a memo', () => {
    expect(memoPayload(root)).toBe(`SPARE:v1:${root}`);
    expect(memoPayload(root)).toHaveLength(73);
    expect(parseMemo(memoPayload(root))).toBe(root);
  });
  it.each([`SPARE:v2:${root}`, `SPARE:v1:${root}\n`, ` SPARE:v1:${root}`, `SPARE:v1:${root}00`, `SPARE:v1:${root.toUpperCase()}`, 'SPARE:v1:', ''])(
    'rejects %j', (memo) => expect(parseMemo(memo)).toBeNull());
  it('refuses to format a bad root', () => expect(() => memoPayload('xyz')).toThrow());
});
