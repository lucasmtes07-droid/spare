# Facts and sources

Checked on 2026-12-24. Recheck before launch: the roadmap changed twice in December.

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
