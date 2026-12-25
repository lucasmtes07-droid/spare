---
title: What post-quantum signatures cost on Solana
slug: what-post-quantum-signatures-cost-on-solana
date: 2026-12-25
summary: Real sizes against real transaction limits, and what the 8 KB proposal changes.
---
An Ed25519 signature takes 64 bytes. The smallest post-quantum signature in our set takes ten times more, and the largest 123 times more. On Solana, that cost lands first on the size of a transaction.

## The limits

| Format | Limit | Status on 25 December 2026 |
|---|---:|---|
| Legacy and v0 | 1,232 B | Live |
| v1, [SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md) | 4,096 B | Live since [15 September 2026](https://www.helius.dev/blog/solana-quantum-readiness) |
| v1, [SIMD-0742](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md) | 8,192 B | Draft |

## One signer, drawn to scale

A verifier needs the signature and the public key. An Ed25519 address is the public key itself, so today that part costs nothing more. A post-quantum key does not fit in an address, so it must travel too.

{{diagram:sizes}}

| Scheme | Key and signature | In 1,232 B | In 4,096 B | In 8,192 B |
|---|---:|---|---|---|
| Falcon-512 | about 1,560 B | No | Yes | Yes |
| ML-DSA-44 | 3,732 B | No | Yes, barely | Yes |
| SLH-DSA-128s | 7,888 B | No | No | Yes, barely |

## Barely is not enough

[SIMD-0759](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md) proposes a v2 transaction in which an ML-DSA-44 key can sign and pay the fee. With its two bytes of type information, one signer takes 3,734 bytes. The proposal gives the room left for everything else, accounts and instructions included:

- about 360 bytes under the current 4,096-byte limit
- about 4.4 KB under a limit of 8,192 bytes
- about 300 bytes for SLH-DSA-128s, even with 8,192 bytes

A second signer doubles the cost. Two ML-DSA-44 signers take 7,468 bytes.

## What SIMD-0742 is, and is not

It is often presented as the post-quantum upgrade. The text says something else: its main motivation is to make room for 128 accounts in a v1 transaction. It does not mention post-quantum signatures. Larger signatures are a consequence, and SIMD-0759 says that it does not depend on SIMD-0742 but is far more useful with it.

Its status is still "Draft". [Triton's summary of the roadmap](https://blog.triton.one/post-quantum-solana-at-triton-december-2026-update/) lists 8 KB transactions for January 2027, then 12 KB with post-quantum signing in February. These are targets, not commitments.

## The cost beyond the limit

**Bandwidth.** Every validator receives every signature. Anza ran a [private cluster](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era) with Falcon-512 on all transactions, and measured about 18,400 simple transfers per second. It had ten machines, and Anza notes that this does not put bandwidth to the test.

**Fees.** SIMD-0759 would charge a post-quantum signature the same as an Ed25519 one, and leaves the price of bandwidth to a later proposal.

**Indexing.** A transaction is known by its first signature. With 2,420 bytes, that no longer works as an identifier, and a 32-byte replacement is under discussion.

## The way around: commit first

There is another option. Do not send the keys. Send a commitment to them.

The three public keys of a SPARE keyring take 2,241 bytes. Their root takes 32. The whole seal, with its Ed25519 signature, is a legacy transaction of 243 bytes and fits five times over in the smallest limit. Its base fee is 5,000 lamports.

This moves the cost, it does not remove it. On the day a key is used, the key and the signature must still fit in a transaction. That is what the larger limits are for.
{{SOURCES}}
- [SIMD-0742, Increase TxV1 Size Limit to 8192 Bytes](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md), draft created on 30 November 2026
- [SIMD-0385, Transaction V1 Format](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md)
- [SIMD-0759, Typed Transaction Signers](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md), created on 8 December 2026
- [Solana's Post-Quantum Path in the AI Era](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era), Anza, 3 December 2026
- [Post-quantum Solana at Triton](https://blog.triton.one/post-quantum-solana-at-triton-december-2026-update/), Triton, 18 December 2026
- [Solana's quantum readiness](https://www.helius.dev/blog/solana-quantum-readiness), Helius, on the date of transaction v1
- [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) and [Falcon](https://falcon-sign.info/), for the sizes
- The size of the seal was measured with our package. Its fee comes from simulations on devnet and mainnet.
