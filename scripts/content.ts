import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Marked } from 'marked';
import type { Plugin } from 'vite';
import { DERIVATION_MESSAGE, MEMO_PROGRAM } from 'spare-keys';

const root = new URL('..', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const vector = JSON.parse(read('packages/spare-keys/test/vector.json'));
const pkg = JSON.parse(read('packages/spare-keys/package.json')) as { name: string; version: string; repository: { url: string } };

export type Heading = { id: string; text: string };
export type Page = {
  slug: string; title: string; summary: string; date?: string;
  html: string; headings: Heading[];
  /** Plain text by section, for the search. The first one is the introduction. */
  sections: { id: string; heading: string; text: string }[];
};

/** Facts of this deployment. The npm and GitHub links appear only once they exist. */
export function site() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'spare-amber-two.vercel.app';
  const onNpm = process.env.VITE_ON_NPM === '1', repo = process.env.VITE_REPO_URL || pkg.repository.url.replace(/^git\+|\.git$/g, '');
  const file = `/pkg/${pkg.name}-${pkg.version}.tgz`;
  return { onNpm, repo, file, install: onNpm ? pkg.name : `https://${host}${file}`, packageVersion: pkg.version };
}

function values(): Record<string, string> {
  const { onNpm, repo, file, install, packageVersion } = site();
  return {
    MESSAGE: DERIVATION_MESSAGE, MEMO_PROGRAM, PKG: install,
    PKG_NOTE: onNpm ? '' : `<p class="note">The package is not on the npm registry yet, so this command takes the file that this site serves. Do not install the name <code>${pkg.name}</code> alone before we announce it here: it could belong to someone else.</p>`,
    VECTOR_JSON: JSON.stringify(vector, null, 2), VECTOR_ROOT: vector.root, VECTOR_SIGNATURE: vector.signature, VECTOR_LEAF_3: vector.leaves[3],
    SOURCE: `${repo ? `The repository is on [GitHub](${repo}).` : 'The site repository is not public yet. Its link will appear here.'} The TypeScript source of the package is in the \`src\` folder of [the package file](${file}), version ${packageVersion}.`,
    SOURCES: '\n\n## Sources\n',
  };
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = (html: string) => html.replace(/<(svg|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Two marks are enough: comments step back, strings take the brass. */
export const highlight = (code: string, lang = '') => (!/^(ts|js)$/.test(lang) ? escape(code)
  : code.split(/(\/\/.*|'[^'\n]*'|"[^"\n]*")/).map((part, i) => (i % 2 ? `<span class="${part.startsWith('//') ? 'rem' : 'str'}">${escape(part)}</span>` : escape(part))).join(''));

export const codeBlock = (code: string, lang?: string) =>
  `<div class="code${/^(ts|js)$/.test(lang ?? '') ? '' : ' wrap'}"><button type="button" data-copy>Copy</button><pre tabindex="0"><code>${highlight(code, lang)}</code></pre></div>`;

export function compile(source: string): Page {
  const [, front, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source)!;
  const meta = Object.fromEntries(front.split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')]; }));
  const known = values();
  const text = body
    .replace(/\{\{snippet:([\w.]+)\}\}/g, (_, f) => read(`content/snippets/${f}`).trim())
    .replace(/\{\{diagram:(\w+)\}\}/g, (_, f) => read(`content/diagrams/${f}.svg`))
    .replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in known)) throw new Error(`Unknown value: ${k}`); return known[k]; });
  const headings: Heading[] = [];
  const marked = new Marked({ renderer: {
    code: ({ text: code, lang }) => codeBlock(code, lang),
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens), id = slugify(plain(inner));
      if (depth === 2) headings.push({ id, text: plain(inner) });
      return `<h${depth} id="${id}">${inner}</h${depth}>`;
    },
  }, hooks: { postprocess: (html) => html.replace(/<table>/g, '<div class="wide" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>') } });
  const html = marked.parse(text, { async: false });
  const sections = html.split(/(?=<h2 id=)/).map((part, i) => {
    const h = /^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/.exec(part);
    return { id: h?.[1] ?? '', heading: h ? plain(h[2]) : '', text: plain(h ? part.slice(h[0].length) : part), i };
  }).map(({ i: _, ...s }) => s);
  return { slug: meta.slug, title: meta.title, summary: meta.summary, ...(meta.date && { date: meta.date }), html, headings, sections };
}

const commit = () => {
  if (process.env.VITE_COMMIT) return process.env.VITE_COMMIT;
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
};

/** Markdown pages become modules at build time, `?code` files become highlighted blocks, and `virtual:site` holds the build facts. */
export const content = (): Plugin => ({
  name: 'content', enforce: 'pre',
  resolveId: (id) => (id === 'virtual:site' ? '\0site' : undefined),
  load(id) {
    if (id === '\0site') return `export default ${JSON.stringify({ ...site(), siteVersion: JSON.parse(read('package.json')).version, commit: commit(), built: new Date().toISOString() })}`;
    const [file, query] = id.split('?');
    if (file.includes('/content/') && file.endsWith('.md')) return `export default ${JSON.stringify(compile(readFileSync(file, 'utf8')))}`;
    if (file.includes('/content/snippets/') && query === 'code') return `export default ${JSON.stringify(codeBlock(readFileSync(file, 'utf8').trim(), 'ts'))}`;
  },
});
