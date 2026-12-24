import { ed25519 } from '@noble/curves/ed25519.js';
import { equalBytes } from '@noble/post-quantum/utils.js';
import type { PublicKey } from '@solana/web3.js';
import { DERIVATION_MESSAGE } from '../core/protocol';

type SignMessage = (message: Uint8Array) => Promise<Uint8Array>;

/** Signs the fixed message and checks that the wallet signed those exact bytes with the connected key. */
export async function signDerivationMessage(signMessage: SignMessage, wallet: PublicKey): Promise<Uint8Array> {
  const message = new TextEncoder().encode(DERIVATION_MESSAGE);
  const signature = new Uint8Array(await signMessage(message));
  if (signature.length !== 64 || !ed25519.verify(signature, message, wallet.toBytes())) {
    throw new Error('This wallet did not sign the exact SPARE message. Hardware wallets often wrap messages in another format. Use a software wallet.');
  }
  return signature;
}

/**
 * Standard Ed25519 (RFC 8032) is deterministic, but the signature alone cannot show that. MPC and some
 * embedded wallets add randomness: their keys could never be rebuilt. So a first seal asks for two signatures.
 */
export async function signTwice(signMessage: SignMessage, wallet: PublicKey, onSecond: () => void): Promise<Uint8Array> {
  const first = await signDerivationMessage(signMessage, wallet);
  onSecond();
  const second = await signDerivationMessage(signMessage, wallet);
  const same = equalBytes(first, second);
  second.fill(0);
  if (!same) {
    first.fill(0);
    throw new Error('Your wallet gives a different signature each time, so these keys could not be rebuilt later. Nothing was sealed. Use a standard wallet such as Phantom, Solflare or Backpack.');
  }
  return first;
}
