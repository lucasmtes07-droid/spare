---
title: Changelog
slug: changelog
summary: Every version of SPARE, newest first.
---
## v3 devnet

<time datetime="2026-12-25">25 December 2026</time>

- New package, `spare-keys` 0.1.0, with a command line tool. The site and its API now run on it.
- New documentation, with search, and three research articles.
- The sealing app has its own page, with three steps, the state of the connection and an export.
- New status, changelog and token pages. The token left every other page.
- The source is public on [GitHub](https://github.com/lucasmtes07-droid/spare).
- The derivation, the root and the memo did not change. Seals from earlier versions stay valid.

## v2 devnet

<time datetime="2026-12-24">24 December 2026</time>

- Demo forge: three real key pairs from random bytes, without a wallet.
- Every size and time on the bench is measured in the visitor's browser.
- The plate shows the latest root, and is engraved again when a new seal arrives.
- Still images replace the 3D scenes where WebGL is missing or slow.
- Wallet code loads only where it is needed. The first script went from 253 to 92 kB, compressed.

## v1 devnet

<time datetime="2026-12-24">24 December 2026</time>

- First public version, on devnet.
- Derivation of ML-DSA-44, Falcon-512 and SLH-DSA-128s keys from one wallet signature.
- Merkle root sealed in a Solana memo, and a page to verify it.
- Public specification with a fixed test vector.
