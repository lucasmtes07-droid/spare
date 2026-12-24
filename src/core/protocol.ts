/**
 * SPARE v1. Everything here is frozen: changing any value changes every root.
 * No DOM, no network, no wallet. The same code runs in the Worker and in the tests.
 */
import { extract, expand } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { falcon512 } from '@noble/post-quantum/falcon.js';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';

export const DERIVATION_MESSAGE =
  'SPARE key derivation v1 — this signature creates your spare keys. Never sign this on another site.';
export const HKDF_SALT = 'SPARE-v1';
export const LEAF_TAG = 'SPARE-leaf-v1';
export const NODE_TAG = 'SPARE-node-v1';
export const EMPTY_LEAF_TAG = 'SPARE-empty-v1';
export const MEMO_PREFIX = 'SPARE:v1:';

/** Canonical order. It is also the leaf order: 0, 1, 2. Leaf 3 is the empty leaf. */
export const SCHEME_IDS = ['ml-dsa-44', 'falcon-512', 'slh-dsa-sha2-128s'] as const;
export type SchemeId = (typeof SCHEME_IDS)[number];

export const SCHEMES = {
  'ml-dsa-44': { label: 'ML-DSA-44', seedBytes: 32, publicKeyBytes: 1312, impl: ml_dsa44 },
  'falcon-512': { label: 'Falcon-512', seedBytes: 48, publicKeyBytes: 897, impl: falcon512 },
  'slh-dsa-sha2-128s': { label: 'SLH-DSA-SHA2-128s', seedBytes: 48, publicKeyBytes: 32, impl: slh_dsa_sha2_128s },
} as const;

export type KeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };

/** HKDF-Extract(salt = "SPARE-v1", ikm = the 64-byte Ed25519 signature) → 32-byte master seed. */
export function deriveMasterSeed(signature: Uint8Array): Uint8Array {
  if (signature.length !== 64) throw new Error('Expected a 64-byte Ed25519 signature');
  return extract(sha256, signature, utf8ToBytes(HKDF_SALT));
}

/** HKDF-Expand(master, info = scheme id, L = the scheme's keygen seed size). */
export function deriveSchemeSeed(master: Uint8Array, id: SchemeId): Uint8Array {
  return expand(sha256, master, utf8ToBytes(id), SCHEMES[id].seedBytes);
}

export function generateKeyPair(id: SchemeId, seed: Uint8Array): KeyPair {
  const { publicKey, secretKey } = SCHEMES[id].impl.keygen(seed);
  return { publicKey, secretKey };
}

export function leafHash(id: SchemeId, publicKey: Uint8Array): Uint8Array {
  if (publicKey.length !== SCHEMES[id].publicKeyBytes) throw new Error(`Wrong public key size for ${id}`);
  return sha256(concatBytes(utf8ToBytes(LEAF_TAG), utf8ToBytes(id), publicKey));
}

export const emptyLeaf = (): Uint8Array => sha256(utf8ToBytes(EMPTY_LEAF_TAG));

export const nodeHash = (left: Uint8Array, right: Uint8Array): Uint8Array =>
  sha256(concatBytes(utf8ToBytes(NODE_TAG), left, right));

export function merkleRoot(publicKeys: Record<SchemeId, Uint8Array>): Uint8Array {
  const [a, b, c] = SCHEME_IDS.map((id) => leafHash(id, publicKeys[id]));
  return nodeHash(nodeHash(a, b), nodeHash(c, emptyLeaf()));
}

export function formatMemo(rootHex: string): string {
  if (!/^[0-9a-f]{64}$/.test(rootHex)) throw new Error('Root must be 64 lowercase hex characters');
  return MEMO_PREFIX + rootHex;
}

/** Strict: exact prefix, 64 lowercase hex characters, nothing else. Returns the root or null. */
export function parseMemo(memo: string): string | null {
  return /^SPARE:v1:([0-9a-f]{64})(?![\s\S])/.exec(memo)?.[1] ?? null;
}

export const toHex = bytesToHex;
