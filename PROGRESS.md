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

## v2: the post-quantum locksmith's workshop (2026-12-24)
Done
- One WebGL scene (`src/scene/workshop.ts`) for the front-page bench and /make: moulds, pour, press, engraved plate.
- Demo key without a wallet: 64 random bytes made in the Worker follow the same path as a wallet signature.
- Every size and time shown is measured. The Merkle tree shows the real hashes.
- Still images rendered from the same scenes (`npm run stills`). They stay if WebGL is missing, emulated, slow, lost, or later than 3 s.
- Wallet code loads only on /make and /verify. First script: 92 kB gzip, was 253 kB.
- `npm run devices`: mobile load time, then the demo in Chrome, WebKit and iPhone-sized WebKit, with and without WebGL.

Known limits
- No database connected online, so the counter says so. It never shows a 0 it cannot know.
- 31 March 2027 is Anza's deadline for "Phase 1, securing assets", not a confirmed registry date. SIMD-0742 (8 KB) is a draft.
- Not tried on a physical iPhone: Xcode is not installed here, so WebKit stood in.

## v3: product first (2026-12-25)
Done
- `spare-keys` package and CLI. One source of truth: the Worker, the API and the site use it.
- Product, app, docs with search, research, changelog, status and token pages. `/make`, `/verify` and `/spec` redirect.
- Tests check constants, sizes, links and code extracts of the documentation against the code.
- The token appears only on `/token`, with one link in the footer.

Known limits
- `spare-keys` is not on npm: the owner must log in and publish. Until then the site serves the package file at `/pkg/`,
  and tells people not to install the bare name, which anyone could register.
- The repository is not public yet, so "Source" leads to the SDK page.
- SPARE roots do not include the wallet address, unlike the official registry. The docs say so.

## Next
Step 3: admin, hourly snapshots, CSV, /payouts. 
