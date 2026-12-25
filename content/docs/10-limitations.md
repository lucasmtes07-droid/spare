---
title: Limitations
slug: limitations
summary: What SPARE cannot do. Read this first.
---
## It does not protect funds

Solana accepts Ed25519 signatures. It does not know your spare keys, and a SPARE root gives no right to anything. If Ed25519 broke tomorrow, a SPARE seal would not help you.

## It is not the official registry

Anza is building a [PQ Key Registry](https://github.com/solana-program/pq-key-registry). Its repository calls it a demo, and it has no fixed program address yet. SPARE roots are not compatible with it:

| | SPARE | Official registry |
|---|---|---|
| Keys come from | A wallet signature | The wallet's secret seed |
| Tree | 4 leaves | 32 leaves |
| Root includes the wallet | No | Yes |
| Storage | A memo | An account of the program |
| Changing a root | The wallet signs a new memo | The wallet and its ML-DSA-44 key both sign |
| Read by validators | Never | Planned, if Ed25519 breaks |

When the registry opens, register through your own wallet. We will link to that path here.

## It is not an emergency

No quantum computer can break Solana today. Nobody knows when one could.

## Known gaps

- The code is not audited.
- Hardware wallets often sign messages in a wrapped format. The app detects this and stops.
- Wallets with random signatures cannot be used. The app detects this too.
- The seal has been tested on a simulated chain, and by simulation on devnet and mainnet. We have not yet made a real seal with Phantom, Solflare or Backpack.
- Reading a wallet stops after its latest 5,000 transactions.
