import { extract, expand } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { falcon512 } from '@noble/post-quantum/falcon.js';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { HKDF_SALT, SCHEME_IDS, SEED_BYTES, type PublicKeys, type SchemeId } from './constants.js';

const IMPL = { 'ml-dsa-44': ml_dsa44, 'falcon-512': falcon512, 'slh-dsa-sha2-128s': slh_dsa_sha2_128s } as const;

export type KeyPair = { publicKey: Uint8Array; secretKey: Uint8Array };
export type SpareKeys = { publicKeys: PublicKeys; secretKeys: Record<SchemeId, Uint8Array> };

/** HKDF-Extract(salt = "SPARE-v1", ikm = the 64-byte Ed25519 signature) → 32-byte master seed. */
export function deriveMasterSeed(signature: Uint8Array): Uint8Array {
  if (signature.length !== 64) throw new Error('Expected a 64-byte Ed25519 signature');
  return extract(sha256, signature, utf8ToBytes(HKDF_SALT));
}

/** HKDF-Expand(master, info = scheme id, L = the scheme's keygen seed size). */
export function deriveSchemeSeed(master: Uint8Array, id: SchemeId): Uint8Array {
  return expand(sha256, master, utf8ToBytes(id), SEED_BYTES[id]);
}

export function generateKeyPair(id: SchemeId, seed: Uint8Array): KeyPair {
  const { publicKey, secretKey } = IMPL[id].keygen(seed);
  return { publicKey, secretKey };
}

/**
 * The three key pairs of one wallet signature (64 bytes, or 128 hex characters).
 * The signature is a secret: whoever holds it can call this too. It is not changed here; erase it when you are done.
 */
export function deriveKeys(signature: Uint8Array | string, options: { onKey?: (id: SchemeId, ms: number) => void } = {}): SpareKeys {
  const own = typeof signature === 'string';
  if (own && !/^[0-9a-fA-F]{128}$/.test(signature)) throw new Error('Expected 128 hex characters: a 64-byte Ed25519 signature');
  const bytes = own ? hexToBytes(signature) : signature;
  const master = deriveMasterSeed(bytes);
  if (own) bytes.fill(0);
  const publicKeys = {} as PublicKeys, secretKeys = {} as Record<SchemeId, Uint8Array>;
  try {
    for (const id of SCHEME_IDS) {
      const start = performance.now(), seed = deriveSchemeSeed(master, id), pair = generateKeyPair(id, seed);
      seed.fill(0);
      publicKeys[id] = pair.publicKey; secretKeys[id] = pair.secretKey;
      options.onKey?.(id, performance.now() - start);
    }
  } finally {
    master.fill(0);
  }
  return { publicKeys, secretKeys };
}

export const sign = (id: SchemeId, message: Uint8Array, secretKey: Uint8Array): Uint8Array => IMPL[id].sign(message, secretKey);
export const verify = (id: SchemeId, signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean =>
  IMPL[id].verify(signature, message, publicKey);
