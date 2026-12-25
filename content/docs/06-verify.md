---
title: Verify a seal
slug: verify
summary: Three ways to read a root from chain, and how to check that it is yours.
---
The chain is the only source. None of these methods need our database.

## In the app

Open [Verify](/app/verify) and enter an address. If the wallet is yours, connect it and sign the message again. The app rebuilds your keys and compares the two roots.

## With the CLI

```sh
npx spare-keys verify <address>
```

## In code

```ts
import { verifySeal } from 'spare-keys';

const report = await verifySeal(address, { network: 'devnet' });
report.sealed; // true or false
report.root;   // the latest root, or null
```

## By hand

1. Open the transaction in an explorer.
2. Find the instruction to `{{MEMO_PROGRAM}}`.
3. Check that its only account is the wallet, and that the wallet signed.
4. Read the root after `SPARE:v1:`.

## Reading the answer

| Answer | Meaning |
|---|---|
| Sealed | This wallet published this root at this time. |
| Match | Whoever signed just now can rebuild the keys behind that root. |
| Not sealed, `complete: true` | The history that the RPC endpoint returned holds no seal. |
| Not sealed, `complete: false` | The wallet has more than 5,000 transactions. Older ones were not read. |

If the RPC endpoint fails, `verifySeal` throws an error. It never reports a failure as "not sealed".
