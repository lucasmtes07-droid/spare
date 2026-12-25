# Facts and sources

Checked on 2026-12-24 and 2026-12-25. Recheck before launch: the roadmap changed twice in December.

| Claim | Status | Source |
|---|---|---|
| Anza is building a "PQ Key Registry", a native program that links a wallet's Ed25519 key to post-quantum keys | Confirmed | [Anza, 3 Dec 2026](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era) |
| It stores a 32-byte Merkle root | Confirmed | Anza post; [solana-program/pq-key-registry](https://github.com/solana-program/pq-key-registry) |
| Schemes: ML-DSA-44, Falcon-512 (round 3), SLH-DSA-SHA2-128s by default | Confirmed | Repository README and docs/PROTOCOL.md |
| Refundable deposit | About 0.0014 SOL in the Anza post; 0.00052 SOL (520,150 lamports, 11 Dec) in the repository. Say "a small refundable deposit". | Both |
| Registry target date: 31 March 2027 | NOT confirmed for the registry. That date was for "Phase 1, securing assets". Later sources give December 2026. | Anza post; [Helius](https://www.helius.dev/blog/solana-quantum-readiness); [KuCoin](https://www.kucoin.com/blog/solana-post-quantum-roadmap-february-2027); [Triton](https://blog.triton.one/post-quantum-solana-at-triton-december-2026-update/) |
| Registry is not live | No source says it is live. Repository status: "demo", not audited, no program ID. | Repository README |
| Post-quantum signatures on mainnet in February 2027, ML-DSA-44 first | Confirmed as a target | [Solana, 17 Dec 2026](https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus) (read through search results: the page refused direct access); Triton; Helius |
| No quantum computer can break Solana today | Confirmed | Anza post ("does not exist yet"); Helius |
| 8 KB transactions in January 2027 | A target. SIMD-0742 is still a draft | [Triton](https://blog.triton.one/post-quantum-solana-at-triton-december-2026-update/); [SIMD-0742](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md) |
| SIMD-0742 is about post-quantum signatures | NO. Its stated motivation is 128 accounts in a v1 transaction | [SIMD-0742](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0742-increase-txv1-size-limit.md) |
| v1 transactions, 4,096 bytes, are live on mainnet since 15 Sep 2026 | Confirmed: SIMD-0385 is "Activated"; date from Helius | [SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md); Helius |
| One ML-DSA-44 signer takes 3,734 bytes in a v2 transaction | A proposal, status "Idea" | [SIMD-0759](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md) |
| The registry derives keys from the wallet seed only, and its root includes the wallet address | Confirmed | Registry docs/PROTOCOL.md |
