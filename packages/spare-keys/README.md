# spare-keys

Three post-quantum key pairs from one Ed25519 wallet signature, one 32-byte Merkle root, and a reader for the
SPARE seals on Solana.

Unaudited code. Use at your own risk. Not the official PQ Key Registry. Not affiliated with Solana, Anza or the
Solana Foundation. Solana does not use these keys, and they do not protect your funds.

## Use

```ts
import { DERIVATION_MESSAGE, deriveKeys, memoPayload, merkleRoot, verifySeal } from 'spare-keys';

const signature = await wallet.signMessage(new TextEncoder().encode(DERIVATION_MESSAGE));
const { publicKeys, secretKeys } = deriveKeys(signature); // ML-DSA-44, Falcon-512, SLH-DSA-SHA2-128s
const memo = memoPayload(merkleRoot(publicKeys));         // SPARE:v1:<64 hex characters>

const report = await verifySeal(address, { network: 'devnet' });
report.root; // the latest root sealed by that wallet, or null
```

The signature is a secret: whoever has it can derive the same keys.

| Function | Result |
|---|---|
| `deriveKeys(signature)` | The public and secret keys. Takes 64 bytes or 128 hex characters. |
| `merkleRoot(publicKeys)` | The root, as 64 hex characters. `merkleTree` gives every hash. |
| `memoPayload(root)` | The text of the memo. `parseMemo` does the reverse. |
| `verifySeal(address, options)` | The seals of a wallet, read from chain. Throws if the RPC endpoint fails. |
| `sign`, `verify` | The signature functions of each scheme. |

## Command line

```sh
spare-keys verify <address> [--network devnet|mainnet-beta] [--rpc <url>] [--json]
spare-keys derive --signature <hex>
spare-keys derive --signature - < signature.txt   # stays out of your shell history
```

`verify` exits with 0 if the wallet has a seal, 1 if none was found and 2 on error.

Node 20.19 or later. The cryptography comes from
[@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum). MIT licence.
