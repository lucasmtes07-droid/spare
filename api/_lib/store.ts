import { Redis } from '@upstash/redis';
import { NETWORK } from './env.js';

export type SealRecord = { wallet: string; root: string; signature: string; time: number };
export interface Store {
  add(seal: SealRecord): Promise<void>;
  live(limit: number): Promise<{ count: number; latest: SealRecord[] }>;
  /** Counts a call in a fixed window. Returns the number of calls so far. */
  hit(key: string, seconds: number): Promise<number>;
}

const PREFIX = `spare:${NETWORK}:`;

class UpstashStore implements Store {
  constructor(private redis: Redis) {}
  /** Safe to repeat: every write is keyed by signature or by wallet. */
  async add(seal: SealRecord) {
    await this.redis.multi()
      .hset(`${PREFIX}seals`, { [seal.signature]: seal })
      .hsetnx(`${PREFIX}wallets`, seal.wallet, seal.signature)
      .zadd(`${PREFIX}feed`, { score: seal.time, member: seal.signature })
      .exec();
  }
  async live(limit: number) {
    const [count, signatures] = await this.redis.pipeline()
      .hlen(`${PREFIX}wallets`).zrange(`${PREFIX}feed`, 0, limit - 1, { rev: true }).exec<[number, string[]]>();
    if (!signatures.length) return { count, latest: [] };
    const found = (await this.redis.hmget<Record<string, SealRecord>>(`${PREFIX}seals`, ...signatures)) ?? {};
    return { count, latest: signatures.flatMap((s) => found[s] ?? []) };
  }
  async hit(key: string, seconds: number) {
    const k = `${PREFIX}rate:${key}:${Math.floor(Date.now() / 1000 / seconds)}`;
    const [n] = await this.redis.pipeline().incr(k).expire(k, seconds).exec<[number, number]>();
    return n;
  }
}

/** Local development and tests only. */
export class MemoryStore implements Store {
  private seals = new Map<string, SealRecord>();
  private hits = new Map<string, number>();
  async add(seal: SealRecord) { this.seals.set(seal.signature, seal); }
  async live(limit: number) {
    const all = [...this.seals.values()].sort((a, b) => b.time - a.time);
    return { count: new Set(all.map((s) => s.wallet)).size, latest: all.slice(0, limit) };
  }
  async hit(key: string, seconds: number) {
    const k = `${key}:${Math.floor(Date.now() / 1000 / seconds)}`, n = (this.hits.get(k) ?? 0) + 1;
    this.hits.set(k, n);
    return n;
  }
}

const credentials = () => ({
  url: process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN,
});
export const hasDatabase = () => { const { url, token } = credentials(); return Boolean(url && token); };

const shared = globalThis as { spareStore?: Store };
export function store(): Store {
  if (shared.spareStore) return shared.spareStore;
  const { url, token } = credentials();
  if (url && token) return (shared.spareStore = new UpstashStore(new Redis({ url, token })));
  // A deployment without a database must say so, not count seals in a memory that vanishes.
  if (process.env.VERCEL) throw new Error('Upstash is not configured');
  return (shared.spareStore = new MemoryStore());
}
