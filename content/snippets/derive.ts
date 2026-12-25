import { DERIVATION_MESSAGE, deriveKeys } from 'spare-keys';

const message = new TextEncoder().encode(DERIVATION_MESSAGE);
const signature = await wallet.signMessage(message);

const { publicKeys, secretKeys } = deriveKeys(signature);
