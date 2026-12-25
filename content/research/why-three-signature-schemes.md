---
title: Why three signature schemes
slug: why-three-signature-schemes
date: 2026-12-25
summary: Two of our schemes rest on lattices and one on hashes. What that buys, and what happens if one falls.
---
A post-quantum signature scheme is a bet that some problem stays hard. SPARE derives keys for three schemes so that the bet does not rest on one problem.

## Two families

**Lattices.** ML-DSA-44 and Falcon-512 hide the private key behind problems on lattices, which are regular grids of points in many dimensions. ML-DSA uses module lattices. Falcon uses NTRU lattices. Both give signatures small enough for a transaction, because their lattices have a rich algebraic structure.

**Hashes.** SLH-DSA-128s uses nothing but a hash function. A key is the top of a large tree of hashes, and a signature opens a path through it. Its security rests on that function alone: nobody must be able to find an input for a given output.

The price is size.

| Scheme | Family | Public key | Signature |
|---|---|---:|---:|
| ML-DSA-44 | Lattice | 1,312 B | 2,420 B |
| Falcon-512 | Lattice | 897 B | about 660 B |
| SLH-DSA-128s | Hash | 32 B | 7,856 B |

Falcon signatures vary in length. In 60 signatures made with our package, they took 650 to 659 bytes.

## Why not three independent bets

ML-DSA and Falcon are different schemes, but they are cousins. An advance against structured lattices could weaken both at once. Counted by family, SPARE makes two bets, not three.

This is not only theory. On 30 November 2026, Anthropic published a new quantum attack on lattice problems. [Anza's account](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era) is that it scales better than earlier attacks, that it needs a practical quantum computer, which does not exist, and that its cost makes it unlikely to threaten ML-DSA or Falcon at their current sizes. Anza keeps both as viable options, and says that it will take a more conservative choice wherever it can.

## Then why keep two lattice schemes

They fail in different ways in practice.

- ML-DSA is a finished standard, FIPS 204. Falcon's standard, FIPS 206, is still not final.
- Falcon has the smallest signatures. On a chain, bytes are the main cost.
- Falcon signing uses floating-point arithmetic, which is hard to protect against timing attacks. ML-DSA avoids that arithmetic in its design.

A flaw in one implementation, or a late change in one standard, leaves the other alone.

## If a scheme falls

Take a system that accepts a signature from any key under a root. That is the plan for the official registry. Three things matter when a scheme breaks:

1. **The verifier must refuse it.** With "any key will do", the weakest scheme sets the security. The [registry specification](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md) says that validators would refuse the identifier of a broken scheme.
2. **The other keys must already be there.** After a break of Ed25519, nobody can tell the owner of a wallet from a forger. Keys committed earlier settle the question.
3. **Hidden public keys help.** The root shows only hashes. An attacker who can break a scheme still needs the public key to start from, and it stays hidden until its first use.

The set used by SPARE is also the default set of the registry, for similar reasons.

## What this does not say

Nothing on Solana accepts SPARE keys, so the fall of a scheme would cost a SPARE user nothing, and its survival protects no funds. We chose three schemes to show a sound commitment, with real keys and real sizes.
{{SOURCES}}
- [FIPS 204, Module-Lattice-Based Digital Signature Standard](https://csrc.nist.gov/pubs/fips/204/final), NIST, August 2024
- [FIPS 205, Stateless Hash-Based Digital Signature Standard](https://csrc.nist.gov/pubs/fips/205/final), NIST, August 2024
- [Falcon](https://falcon-sign.info/), specification and reference sizes
- [Solana's Post-Quantum Path in the AI Era](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era), Anza, 3 December 2026
- [PQ Key Registry protocol](https://github.com/solana-program/pq-key-registry/blob/main/docs/PROTOCOL.md), solana-program
- [SIMD-0759, Typed Transaction Signers](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md), on the status of FIPS 206
- [noble-post-quantum, security notes](https://github.com/paulmillr/noble-post-quantum#security), on Falcon signing
