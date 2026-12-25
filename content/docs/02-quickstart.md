---
title: Quickstart
slug: quickstart
summary: Install the package, derive keys and read a seal.
---
You need Node 20.19 or later.

## Install

```sh
npm install {{PKG}}
```

{{PKG_NOTE}}

## Derive three keys

Save this as `demo.mjs`. It uses a throwaway key in place of a wallet.

```js
{{snippet:quickstart.mjs}}
```

```sh
node demo.mjs
```

Each run prints another memo, because each run makes another wallet key. With the same key, the memo is always the same.

## Use a real wallet

In a browser, ask the wallet to sign the same bytes:

```ts
{{snippet:derive.ts}}
```

`wallet` is any object with the `signMessage` function of the Solana wallet adapter. The signature is a secret. Anyone who has it can derive the same keys.

## Read a seal

```sh
npx spare-keys verify <address>
```

It prints the latest root of that wallet on devnet. The [CLI page](/docs/cli) lists the other options.
