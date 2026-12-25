---
title: CLI
slug: cli
summary: Read a seal or rebuild public keys from a terminal.
---
The [package](/docs/sdk) includes a command. After you install it, run it with `npx spare-keys`. To run it without an install:

```sh
npx {{PKG}} --help
```

{{PKG_NOTE}}

## verify

Reads the memos of a wallet from chain and prints its latest root.

```sh
npx spare-keys verify <address>
```

| Option | Meaning |
|---|---|
| `--network` | `devnet`, the default, or `mainnet-beta` |
| `--rpc <url>` | Your own RPC endpoint |
| `--json` | The full report as JSON |

The exit code is 0 if the wallet has a seal, 1 if none was found and 2 on error.

## derive

Rebuilds the public keys and the root from a signature, away from any browser. It makes no network call and never prints a secret key.

```sh
npx spare-keys derive --signature <hex>
```

The signature is a secret, and a shell keeps its history. To keep it out, read it from a file or another program:

```sh
npx spare-keys derive --signature - < signature.txt
```

To check your install, use the public [test signature](/docs/key-derivation#test-vector):

```sh
npx spare-keys derive --signature {{VECTOR_SIGNATURE}}
```

The last two lines must be:

```text
Root  {{VECTOR_ROOT}}
Memo  SPARE:v1:{{VECTOR_ROOT}}
```

## Where the signature comes from

This site never shows or exports your signature. To get one yourself, sign the raw bytes of the message with your own tool. The `solana sign-offchain-message` command adds a header to the message, so its signature gives other keys.
