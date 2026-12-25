import { sign, verify } from 'spare-keys';

const challenge = crypto.getRandomValues(new Uint8Array(32));
const proof = sign('falcon-512', challenge, secretKeys['falcon-512']);

const valid = verify('falcon-512', proof, challenge, publicKeys['falcon-512']);
