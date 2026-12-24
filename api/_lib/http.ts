import { MemoryStore, hasDatabase, store } from './store.js';

/** Without a database, each server instance counts on its own: a weaker limit, but the relay keeps working. */
const fallback = new MemoryStore();

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

/** x-real-ip is set by Vercel and cannot be forged by the caller. */
export async function limited(request: Request, name: string, perMinute: number): Promise<boolean> {
  return (await (hasDatabase() ? store() : fallback).hit(`${name}:${request.headers.get('x-real-ip') ?? 'local'}`, 60)) > perMinute;
}

/** Turns an unexpected failure into a plain 503, with the detail in the server log only. */
export const guarded = (handler: (request: Request) => Promise<Response>) => async (request: Request) => {
  try { return await handler(request); } catch (e) {
    console.error(e instanceof Error ? e.message.replace(/api-key=[^&\s"]+/g, 'api-key=***') : 'unknown error');
    return json({ error: 'The service is unavailable. Try again in a minute.' }, 503);
  }
};
