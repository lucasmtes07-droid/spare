import { randomBytes } from '@noble/hashes/utils.js';
import { Keyring, type Proof, type PublicKeyring } from './keyring';
import { SCHEME_IDS, type SchemeId } from './protocol';

export type Request =
  | { type: 'forge'; signature: Uint8Array }
  /** The same path as `forge`, but from 64 random bytes made here. No wallet, nothing kept. */
  | { type: 'demo' }
  | { type: 'prove' }
  /** Throwaway keys, only to time this browser. */
  | { type: 'time'; runs: number };
/** Note what is absent: no message ever carries a secret key, a seed or a wallet signature back to the page. */
export type Response =
  | { type: 'key'; id: SchemeId; ms: number }
  | { type: 'forged'; keyring: PublicKeyring }
  /** One real signature by each new key, for its size and its time. */
  | { type: 'measure'; proof: Proof }
  | { type: 'proof'; proof: Proof }
  | { type: 'proved' }
  | { type: 'timed'; ms: Record<SchemeId, number> }
  | { type: 'error'; message: string };

const keyring = new Keyring();
const post = (m: Response) => self.postMessage(m);

self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    if (data.type === 'forge' || data.type === 'demo') {
      const source = data.type === 'demo' ? randomBytes(64) : data.signature;
      post({ type: 'forged', keyring: keyring.forge(source, (id, ms) => post({ type: 'key', id, ms })) });
      for (const id of SCHEME_IDS) post({ type: 'measure', proof: keyring.prove(id, randomBytes(32)) });
    } else if (data.type === 'time') {
      const ms = Object.fromEntries(SCHEME_IDS.map((id) => [id, 0])) as Record<SchemeId, number>;
      const spare = new Keyring();
      for (let i = 0; i < data.runs; i++) spare.forge(randomBytes(64), (id, t) => { ms[id] += t / data.runs; });
      spare.wipe();
      post({ type: 'timed', ms });
    } else {
      const challenge = randomBytes(32);
      for (const id of SCHEME_IDS) post({ type: 'proof', proof: keyring.prove(id, challenge) });
      post({ type: 'proved' });
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
