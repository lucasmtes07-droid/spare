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

## Step 2: design directions (2026-12-24), awaiting a choice
- Corrected bio approved.
- Two mock-ups in `design/` (a: steel wall, b: the vault), captures in `design/captures/`. Shared 3D keys in `src/scene/keys.ts`.
- The mock-ups use sample feed data. The site must only show real data.

## Next
Step 2: two design directions as captures, then the site. Step 3: admin and payouts.
