import './polyfill';
import { StrictMode, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import type { Adapter } from '@solana/wallet-adapter-base';
import { RPC_URL, NETWORK } from './config';
import { Make } from './pages/Make';
import { Verify } from './pages/Verify';
import { Spec } from './pages/Spec';
import './theme.css';

function App({ extraWallets }: { extraWallets: Adapter[] }) {
  // Phantom, Solflare and Backpack register themselves through the Wallet Standard.
  const wallets = useMemo(() => extraWallets, [extraWallets]);
  return (
    <ConnectionProvider endpoint={RPC_URL} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn(e.name, e.message)}>
        <BrowserRouter>
          <header><Link to="/"><strong>SPARE</strong></Link><Link to="/verify">Verify</Link><Link to="/spec">Spec</Link></header>
          <Routes>
            <Route path="/" element={<Make />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/spec" element={<Spec />} />
            <Route path="*" element={<main><h1>Not found</h1></main>} />
          </Routes>
          <footer>
            <p>Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.</p>
            <p>Unaudited code. Open source. Use at your own risk. SPARE does not protect your funds.</p>
            <p>Memecoin for fun. Not a security product. No financial advice.</p>
          </footer>
        </BrowserRouter>
      </WalletProvider>
    </ConnectionProvider>
  );
}

// A throwaway in-memory wallet for local devnet tests: /?burner. Compiled out of production builds.
const extraWallets: Adapter[] = [];
if (import.meta.env.DEV && NETWORK === 'devnet' && new URLSearchParams(location.search).has('burner')) {
  const { UnsafeBurnerWalletAdapter } = await import('@solana/wallet-adapter-unsafe-burner');
  extraWallets.push(new UnsafeBurnerWalletAdapter());
}
createRoot(document.getElementById('root')!).render(<StrictMode><App extraWallets={extraWallets} /></StrictMode>);
