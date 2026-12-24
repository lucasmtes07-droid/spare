import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { EMPTY_LEAF_TAG, LEAF_TAG, NODE_TAG, PUBLIC_KEY_BYTES, SCHEME_IDS, type PublicKeys, type SchemeId } from './constants.js';

export function leafHash(id: SchemeId, publicKey: Uint8Array): Uint8Array {
  if (publicKey?.length !== PUBLIC_KEY_BYTES[id]) throw new Error(`Wrong public key size for ${id}`);
  return sha256(concatBytes(utf8ToBytes(LEAF_TAG), utf8ToBytes(id), publicKey));
}
export const emptyLeaf = (): Uint8Array => sha256(utf8ToBytes(EMPTY_LEAF_TAG));
export const nodeHash = (left: Uint8Array, right: Uint8Array): Uint8Array =>
  sha256(concatBytes(utf8ToBytes(NODE_TAG), left, right));

/** Every hash, as hex: four leaves, two nodes, one root. */
export type MerkleTree = { leaves: string[]; nodes: string[]; root: string };
export function merkleTree(publicKeys: PublicKeys): MerkleTree {
  const leaves = [...SCHEME_IDS.map((id) => leafHash(id, publicKeys[id])), emptyLeaf()];
  const nodes = [nodeHash(leaves[0], leaves[1]), nodeHash(leaves[2], leaves[3])];
  return { leaves: leaves.map(bytesToHex), nodes: nodes.map(bytesToHex), root: bytesToHex(nodeHash(nodes[0], nodes[1])) };
}

/** The 32-byte root, as 64 lowercase hex characters. */
export const merkleRoot = (publicKeys: PublicKeys): string => merkleTree(publicKeys).root;
