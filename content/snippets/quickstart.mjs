import { generateKeyPairSync, sign } from 'node:crypto';
import { DERIVATION_MESSAGE, deriveKeys, memoPayload, merkleRoot } from 'spare-keys';

// A throwaway Ed25519 key stands in for the wallet.
const { privateKey } = generateKeyPairSync('ed25519');
const signature = sign(null, Buffer.from(DERIVATION_MESSAGE), privateKey);

const { publicKeys } = deriveKeys(signature);
console.log(publicKeys['ml-dsa-44'].length); // 1312
console.log(memoPayload(merkleRoot(publicKeys))); // SPARE:v1:…
