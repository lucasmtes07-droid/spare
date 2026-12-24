import { DERIVATION_MESSAGE, EMPTY_LEAF_TAG, HKDF_SALT, LEAF_TAG, NODE_TAG, SCHEME_IDS, memoPayload } from 'spare-keys';
import type { PublicKeyring } from './keyring';

/** Public data only. Built field by field, so nothing else can slip in. */
export function buildExport(wallet: string, keyring: PublicKeyring, network: string, transaction: string | null) {
  return {
    format: 'SPARE:v1',
    notice: 'Public keys only. Not the official PQ Key Registry. To rebuild the private keys, sign the message again.',
    wallet,
    network,
    root: keyring.root,
    memo: memoPayload(keyring.root),
    transaction: transaction && `https://solscan.io/tx/${transaction}${network === 'devnet' ? '?cluster=devnet' : ''}`,
    publicKeys: SCHEME_IDS.map((scheme, leaf) => ({ leaf, scheme, publicKey: keyring.publicKeys[scheme] })),
    spec: {
      message: DERIVATION_MESSAGE,
      masterSeed: `HKDF-Extract-SHA256(salt="${HKDF_SALT}", ikm=signature)`,
      schemeSeed: 'HKDF-Expand-SHA256(masterSeed, info=scheme, L=32 | 48 | 48)',
      leaf: `SHA-256("${LEAF_TAG}" || scheme || publicKey)`,
      emptyLeaf: `SHA-256("${EMPTY_LEAF_TAG}")`,
      node: `SHA-256("${NODE_TAG}" || left || right)`,
    },
  };
}
