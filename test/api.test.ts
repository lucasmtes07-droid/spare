import { Keypair, PublicKey, Transaction, SystemProgram } from '@solana/web3.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as live from '../api/live';
import * as rpc from '../api/rpc';
import { MemoryStore } from '../api/_lib/store';
import { buildSealTransaction } from '../src/core/seal';

const wallet = Keypair.generate();
const blockhash = PublicKey.default.toBase58();
const root = '3f'.repeat(32);
const signature = '5'.repeat(88);
const post = (body: unknown) => new Request('http://x/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const seal = () => { const t = buildSealTransaction(wallet.publicKey, root, blockhash, 1); t.sign(wallet); return t; };

let upstream: ReturnType<typeof vi.fn>;
beforeEach(() => {
  (globalThis as { spareStore?: unknown }).spareStore = new MemoryStore();
  upstream = vi.fn(async () => new Response('{"jsonrpc":"2.0","id":1,"result":null}'));
  vi.stubGlobal('fetch', upstream);
});
afterEach(() => vi.unstubAllGlobals());

const onChain = (tx: Transaction, err: unknown = null) => upstream.mockImplementation(async (_u: string, init: { body: string }) =>
  new Response(JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(init.body).id, result: {
    slot: 1, blockTime: 1_800_000_000, version: 'legacy',
    meta: { err, fee: 5000, innerInstructions: [], preBalances: [], postBalances: [], logMessages: [] },
    transaction: { signatures: [signature], message: (() => {
      const m = tx.compileMessage();
      return { header: m.header, accountKeys: m.accountKeys.map(String), recentBlockhash: m.recentBlockhash, instructions: m.instructions };
    })() },
  } })));

describe('POST /api/live', () => {
  it('stores what the chain says, once', async () => {
    onChain(seal());
    for (let i = 0; i < 2; i++) expect((await live.POST(post({ signature, wallet: 'someone else', root: 'fake' }))).status).toBe(200);
    expect(await (await live.GET(new Request('http://x'))).json()).toEqual({
      network: 'devnet', count: 1, latest: [{ wallet: wallet.publicKey.toBase58(), root, signature, time: 1_800_000_000 }],
    });
  });
  it('refuses a transaction without a seal, a failed one, an unknown one, and junk', async () => {
    onChain(new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight: 1 }).add(SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: wallet.publicKey, lamports: 1 })));
    expect((await live.POST(post({ signature }))).status).toBe(422);
    onChain(seal(), { InstructionError: [0, 'x'] });
    expect((await live.POST(post({ signature }))).status).toBe(422);
    upstream.mockImplementation(async (_u: string, i: { body: string }) => new Response(JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(i.body).id, result: null })));
    expect((await live.POST(post({ signature }))).status).toBe(404);
    expect((await live.POST(post({ signature: 'x' }))).status).toBe(400);
    expect((await live.POST(post('not json'))).status).toBe(400);
  });
  it('limits repeated calls', async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await live.POST(post({ signature: 'x' }))).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('POST /api/rpc', () => {
  const send = (tx: Transaction) => rpc.POST(post({ method: 'sendTransaction', params: [tx.serialize().toString('base64'), { encoding: 'base64' }] }));
  it('relays reads and seals', async () => {
    expect((await rpc.POST(post({ method: 'getBalance', params: [] }))).status).toBe(200);
    expect((await send(seal())).status).toBe(200);
  });
  it('refuses everything else', async () => {
    const transfer = new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight: 1 }).add(SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: wallet.publicKey, lamports: 1 }));
    transfer.sign(wallet);
    expect((await send(transfer)).status).toBe(403);
    expect((await rpc.POST(post({ method: 'getProgramAccounts' }))).status).toBe(403);
    expect((await rpc.POST(post([{ method: 'getBalance' }]))).status).toBe(403);
    expect((await rpc.POST(post('x'.repeat(5000)))).status).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('works on Vercel without a database, and never reports a count it does not know', async () => {
    delete (globalThis as { spareStore?: unknown }).spareStore;
    vi.stubEnv('VERCEL', '1');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await rpc.POST(post({ method: 'getBalance' }))).status).toBe(200);
    expect(await (await live.GET(new Request('http://x'))).json()).toMatchObject({ count: null, latest: [] });
    log.mockRestore(); vi.unstubAllEnvs();
  });
  it('hides the upstream error', async () => {
    upstream.mockRejectedValue(new Error('https://x/?api-key=SECRET failed'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await rpc.POST(post({ method: 'getBalance' }));
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain('SECRET');
    expect(log.mock.calls.flat().join()).not.toContain('SECRET');
  });
});
