---
title: SDK
slug: sdk
summary: The spare-keys package for TypeScript and JavaScript.
---
`spare-keys` is the code this site runs. It has two dependencies, [@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum) and [@noble/hashes](https://github.com/paulmillr/noble-hashes). It works in Node 20.19 or later and in current browsers. The licence is MIT.

```sh
npm install {{PKG}}
```

{{PKG_NOTE}}

## deriveKeys(signature, options?)

Makes the three key pairs.

```ts
{{snippet:derive.ts}}
```

- `signature`: 64 bytes, or 128 hex characters. The function does not change it. Overwrite it when you are done.
- `options.onKey(scheme, ms)`: called after each key, with the time it took.
- Returns `{ publicKeys, secretKeys }`, two records indexed by scheme identifier.

In a browser, call it in a Web Worker. SLH-DSA key generation can block a page for a moment.

## merkleRoot(publicKeys)

Returns the root as 64 hex characters. `merkleTree(publicKeys)` returns `{ leaves, nodes, root }`.

## memoPayload(root)

Returns the text of the memo. `parseMemo(text)` does the reverse, and returns `null` if the format is wrong.

```ts
{{snippet:seal.ts}}
```

## verifySeal(address, options?)

Reads the seals of a wallet from chain.

| Option | Default |
|---|---|
| `network` | `'devnet'`. The other value is `'mainnet-beta'`. |
| `rpcUrl` | The public endpoint of the network. It is rate limited. |
| `fetch` | The global `fetch` |

Returns `{ address, sealed, root, seals, complete }`, with the newest seal first.

## sign and verify

`sign(scheme, message, secretKey)` and `verify(scheme, signature, message, publicKey)` call the scheme itself.

```ts
{{snippet:prove.ts}}
```

## Other exports

- `DERIVATION_MESSAGE`, `SCHEME_IDS`, `MEMO_PROGRAM` and the other constants of the specification.
- `readSeals(message)`: finds seals in a message that you decoded yourself.
- `readTransaction(signature, options)`: finds seals in one transaction.

## Source

{{SOURCE}}
