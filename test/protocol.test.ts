import { createHash, createPrivateKey, hkdfSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hexToBytes } from '@noble/hashes/utils.js';
import { Keyring } from '../src/core/keyring';
import {
  DERIVATION_MESSAGE, SCHEMES, SCHEME_IDS, deriveMasterSeed, deriveSchemeSeed, emptyLeaf,
  formatMemo, generateKeyPair, leafHash, parseMemo, toHex, type SchemeId, nodeHash } from '../src/core/protocol';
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
      expect(got).toBe(Buffer.from(hkdfSync('sha256', sig, 'SPARE-v1', id, SCHEMES[id].seedBytes)).toString('hex'));
    }
  });

  it('rebuilds the public keys and the root, twice, and matches an independent Merkle tree', () => {
    const ring = new Keyring();
    const a = ring.forge(walletSign());
    expect(ring.forge(walletSign())).toEqual(a);
    expect(a.tree.leaves).toHaveLength(4);
    const [l, r] = a.tree.nodes.map((h) => Uint8Array.from(Buffer.from(h, 'hex')));
    expect(toHex(nodeHash(l, r))).toBe(a.root);
    expect(a.root).toBe(vector.root);
    const leaves = SCHEME_IDS.map((id) => {
      expect(sha(hexToBytes(a.publicKeys[id])).toString('hex')).toBe(vector.publicKeySha256[id]);
      return sha('SPARE-leaf-v1', id, hexToBytes(a.publicKeys[id]));
    });
    const root = sha('SPARE-node-v1', sha('SPARE-node-v1', leaves[0], leaves[1]), sha('SPARE-node-v1', leaves[2], sha('SPARE-empty-v1')));
    expect(root.toString('hex')).toBe(vector.root);
  });

  it('proves each key works, and rejects a tampered challenge', () => {
    const ring = new Keyring();
    ring.forge(walletSign());
    for (const id of SCHEME_IDS) {
      const p = ring.prove(id, new Uint8Array(32).fill(9));
      expect(p).toMatchObject({ valid: true, tamperedRejected: true });
      expect(p.signatureBytes).toBeGreaterThan(600);
    }
  });

  it('overwrites the signature, and holds nothing after a wipe', () => {
    const ring = new Keyring();
    const s = walletSign();
    ring.forge(s);
    expect(s.every((b) => b === 0)).toBe(true);
    ring.wipe();
    expect(() => ring.prove('ml-dsa-44', new Uint8Array(32))).toThrow('Sign the message again');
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
  it('refuses a signature of the wrong size', () => expect(() => deriveMasterSeed(new Uint8Array(65))).toThrow());

  const root = 'ab'.repeat(32);
  it('round-trips a memo', () => {
    expect(formatMemo(root)).toBe(`SPARE:v1:${root}`);
    expect(formatMemo(root)).toHaveLength(73);
    expect(parseMemo(formatMemo(root))).toBe(root);
  });
  it.each([`SPARE:v2:${root}`, `SPARE:v1:${root}\n`, ` SPARE:v1:${root}`, `SPARE:v1:${root}00`, `SPARE:v1:${root.toUpperCase()}`, 'SPARE:v1:', ''])(
    'rejects %j', (memo) => expect(parseMemo(memo)).toBeNull());
  it('refuses to format a bad root', () => expect(() => formatMemo('xyz')).toThrow());
});
