import { randomBytes } from '@noble/hashes/utils.js';
import { Keyring, type Proof, type PublicKeyring } from './keyring';
import { SCHEME_IDS, type SchemeId } from './protocol';

export type Request =
  | { type: 'forge'; signature: Uint8Array }
  | { type: 'prove' };
/** Note what is absent: no message ever carries a secret key, a seed or a signature back to the page. */
export type Response =
  | { type: 'key'; id: SchemeId; ms: number }
  | { type: 'forged'; keyring: PublicKeyring }
  | { type: 'proof'; proof: Proof }
  | { type: 'proved' }
  | { type: 'error'; message: string };

const keyring = new Keyring();
const post = (m: Response) => self.postMessage(m);

self.onmessage = ({ data }: MessageEvent<Request>) => {
  try {
    if (data.type === 'forge') {
      post({ type: 'forged', keyring: keyring.forge(data.signature, (id, ms) => post({ type: 'key', id, ms })) });
    } else {
      const challenge = randomBytes(32);
      for (const id of SCHEME_IDS) post({ type: 'proof', proof: keyring.prove(id, challenge) });
      post({ type: 'proved' });
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
