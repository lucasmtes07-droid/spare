/** SPARE v1. Everything here is frozen: changing any value changes every root. */
export const DERIVATION_MESSAGE =
  'SPARE key derivation v1 — this signature creates your spare keys. Never sign this on another site.';
export const HKDF_SALT = 'SPARE-v1';
export const LEAF_TAG = 'SPARE-leaf-v1';
export const NODE_TAG = 'SPARE-node-v1';
export const EMPTY_LEAF_TAG = 'SPARE-empty-v1';
export const MEMO_PREFIX = 'SPARE:v1:';
export const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

/** Canonical order. It is also the leaf order: 0, 1, 2. Leaf 3 is the empty leaf. */
export const SCHEME_IDS = ['ml-dsa-44', 'falcon-512', 'slh-dsa-sha2-128s'] as const;
export type SchemeId = (typeof SCHEME_IDS)[number];
export type PublicKeys = Record<SchemeId, Uint8Array>;

export const SEED_BYTES: Record<SchemeId, number> = { 'ml-dsa-44': 32, 'falcon-512': 48, 'slh-dsa-sha2-128s': 48 };
export const PUBLIC_KEY_BYTES: Record<SchemeId, number> = { 'ml-dsa-44': 1312, 'falcon-512': 897, 'slh-dsa-sha2-128s': 32 };
