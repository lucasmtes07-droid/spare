import { SCHEME_IDS, SCHEMES, deriveMasterSeed, deriveSchemeSeed, generateKeyPair, merkleRoot, toHex, type KeyPair, type SchemeId } from './protocol';

export type PublicKeyring = { publicKeys: Record<SchemeId, string>; root: string };
export type Proof = {
  id: SchemeId;
  challenge: string;
  signMs: number;
  verifyMs: number;
  signatureBytes: number;
  valid: boolean;
  /** The same signature checked against a challenge with one bit flipped. Must be true. */
  tamperedRejected: boolean;
};

/** Holds the secret keys. Lives only inside the Web Worker. */
export class Keyring {
  private keys = new Map<SchemeId, KeyPair>();

  /** Consumes the signature: its bytes are overwritten before this returns. */
  forge(signature: Uint8Array, onKey?: (id: SchemeId, ms: number) => void): PublicKeyring {
    this.wipe();
    const master = deriveMasterSeed(signature);
    signature.fill(0);
    try {
      for (const id of SCHEME_IDS) {
        const start = performance.now();
        const seed = deriveSchemeSeed(master, id);
        this.keys.set(id, generateKeyPair(id, seed));
        seed.fill(0);
        onKey?.(id, performance.now() - start);
      }
    } finally {
      master.fill(0);
    }
    const pub = Object.fromEntries(SCHEME_IDS.map((id) => [id, this.get(id).publicKey])) as Record<SchemeId, Uint8Array>;
    return {
      publicKeys: Object.fromEntries(SCHEME_IDS.map((id) => [id, toHex(pub[id])])) as Record<SchemeId, string>,
      root: toHex(merkleRoot(pub)),
    };
  }

  prove(id: SchemeId, challenge: Uint8Array): Proof {
    const { publicKey, secretKey } = this.get(id);
    const { impl } = SCHEMES[id];
    const t0 = performance.now();
    const signature = impl.sign(challenge, secretKey);
    const t1 = performance.now();
    const valid = impl.verify(signature, challenge, publicKey);
    const t2 = performance.now();
    const tampered = challenge.slice();
    tampered[0] ^= 1;
    return {
      id,
      challenge: toHex(challenge),
      signMs: t1 - t0,
      verifyMs: t2 - t1,
      signatureBytes: signature.length,
      valid,
      tamperedRejected: !impl.verify(signature, tampered, publicKey),
    };
  }

  /** Best effort: JavaScript engines may keep copies until the Worker is terminated. */
  wipe(): void {
    for (const k of this.keys.values()) k.secretKey.fill(0);
    this.keys.clear();
  }

  private get(id: SchemeId): KeyPair {
    const k = this.keys.get(id);
    if (!k) throw new Error('No keys in memory. Sign the message again.');
    return k;
  }
}
