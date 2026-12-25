import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { NETWORK_NAME, NPM_URL, REPO_URL, SOURCE_URL, VERSION } from '../config';

const PAGES = [['/', 'Product'], ['/docs', 'Docs'], ['/research', 'Research'], ['/changelog', 'Changelog'], ['/status', 'Status']];
const Source = () => (REPO_URL ? <a href={REPO_URL}>Source</a> : <Link to={SOURCE_URL}>Source</Link>);

export function Header() {
  const [open, setOpen] = useState(false), { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className={open ? 'top open' : 'top'}>
      <Link className="name" to="/">SPARE</Link>
      <Link className="version" to="/changelog">{VERSION} · {NETWORK_NAME}</Link>
      <button className="plain burger" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav id="menu" aria-label="Main">
        {PAGES.map(([to, name]) => <NavLink key={to} to={to} end={to === '/'}>{name}</NavLink>)}
        <Source />
      </nav>
      <Link className="button launch" to="/app">Launch app</Link>
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <p>Not the official PQ Key Registry. Not affiliated with Solana, Anza or the Solana Foundation.</p>
      <p>Unaudited code. {REPO_URL && 'Open source. '}Use at your own risk. SPARE does not protect your funds, and never asks for a seed phrase or a private key.</p>
      <p>Not a security product. No financial advice.</p>
      <nav aria-label="Footer">
        <Link to="/docs">Docs</Link><Link to="/docs/limitations">Limitations</Link><Link to="/status">Status</Link>
        {REPO_URL ? <a href={REPO_URL}>GitHub</a> : <Source />}{NPM_URL ? <a href={NPM_URL}>npm</a> : <Link to="/docs/sdk">SDK</Link>}
        <Link to="/token">Token</Link>
      </nav>
    </footer>
  );
}

/** Goes to the top on a new page, or to the anchor once it is there: pages load on demand. */
export function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) { scrollTo(0, 0); return; }
    let tries = 0;
    const find = setInterval(() => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) target.scrollIntoView();
      if (target || ++tries > 60) clearInterval(find);
    }, 50);
    return () => clearInterval(find);
  }, [pathname, hash]);
  return null;
}

export function useTitle(title: string) {
  useEffect(() => { document.title = title ? `${title} | SPARE` : 'SPARE: a spare key for Q-Day'; }, [title]);
}

/** One listener for every copy button, those in compiled Markdown included. */
export function listenForCopy() {
  document.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-copy]');
    if (!button) return;
    const text = button.dataset.copy || button.parentElement?.querySelector('pre')?.textContent || '';
    const say = (word: string) => { button.textContent = word; setTimeout(() => { button.textContent = 'Copy'; }, 1600); };
    navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Select it by hand'));
  });
}
