# Progress

## Step 1: technical core (2026-12-24), awaiting review
Done
- Derivation, Merkle root, memo, Worker, "Prove it", public JSON export, /verify, /spec. Styling is bare on purpose.
- Key generation matches NIST ACVP and Falcon round-3 vectors.
- The exact transaction passes simulation on devnet and mainnet. Fee: 5000 lamports.

Not done
- No real seal has been sent yet. The devnet RPC faucet is closed, so the wallet needs SOL from faucet.solana.com.
- Phantom, Solflare and Backpack have not been tried: only the burner test wallet.
- Public repository URL (`VITE_REPO_URL`).

Choices made
- `@solana/web3.js` 1.99: the wallet adapter does not support v3.
- A first seal asks for two signatures, to detect wallets whose signatures are not deterministic.
- Fourth leaf = SHA-256("SPARE-empty-v1"). Inner nodes use the tag "SPARE-node-v1".
- `signTransaction`, then send through our RPC, so the network is always the one shown on the site.

Known limits, for step 2 and 3
- The Memo Program accepts only signers as accounts, so a seal cannot carry a SPARE marker address. The live feed
  must learn of seals from our own /api (which checks each one on-chain), not by scanning the chain.
- A memo does not prove key possession: anyone can publish any root. Affects the counter and "Armed".
- The public mainnet RPC is not suitable for browsers. Mainnet needs the Helius proxy in /api.

## Step 2: the site (2026-12-24)
Done
- Direction B, "the vault", chosen. Corrected bio approved.
- Front page, /make (forge, merge, engraving, ring), /verify, /spec, X card.
- /api/live: the feed. A seal is stored only after the server reads it from chain. /api/rpc: relay that passes only our calls.
- `npm run e2e`: the full path in a real browser, with the real /api and a simulated chain.
- Captures in `docs/captures/`. The sealed, verify and share-card ones come from the simulated chain.

Not done
- A real seal on devnet, then mainnet, with Phantom, Solflare or Backpack.
- Upstash and Helius have not been tried with real accounts. 
- "Armed", the day's fees and the token address: step 3. The page says they are not open.

## Online (2026-12-24)
- https://spare-amber-two.vercel.app, Vercel project `spare`, on devnet. Deploy with `vercel deploy --prod`.
- No Upstash yet: the feed and the counter say they are unavailable. Seals and /verify work through the public devnet RPC.
- `uuid` is pinned to 11 under `rpc-websockets`: version 14 crashes Vercel functions.

## Next
Step 3: admin, hourly snapshots, CSV, /payouts. Then preview deployment and the `v1-spare` tag.
