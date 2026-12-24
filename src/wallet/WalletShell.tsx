import '../polyfill';
import { useMemo } from 'react';
import { Outlet } from 'react-router-dom';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import type { Adapter } from '@solana/wallet-adapter-base';
import { NETWORK } from '../config';

/** Our own relay: it holds the RPC key and passes only the calls this site makes. */
const RPC_URL = `${location.origin}/api/rpc`;

// A throwaway in-memory wallet for local devnet tests: /make?burner. Compiled out of production builds.
const extraWallets: Adapter[] = [];
if (import.meta.env.DEV && NETWORK === 'devnet' && new URLSearchParams(location.search).has('burner')) {
  const { UnsafeBurnerWalletAdapter } = await import('@solana/wallet-adapter-unsafe-burner');
  extraWallets.push(new UnsafeBurnerWalletAdapter());
}

/** Everything that needs a wallet. Loaded only on the pages that use one. */
export function WalletShell() {
  // Phantom, Solflare and Backpack register themselves through the Wallet Standard.
  const wallets = useMemo(() => extraWallets, []);
  return (
    <ConnectionProvider endpoint={RPC_URL} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn(e.name, e.message)}><Outlet /></WalletProvider>
    </ConnectionProvider>
  );
}
