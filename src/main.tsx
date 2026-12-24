import './polyfill';
import { StrictMode, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import type { Adapter } from '@solana/wallet-adapter-base';
import { NETWORK, REPO_URL } from './config';
import { Home } from './pages/Home';
import { Make } from './pages/Make';
import { Verify } from './pages/Verify';
import { Spec } from './pages/Spec';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/commit-mono/400.css';
import './theme.css';

/** Our own relay: it holds the RPC key and passes only the calls this site makes. */
const RPC_URL = `${location.origin}/api/rpc`;

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  return null;
}

function App({ extraWallets }: { extraWallets: Adapter[] }) {
  // Phantom, Solflare and Backpack register themselves through the Wallet Standard.
  const wallets = useMemo(() => extraWallets, [extraWallets]);
  return (
    <ConnectionProvider endpoint={RPC_URL} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn(e.name, e.message)}>
        <BrowserRouter>
          <ScrollToTop />
          <nav className="top" aria-label="Main">
            <Link className="name" to="/">SPARE</Link>
            {NETWORK === 'devnet' && <span>Devnet</span>}
            <NavLink to="/verify">Verify</NavLink><NavLink to="/spec">Spec</NavLink>
          </nav>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/make" element={<Make />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/spec" element={<Spec />} />
            <Route path="*" element={<main className="page"><h1>No such page.</h1><p><Link to="/">Go to the front page</Link></p></main>} />
          </Routes>
          <footer>
            <p>Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.</p>
            <p>Unaudited code. {REPO_URL ? <a href={REPO_URL}>Open source.</a> : 'The source is not public yet.'} Use at your own risk. SPARE does not protect your funds, and never asks for a seed phrase or a private key.</p>
            <p>Memecoin for fun. Not a security product. No financial advice.</p>
          </footer>
        </BrowserRouter>
      </WalletProvider>
    </ConnectionProvider>
  );
}

// A throwaway in-memory wallet for local devnet tests: /make?burner. Compiled out of production builds.
const extraWallets: Adapter[] = [];
if (import.meta.env.DEV && NETWORK === 'devnet' && new URLSearchParams(location.search).has('burner')) {
  const { UnsafeBurnerWalletAdapter } = await import('@solana/wallet-adapter-unsafe-burner');
  extraWallets.push(new UnsafeBurnerWalletAdapter());
}
createRoot(document.getElementById('root')!).render(<StrictMode><App extraWallets={extraWallets} /></StrictMode>);
