---
title: Deriving PQ keys from an Ed25519 wallet signature
slug: deriving-pq-keys-from-an-ed25519-wallet-signature
date: 2026-12-25
summary: How our method works, why it gives the same keys each time, and where the official path is better.
---
A web page cannot read the seed of a wallet, and should never ask for it. It can ask for a signature. SPARE turns one signature into three post-quantum key pairs.

## The method

The wallet signs a fixed message. HKDF-SHA256 turns the 64-byte signature into a master seed, then into one seed per scheme. Each seed is the only input to the key generation of its scheme.

{{diagram:derivation}}

The [specification](/docs/key-derivation) gives every byte, with a test vector.

## Why it is deterministic

An Ed25519 signature has two halves, `R` and `S`. Both depend on a number `r`, which must never repeat across messages. Many older schemes draw it at random. [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032) computes it:

```text
h      = SHA-512(seed)
scalar = first half of h, clamped
prefix = second half of h
r      = SHA-512(prefix || message) mod L
```

The same seed and the same message give the same `r`, so the same signature, and the same keys.

A verifier cannot see whether `r` was computed this way. A wallet that shares its key between several parties often picks `r` at random, and its signatures are still valid. Keys derived from one of them could never be rebuilt. This is why the app asks for the signature twice before a first seal, and stops if the two differ.

## Does it survive a quantum computer?

It seems wrong to derive a post-quantum key from the scheme it should outlive. The answer depends on what the attacker gets.

A quantum computer could compute the `scalar` from a wallet address. That is enough to forge valid signatures. It is not enough to compute our signature, because `r` also needs the `prefix`. The prefix comes from the seed through SHA-512, and the scalar does not reveal it. Old signatures of the wallet would reveal their own `r`, but each one is a hash of the prefix, and a hash of that size stays out of reach.

So a forger could sign the SPARE message, but would get another signature, and other keys.

This holds on two conditions: the wallet follows RFC 8032, and the signature of the SPARE message never leaks. It is our own reasoning. No cryptographer has reviewed it.

## The limits

**The signature is a bearer secret.** Whoever sees it has the keys. A wallet seed never leaves the wallet, but this signature passes through a web page.

**Any site can ask for it.** The message tells you not to sign it elsewhere. Only your attention enforces that.

**Some wallets are excluded.** Shared-key wallets may sign at random. Hardware wallets often wrap the message.

## The official path is better

The [PQ Key Registry](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md) starts from the 32-byte secret seed of the wallet, inside the wallet. Its specification rules out any other wallet secret: "the seed is the only one a quantum attacker cannot recover from the address". By that rule, our method is not acceptable for the registry, whatever our argument above is worth.

| | SPARE | Registry |
|---|---|---|
| Starts from | A signature | The wallet seed |
| Runs in | A web page | The wallet or a local tool |
| Secret that can leak | The signature | None beyond the wallet's own |
| Root bound to the wallet | No, only by the memo | Yes |
| Works with today's wallets | Yes | Not yet |

The last line is the only reason for our method. It works today, in a browser, with a wallet you already have. That makes it good for a demo, and wrong for a safety net. When wallets support the registry, use them.
{{SOURCES}}
- [RFC 8032, Edwards-Curve Digital Signature Algorithm](https://www.rfc-editor.org/rfc/rfc8032), sections 5.1.5, 5.1.6 and 8.2
- [RFC 5869, HKDF](https://www.rfc-editor.org/rfc/rfc5869)
- [PQ Key Registry protocol](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md), sections "Key derivation" and "Key tree", read on 25 December 2026
- [Solana's Post-Quantum Path in the AI Era](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era), Anza, 3 December 2026
