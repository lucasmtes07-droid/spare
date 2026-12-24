# SPARE

A spare key for Q-Day. SPARE makes three post-quantum key pairs in your browser from one wallet message
signature, and writes their Merkle root to Solana in a memo.

Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.
Unaudited code. Use at your own risk. SPARE does not protect your funds.

```sh
npm install
npm run dev        # devnet. Open /make?burner for a throwaway in-memory wallet
npm test           # fixed vectors, Merkle root, memo, transaction, export
npm run simulate   # runs the exact transaction through the real Memo Program; sends nothing
npm run devices    # mobile load time, then Chrome and WebKit with and without WebGL
npm run stills     # renders the fallback images again, after a change to a scene
npm run e2e        # full path in Chrome, with a simulated chain
npm run build
```

The protocol is in `src/core/protocol.ts` and on `/spec`. The fixed test vector is `test/vector.json`.
Facts used on the site are in `docs/SOURCES.md`.
