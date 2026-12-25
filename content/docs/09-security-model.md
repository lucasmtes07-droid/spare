---
title: Security model
slug: security-model
summary: What you trust, what is secret and what an attacker can do.
---
This code is not audited. Use it at your own risk.

## What is secret

| Item | Secret | Where it lives |
|---|---|---|
| Wallet private key, seed phrase | Yes | In your wallet. SPARE never asks for either. |
| Signature of the SPARE message | Yes | In memory, then overwritten |
| Post-quantum private keys | Yes | In a Web Worker, until you close the page |
| Public keys | No | In your browser, and in the file you export |
| Root | No | On chain |

Overwriting memory in JavaScript is a best effort. The engine may keep copies until the page closes.

## What you trust

- **This site.** Its code sees the signature. A compromised site could steal your spare keys. To avoid that, run the package yourself.
- **Your wallet.** It must sign the exact message and give the same signature each time. The app checks both.
- **The libraries.** The cryptography comes from `@noble/post-quantum`. Its authors state that it has had [no independent audit](https://github.com/paulmillr/noble-post-quantum#security).

## What an attacker can do

**Another site asks you to sign the same message.** It gets your spare keys. It does not get your funds. The message says never to sign it elsewhere, but nothing can enforce that.

**Someone copies your root.** They can publish it from their own wallet. They cannot sign with the keys behind it.

**Someone forges your Ed25519 signature.** They could publish another root from your wallet, and the latest one counts. SPARE does not prevent this. The official registry asks for a [post-quantum signature](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md#update-authorization) to change a root.

**Someone measures the time of a signature.** JavaScript cannot promise constant time. The library warns that this matters most for Falcon. Here, keys sign random challenges in your own browser, and nothing else.

## What our server sees

The server relays a short list of Solana calls and can keep a public feed of seals. It receives your address and your transactions, which are public. It never receives a signature of the SPARE message or a private key. It holds no key of its own that can move funds.
