import { describe, expect, it, vi } from 'vitest';
import { MEMO_PROGRAM, isAddress, memoPayload, readSeals, readTransaction, verifySeal, type MessageView } from '../src/index';
import { decodeBase58 } from '../src/base58';

const wallet = 'AKnL4NNf3DGWZJS6cPknBuEGnVsV4A4m5tgebLHaRSZ9', other = '11111111111111111111111111111112';
const root = '3f'.repeat(32), memo = memoPayload(root);
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const encode = (s: string) => { let n = BigInt('0x' + Buffer.from(s).toString('hex')), out = ''; while (n) { out = B58[Number(n % 58n)] + out; n /= 58n; } return out; };
const view = (over: Partial<MessageView['instructions'][0]> = {}, signers = 1): MessageView =>
  ({ accountKeys: [wallet, MEMO_PROGRAM, other], signers, instructions: [{ program: 1, accounts: [0], data: new TextEncoder().encode(memo), ...over }] });

describe('readSeals', () => {
  it('reads the wallet and the root', () => expect(readSeals(view())).toEqual([{ wallet, root }]));
  it.each([
    ['another program', view({ program: 2 })], ['no account', view({ accounts: [] })], ['two accounts', view({ accounts: [0, 2] })],
    ['an account that did not sign', view({ accounts: [2] })], ['a missing account', view({ accounts: [9] }, 10)],
    ['another memo', view({ data: new TextEncoder().encode(`${memo} `) })],
  ])('ignores %s', (_, message) => expect(readSeals(message)).toEqual([]));
});

const row = { signature: 'x', err: null, memo: `[73] ${memo}`, blockTime: 1 };
const tx = (owner = wallet, err: unknown = null) => ({
  blockTime: 1, meta: { err },
  transaction: { message: { accountKeys: [owner, MEMO_PROGRAM], header: { numRequiredSignatures: 1 }, instructions: [{ programIdIndex: 1, accounts: [0], data: encode(memo) }] } },
});
type Reply = { result?: unknown; error?: { code: number; message: string } };
const node = (answers: Record<string, Reply>) => vi.fn(async (_url: unknown, init?: { body?: unknown }) =>
  new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, ...answers[JSON.parse(String(init?.body)).method] }))) as unknown as typeof fetch;

describe('verifySeal', () => {
  it('reads a seal back', async () => {
    const report = await verifySeal(wallet, { fetch: node({ getSignaturesForAddress: { result: [row] }, getTransaction: { result: tx() } }) });
    expect(report).toEqual({ address: wallet, sealed: true, root, complete: true, seals: [{ root, signature: 'x', blockTime: 1 }] });
  });
  it('ignores a seal by another wallet, a failed one, and a newer transaction format', async () => {
    for (const reply of [{ result: tx(other) }, { result: tx(wallet, { InstructionError: [0, 'x'] }) }, { error: { code: -32015, message: 'version' } }]) {
      expect(await verifySeal(wallet, { fetch: node({ getSignaturesForAddress: { result: [row] }, getTransaction: reply }) })).toMatchObject({ sealed: false, root: null, complete: true });
    }
  });
  it('never turns an RPC problem into "not sealed"', async () => {
    const history = { getSignaturesForAddress: { result: [row] } };
    await expect(verifySeal(wallet, { fetch: node({ ...history, getTransaction: { error: { code: -32005, message: 'behind' } } }) })).rejects.toThrow('behind');
    await expect(verifySeal(wallet, { fetch: node({ ...history, getTransaction: { result: null } }) })).rejects.toThrow('Try again');
    await expect(verifySeal(wallet, { fetch: (async () => new Response('', { status: 500 })) as typeof fetch })).rejects.toThrow('500');
  });
  it('says so when the history is longer than the scan', async () => {
    const fetch = node({ getSignaturesForAddress: { result: Array.from({ length: 1000 }, (_, i) => ({ signature: `s${i}`, err: null, memo: null })) } });
    expect(await verifySeal(wallet, { fetch })).toMatchObject({ sealed: false, complete: false });
    expect(fetch).toHaveBeenCalledTimes(5);
  });
  it('refuses what is not an address, before any request', async () => {
    const fetch = node({});
    await expect(verifySeal('hello', { fetch })).rejects.toThrow('not a Solana address');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('knows an unknown transaction from an empty one', async () => {
    expect(await readTransaction('x', { fetch: node({ getTransaction: { result: null } }) })).toBeNull();
    expect(await readTransaction('x', { fetch: node({ getTransaction: { result: tx(wallet, 'failed') } }) })).toEqual([]);
  });
});

it('decodes base58 addresses', () => {
  expect(decodeBase58('11111111111111111111111111111112')).toEqual(Uint8Array.from([...Array(31).fill(0), 1]));
  expect([wallet, other, MEMO_PROGRAM].every(isAddress)).toBe(true);
  expect(['', 'hello', wallet.slice(8), `${wallet}1`, wallet.replace('N', '0')].some(isAddress)).toBe(false);
});
