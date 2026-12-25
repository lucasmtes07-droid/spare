import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './pages/Home';
import { Footer, Header, ScrollManager, listenForCopy } from './shell/Shell';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/commit-mono/400.css';
import './theme.css';

const WalletShell = lazy(() => import('./wallet/WalletShell').then((m) => ({ default: m.WalletShell })));
const AppFrame = lazy(() => import('./pages/App').then((m) => ({ default: m.AppFrame })));
const SealApp = lazy(() => import('./pages/App').then((m) => ({ default: m.SealApp })));
const Verify = lazy(() => import('./pages/Verify').then((m) => ({ default: m.Verify })));
const Docs = lazy(() => import('./pages/Docs').then((m) => ({ default: m.Docs })));
const Research = lazy(() => import('./pages/Research').then((m) => ({ default: m.Research })));
const Article = lazy(() => import('./pages/Research').then((m) => ({ default: m.Article })));
const Changelog = lazy(() => import('./pages/Changelog').then((m) => ({ default: m.Changelog })));
const Status = lazy(() => import('./pages/Status').then((m) => ({ default: m.Status })));
const Token = lazy(() => import('./pages/Token').then((m) => ({ default: m.Token })));

listenForCopy();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollManager />
      <Header />
      <Suspense fallback={<main className="page"><p>Loading.</p></main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route element={<WalletShell />}>
            <Route path="/app" element={<AppFrame />}>
              <Route index element={<SealApp />} />
              <Route path="verify" element={<Verify />} />
            </Route>
          </Route>
          <Route path="/docs/:slug?" element={<Docs />} />
          <Route path="/research" element={<Research />} />
          <Route path="/research/:slug" element={<Article />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/status" element={<Status />} />
          <Route path="/token" element={<Token />} />
          <Route path="/make" element={<Navigate to="/app" replace />} />
          <Route path="/verify" element={<Navigate to="/app/verify" replace />} />
          <Route path="/spec" element={<Navigate to="/docs/key-derivation" replace />} />
          <Route path="*" element={<main className="page"><h1>No such page.</h1><p><Link to="/">Go to the front page</Link></p></main>} />
        </Routes>
      </Suspense>
      <Footer />
    </BrowserRouter>
  </StrictMode>,
);
