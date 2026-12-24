import { bytesToHex as toHex } from '@noble/hashes/utils.js';
import { SCHEME_IDS, deriveKeys, merkleTree, sign, verify, type MerkleTree, type SchemeId, type SpareKeys } from 'spare-keys';

export type PublicKeyring = {
  publicKeys: Record<SchemeId, string>;
  root: string;
  /** Every hash under the root, left to right. */
  tree: Omit<MerkleTree, 'root'>;
};
export type Proof = {
  id: SchemeId;
  challenge: string;
  signMs: number;
  verifyMs: number;
  signatureBytes: number;
  /** A signature is public. This one covers only the random challenge. */
  signature: string;
  valid: boolean;
  /** The same signature checked against a challenge with one bit flipped. Must be true. */
  tamperedRejected: boolean;
};

/** Holds the secret keys. Lives only inside the Web Worker. */
export class Keyring {
  private keys: SpareKeys | null = null;

  /** Consumes the signature: its bytes are overwritten before this returns. */
  forge(signature: Uint8Array, onKey?: (id: SchemeId, ms: number) => void): PublicKeyring {
    this.wipe();
    try { this.keys = deriveKeys(signature, { onKey }); } finally { signature.fill(0); }
    const { publicKeys } = this.keys, { root, ...tree } = merkleTree(publicKeys);
    return { tree, root, publicKeys: Object.fromEntries(SCHEME_IDS.map((id) => [id, toHex(publicKeys[id])])) as Record<SchemeId, string> };
  }

  prove(id: SchemeId, challenge: Uint8Array): Proof {
    if (!this.keys) throw new Error('No keys in memory. Sign the message again.');
    const publicKey = this.keys.publicKeys[id], secretKey = this.keys.secretKeys[id];
    const t0 = performance.now();
    const signature = sign(id, challenge, secretKey);
    const t1 = performance.now();
    const valid = verify(id, signature, challenge, publicKey);
    const t2 = performance.now();
    const tampered = challenge.slice();
    tampered[0] ^= 1;
    return {
      id,
      challenge: toHex(challenge),
      signMs: t1 - t0,
      verifyMs: t2 - t1,
      signatureBytes: signature.length,
      signature: toHex(signature),
      valid,
      tamperedRejected: !verify(id, signature, tampered, publicKey),
    };
  }

  /** Best effort: JavaScript engines may keep copies until the Worker is terminated. */
  wipe(): void {
    if (this.keys) for (const id of SCHEME_IDS) this.keys.secretKeys[id].fill(0);
    this.keys = null;
  }
}
