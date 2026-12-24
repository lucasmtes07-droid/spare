import { useEffect, useState } from 'react';

export type SealRecord = { wallet: string; root: string; signature: string; time: number };
/** `count` is null while no database is connected. */
export type Live = { count: number | null; latest: SealRecord[] };

/** Polls the feed while the tab is visible. `null`: not loaded yet. `'down'`: never loaded. */
export function useLive(): Live | null | 'down' {
  const [live, setLive] = useState<Live | null | 'down'>(null);
  useEffect(() => {
    let timer = 0, alive = true;
    const load = async () => {
      if (!document.hidden) {
        try {
          const r = await fetch('/api/live');
          if (!r.ok) throw new Error(String(r.status));
          const data = (await r.json()) as Live;
          if (alive) setLive(data);
        } catch { if (alive) setLive((v) => (v && v !== 'down' ? v : 'down')); }
      }
      if (alive) timer = window.setTimeout(load, 8000);
    };
    void load();
    return () => { alive = false; clearTimeout(timer); };
  }, []);
  return live;
}

/** Tells the feed about a seal. The server reads it from chain, which can lag by a few seconds. */
export async function announce(signature: string): Promise<boolean> {
  for (let i = 0; i < 4; i++) {
    const r = await fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ signature }) }).catch(() => null);
    if (r?.ok) return true;
    if (r && r.status !== 404 && r.status < 500) return false;
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
  return false;
}

export function ago(time: number, now = Date.now() / 1000): string {
  const s = Math.max(0, Math.round(now - time));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
