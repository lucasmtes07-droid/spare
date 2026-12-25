---
title: Overview
slug: ""
summary: What SPARE does, in one page.
---
SPARE makes three post-quantum key pairs from one signature by your Solana wallet, joins their public keys into one 32-byte Merkle root, and writes that root to Solana in a memo.

It is a working demo of an idea: commit to backup keys before you need them. It is not the official PQ Key Registry, and Solana does not use these keys.

{{diagram:flow}}

## The three steps

1. **Derive.** Your wallet signs a fixed text message. The signature is the only input to the key generation of [ML-DSA-44, Falcon-512 and SLH-DSA-128s](/docs/key-derivation). It happens in your browser.
2. **Seal.** The three public keys become [one root](/docs/merkle-commitment). Your wallet signs a transaction that holds a single [memo](/docs/memo-format) with that root.
3. **Prove.** Sign the same message again, at any time, and you get the same keys. Each one can sign a challenge, and the root still matches the one on chain.

## What a seal means

A seal shows that a wallet published a root at a given time. It does not show that the wallet can still use the keys behind it. The owner shows that by [deriving them again](/docs/verify).

## What it does not do

SPARE does not protect your funds today. No quantum computer can break Solana today either. Read the [limitations](/docs/limitations) before you build on it.

## Where to start

- To try it without a wallet, use the [demo on the front page](/#demo).
- To seal a root, [open the app](/app).
- To use the same code in your project, read the [quickstart](/docs/quickstart).
