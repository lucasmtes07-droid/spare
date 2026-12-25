import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as spare from 'spare-keys';
import { describe, expect, it } from 'vitest';
import { compile, type Page } from '../scripts/content';
import vector from '../packages/spare-keys/test/vector.json';

const load = (dir: string) => readdirSync(`content/${dir}`).filter((f) => f.endsWith('.md')).map((f) => compile(readFileSync(`content/${dir}/${f}`, 'utf8')));
const docs = load('docs'), research = load('research'), changelog = compile(readFileSync('content/changelog.md', 'utf8'));
const pathOf = new Map<string, Page>([
  ...docs.map((p) => [p.slug ? `/docs/${p.slug}` : '/docs', p] as const), ...research.map((p) => [`/research/${p.slug}`, p] as const), ['/changelog', changelog],
]);
const snippet = (f: string) => readFileSync(`content/snippets/${f}`, 'utf8');

describe('pages', () => {
  it.each([...pathOf])('%s: internal links and anchors exist', (_, page) => {
    expect(page.title && page.summary).toBeTruthy();
    expect(page.html).not.toContain('{{');
    for (const [, href] of page.html.matchAll(/href="(\/[^"]*)"/g)) {
      const [path, hash] = href.split('#');
      if (['/', '/app', '/app/verify'].includes(path) || path.startsWith('/pkg/')) continue;
      expect(pathOf.has(path), href).toBe(true);
      if (hash) expect(pathOf.get(path)!.headings.map((h) => h.id), href).toContain(hash);
    }
  });
  it('every article has a date and its sources', () => {
    for (const p of research) { expect(p.date).toMatch(/^\d{4}-\d\d-\d\d$/); expect(p.headings.at(-1)?.text).toBe('Sources'); }
  });
  it('never mentions the token outside the changelog', () => {
    for (const p of [...docs, ...research]) expect(p.html).not.toMatch(/\$SPARE|memecoin|airdrop/i);
  });
});

describe('what the pages say is what the code does', () => {
  const all = docs.map((p) => p.sections.map((s) => s.text).join(' ')).join(' ');
  it('constants', () => {
    for (const s of [spare.DERIVATION_MESSAGE, spare.HKDF_SALT, spare.LEAF_TAG, spare.NODE_TAG, spare.EMPTY_LEAF_TAG, spare.MEMO_PREFIX, spare.MEMO_PROGRAM, vector.root, ...spare.SCHEME_IDS]) expect(all).toContain(s);
    for (const id of spare.SCHEME_IDS) expect(all).toContain(`${id} ${spare.SEED_BYTES[id]} B ${spare.PUBLIC_KEY_BYTES[id].toLocaleString('en')} B`);
    expect(Object.values(spare.PUBLIC_KEY_BYTES).reduce((a, b) => a + b)).toBe(2241);
    expect(spare.memoPayload(vector.root)).toHaveLength(73);
  });
  it('the three extracts of the front page run, in order', async () => {
    const code = ['derive.ts', 'seal.ts', 'prove.ts'].map(snippet).join('\n').replace(/import (\{.*?\}) from 'spare-keys';/g, 'const $1 = spare;');
    const run = new Function('spare', 'wallet', `return (async () => { ${code}; return { root, memo, valid }; })()`);
    const wallet = { signMessage: async () => Uint8Array.from(Buffer.from(vector.signature, 'hex')) };
    expect(await run(spare, wallet)).toEqual({ root: vector.root, memo: `SPARE:v1:${vector.root}`, valid: true });
  });
  it('the quickstart program runs', () => {
    const { stdout, status } = spawnSync(process.execPath, ['--input-type=module', '-e', snippet('quickstart.mjs')], { encoding: 'utf8' });
    expect(status).toBe(0);
    expect(stdout).toMatch(/^1312\nSPARE:v1:[0-9a-f]{64}\n$/);
  });
  it('the command options in the docs exist', () => {
    const help = spawnSync(process.execPath, ['packages/spare-keys/dist/cli.js', '--help'], { encoding: 'utf8' }).stdout;
    for (const o of ['--network', '--rpc', '--json', '--signature']) { expect(all).toContain(o); expect(help).toContain(o); }
    expect(existsSync('packages/spare-keys/LICENSE')).toBe(true);
  });
});
