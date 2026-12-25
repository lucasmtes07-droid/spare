import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import type { Page } from '../../scripts/content';
import { Prose } from '../shell/Prose';
import { useTitle } from '../shell/Shell';

const files = import.meta.glob<Page>('../../content/docs/*.md', { eager: true, import: 'default' });
/** In file order: 01, 02, 03. */
const PAGES = Object.keys(files).sort().map((k) => files[k]);
const pathOf = (p: Page) => (p.slug ? `/docs/${p.slug}` : '/docs');

type Hit = { to: string; page: string; heading: string; excerpt: string; score: number };
/** Every word must be in the section. Titles weigh more than headings, and headings more than text. */
export function search(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return PAGES.flatMap((page) => page.sections.flatMap((s) => {
    const title = page.title.toLowerCase(), heading = s.heading.toLowerCase(), text = s.text.toLowerCase();
    let score = 0;
    for (const w of words) {
      const points = (title.includes(w) ? (s.id ? 2 : 8) : 0) + (heading.includes(w) ? 5 : 0) + (text.includes(w) ? 1 : 0);
      if (!points || !(heading.includes(w) || text.includes(w) || !s.id)) return [];
      score += points;
    }
    const at = Math.max(0, text.indexOf(words[0]) - 36);
    return [{ to: pathOf(page) + (s.id && `#${s.id}`), page: page.title, heading: s.heading, excerpt: (at ? '…' : '') + s.text.slice(at, at + 110), score }];
  })).sort((a, b) => b.score - a.score).slice(0, 8);
}

function Search() {
  const [query, setQuery] = useState(''), hits = useMemo(() => search(query), [query]);
  const input = useRef<HTMLInputElement>(null), navigate = useNavigate();
  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as Element).closest('input, textarea')) return;
      e.preventDefault(); input.current?.focus();
    };
    addEventListener('keydown', focus);
    return () => removeEventListener('keydown', focus);
  }, []);
  return (
    <form role="search" className="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) { void navigate(hits[0].to); setQuery(''); } }}
      onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); input.current?.focus(); } }}>
      <label htmlFor="q">Search the docs</label>
      <input id="q" ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" spellCheck={false} aria-describedby="hint" />
      <p id="hint" className="quiet">Press / to search</p>
      {query.trim() && <ul aria-label="Results">
        {hits.map((h) => <li key={h.to}><Link to={h.to} onClick={() => setQuery('')}><b>{h.page}{h.heading && `, ${h.heading}`}</b><span>{h.excerpt}</span></Link></li>)}
        {!hits.length && <li className="none">Nothing found. Try one word, such as “memo”.</li>}
      </ul>}
    </form>
  );
}

export function Docs() {
  const { slug = '' } = useParams(), at = PAGES.findIndex((p) => p.slug === slug), page = PAGES[at];
  useTitle(page ? (page.slug ? `${page.title}, docs` : 'Docs') : 'Docs');
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [slug]);
  return (
    <div className="docs">
      <aside>
        <Search />
        <button className="plain contents" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Hide pages' : 'All pages'}</button>
        <nav className={menu ? 'open' : ''} aria-label="Docs">{PAGES.map((p) => <NavLink key={p.slug} to={pathOf(p)} end>{p.title}</NavLink>)}</nav>
      </aside>
      <main>
        {page ? <article>
          <h1>{page.title}</h1>
          <p className="lead">{page.summary}</p>
          <Prose html={page.html} />
          <nav className="turn" aria-label="Next pages">
            {PAGES[at - 1] && <Link to={pathOf(PAGES[at - 1])}><span>Previous</span>{PAGES[at - 1].title}</Link>}
            {PAGES[at + 1] && <Link className="next" to={pathOf(PAGES[at + 1])}><span>Next</span>{PAGES[at + 1].title}</Link>}
          </nav>
        </article> : <><h1>No such page.</h1><p>Search, or start with the <Link to="/docs">overview</Link>.</p></>}
      </main>
      {page && page.headings.length > 1 && <nav className="toc" aria-label="On this page"><p>On this page</p>{page.headings.map((h) => <Link key={h.id} to={`#${h.id}`}>{h.text}</Link>)}</nav>}
    </div>
  );
}
