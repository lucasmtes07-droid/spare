import { decodeBase58, isAddress } from './base58.js';
import { MEMO_PREFIX } from './constants.js';
import { readSeals } from './memo.js';

export type Network = 'devnet' | 'mainnet-beta';
export type RpcOptions = {
  /** Default: devnet, where SPARE runs today. */
  network?: Network;
  /** Your own Solana RPC endpoint. Default: the public one of the network, which is slow and rate limited. */
  rpcUrl?: string;
  fetch?: typeof fetch;
};
export type Seal = { root: string; signature: string; blockTime: number | null };
export type SealReport = {
  address: string;
  sealed: boolean;
  /** The root that counts: the latest one. */
  root: string | null;
  /** Newest first. */
  seals: Seal[];
  /** False if the wallet has more transactions than were read, so that older seals may be missing. */
  complete: boolean;
};

const PUBLIC_RPC: Record<Network, string> = { devnet: 'https://api.devnet.solana.com', 'mainnet-beta': 'https://api.mainnet-beta.solana.com' };
const UNSUPPORTED_TRANSACTION_VERSION = -32015;
const PAGE = 1000, MAX_PAGES = 5, RETRIES = 4;

export class RpcError extends Error {
  constructor(message: string, readonly code: number) { super(message); this.name = 'RpcError'; }
}

async function rpc<T>(method: string, params: unknown[], { network = 'devnet', rpcUrl = PUBLIC_RPC[network], fetch: request = fetch }: RpcOptions): Promise<T> {
  if (!rpcUrl) throw new Error(`Unknown network: ${network}`);
  for (let attempt = 0; ; attempt++) {
    const reply = await request(rpcUrl, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    if (reply.status === 429 && attempt < RETRIES) { await new Promise((r) => setTimeout(r, 500 * 2 ** attempt)); continue; }
    if (!reply.ok) throw new RpcError(reply.status === 429 ? 'The RPC endpoint is rate limited. Wait a minute, or use your own endpoint.' : `The RPC endpoint answered ${reply.status}.`, reply.status);
    const body = (await reply.json()) as { result?: T; error?: { code: number; message: string } };
    if (body.error) throw new RpcError(body.error.message, body.error.code);
    return body.result as T;
  }
}

type JsonTransaction = {
  blockTime?: number | null;
  meta: { err: unknown } | null;
  transaction: { message: {
    accountKeys: string[]; header: { numRequiredSignatures: number };
    instructions: { programIdIndex: number; accounts: number[]; data: string }[];
  } };
};

/** The seals in one confirmed transaction, or null if the chain does not know it (yet). A failed one holds none. */
export async function readTransaction(signature: string, options: RpcOptions = {}): Promise<{ wallet: string; root: string; blockTime: number | null }[] | null> {
  const tx = await rpc<JsonTransaction | null>('getTransaction', [signature, { commitment: 'confirmed', encoding: 'json', maxSupportedTransactionVersion: 0 }], options);
  if (!tx) return null;
  if (!tx.meta || tx.meta.err) return [];
  const { accountKeys, header, instructions } = tx.transaction.message;
  return readSeals({
    accountKeys, signers: header.numRequiredSignatures,
    instructions: instructions.map((i) => ({ program: i.programIdIndex, accounts: i.accounts, data: decodeBase58(i.data) })),
  }).map((seal) => ({ ...seal, blockTime: tx.blockTime ?? null }));
}

type HistoryRow = { signature: string; err: unknown; memo: string | null; blockTime?: number | null };

/**
 * Reads a wallet's seals from chain. It shows that this wallet published this root at this time.
 * It does not show that the wallet can still sign with the keys behind it.
 */
export async function verifySeal(address: string, options: RpcOptions = {}): Promise<SealReport> {
  if (!isAddress(address)) throw new Error('This is not a Solana address.');
  const seals: Seal[] = [];
  let before: string | undefined, complete = false;
  for (let page = 0; page < MAX_PAGES && !complete; page++) {
    const rows = await rpc<HistoryRow[]>('getSignaturesForAddress', [address, { limit: PAGE, before, commitment: 'confirmed' }], options);
    for (const row of rows) {
      if (row.err || !row.memo?.includes(MEMO_PREFIX)) continue;
      const found = await readTransaction(row.signature, options).catch((e) => {
        // Seals are legacy transactions. Without this, anyone could block a lookup by naming the wallet in a newer format.
        if (e instanceof RpcError && e.code === UNSUPPORTED_TRANSACTION_VERSION) return [];
        throw e;
      });
      if (!found) throw new Error('The RPC endpoint lists a memo that it cannot return yet. Try again in a moment.');
      const seal = found.find((s) => s.wallet === address);
      if (seal) seals.push({ root: seal.root, signature: row.signature, blockTime: row.blockTime ?? seal.blockTime });
    }
    complete = rows.length < PAGE;
    before = rows.at(-1)?.signature;
  }
  return { address, sealed: seals.length > 0, root: seals[0]?.root ?? null, seals, complete };
}
