import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { NETWORK, REPO_URL } from './config';
import { Home } from './pages/Home';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/commit-mono/400.css';
import './theme.css';

const WalletShell = lazy(() => import('./wallet/WalletShell').then((m) => ({ default: m.WalletShell })));
const Make = lazy(() => import('./pages/Make').then((m) => ({ default: m.Make })));
const Verify = lazy(() => import('./pages/Verify').then((m) => ({ default: m.Verify })));
const Spec = lazy(() => import('./pages/Spec').then((m) => ({ default: m.Spec })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <nav className="top" aria-label="Main">
        <Link className="name" to="/">SPARE</Link>
        {NETWORK === 'devnet' && <span>Devnet</span>}
        <NavLink to="/verify">Verify</NavLink><NavLink to="/spec">Spec</NavLink>{REPO_URL && <a href={REPO_URL}>GitHub</a>}
      </nav>
      <Suspense fallback={<main className="page"><p>Opening the workshop.</p></main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route element={<WalletShell />}>
            <Route path="/make" element={<Make />} />
            <Route path="/verify" element={<Verify />} />
          </Route>
          <Route path="/spec" element={<Spec />} />
          <Route path="*" element={<main className="page"><h1>No such page.</h1><p><Link to="/">Go to the front page</Link></p></main>} />
        </Routes>
      </Suspense>
      <footer>
        <p>Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.</p>
        <p>Unaudited code. {REPO_URL && <><a href={REPO_URL}>Open source.</a> </>}Use at your own risk. SPARE does not protect your funds, and never asks for a seed phrase or a private key.</p>
        <p>Memecoin for fun. Not a security product. No financial advice.</p>
      </footer>
    </BrowserRouter>
  </StrictMode>,
);
