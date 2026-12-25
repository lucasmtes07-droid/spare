# SPARE

A spare key for Q-Day. SPARE makes three post-quantum key pairs in your browser from one wallet message
signature, and writes their Merkle root to Solana in a memo.

Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.
Unaudited code. Use at your own risk. SPARE does not protect your funds.

```sh
npm install
npm run dev        # devnet. Open /app?burner for a throwaway in-memory wallet
npm test           # package, CLI, API, and the documentation checked against the code
npm run simulate   # runs the exact transaction through the real Memo Program; sends nothing
npm run devices    # mobile load time, then Chrome and WebKit with and without WebGL
npm run stills     # renders the fallback images again, after a change to a scene
npm run e2e        # full path in Chrome, with a simulated chain
npm run build
```

- `packages/spare-keys`: the protocol, the on-chain reader and the CLI. The site and the API import it.
- `content`: documentation, research and changelog in Markdown. The front-page code extracts are in `content/snippets`.
- `src`: the site. `api`: the seal feed and the RPC relay, as Vercel functions.
- `docs/SOURCES.md`: the facts used on the site, with their sources.

Every release adds an entry to `content/changelog.md` and changes `version` in `package.json`.

| Variable | Use |
|---|---|
| `VITE_SOLANA_NETWORK` | `mainnet-beta` for mainnet. Default: devnet |
| `HELIUS_API_KEY` or `SOLANA_RPC_URL` | Private RPC endpoint, server side only |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash database for the counter and the log |
| `VITE_REPO_URL` | Repository behind every GitHub link. Default: `repository` in the package. Empty hides the links |
| `VITE_ON_NPM` | `1` once `spare-keys` is on npm. Shows the npm link and the short install command |
| `VITE_TOKEN_ADDRESS` | Address shown on `/token` |

MIT licence.
