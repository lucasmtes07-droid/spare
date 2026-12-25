import { memoPayload, merkleRoot } from 'spare-keys';

const root = merkleRoot(publicKeys);
const memo = memoPayload(root); // "SPARE:v1:" + 64 hex characters
