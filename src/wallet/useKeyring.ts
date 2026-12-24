import { useCallback, useEffect, useRef, useState } from 'react';
import type { Request, Response } from '../core/spare.worker';
import type { Proof, PublicKeyring } from '../core/keyring';
import type { SchemeId } from '../core/protocol';

/** One Worker per page. Secret keys exist only inside it, and die with it. */
export function useKeyring() {
  const worker = useRef<Worker | null>(null);
  const abort = useRef<((e: Error) => void) | null>(null);
  const [timings, setTimings] = useState<Partial<Record<SchemeId, number>>>({});
  const [keyring, setKeyring] = useState<PublicKeyring | null>(null);
  const [measures, setMeasures] = useState<Partial<Record<SchemeId, Proof>>>({});
  const [proofs, setProofs] = useState<Proof[]>([]);

  const forget = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    abort.current?.(new Error('Keys forgotten.'));
    abort.current = null;
    setKeyring(null); setProofs([]); setTimings({}); setMeasures({});
  }, []);
  useEffect(() => forget, [forget]);

  const run = useCallback((request: Request, transfer: Transferable[], until: Response['type']) =>
    new Promise<Response>((resolve, reject) => {
      worker.current ??= new Worker(new URL('../core/spare.worker.ts', import.meta.url), { type: 'module' });
      const w = worker.current;
      abort.current = reject;
      w.onmessage = ({ data }: MessageEvent<Response>) => {
        if (data.type === 'key') setTimings((t) => ({ ...t, [data.id]: data.ms }));
        if (data.type === 'measure') setMeasures((m) => ({ ...m, [data.proof.id]: data.proof }));
        if (data.type === 'proof') setProofs((p) => [...p, data.proof]);
        if (data.type === 'error') reject(new Error(data.message));
        if (data.type === until) resolve(data);
      };
      w.onerror = () => reject(new Error('The key worker crashed. Reload the page.'));
      w.postMessage(request, transfer);
    }), []);

  const forge = useCallback(async (signature: Uint8Array) => {
    forget();
    // Transfer, not copy: the page loses access to these bytes.
    const own = signature.slice();
    signature.fill(0);
    const done = await run({ type: 'forge', signature: own }, [own.buffer], 'forged');
    if (done.type !== 'forged') throw new Error('Unexpected worker reply');
    setKeyring(done.keyring);
    return done.keyring;
  }, [forget, run]);

  /** A throwaway keyring from random bytes made inside the Worker. */
  const demo = useCallback(async () => {
    forget();
    const done = await run({ type: 'demo' }, [], 'forged');
    if (done.type !== 'forged') throw new Error('Unexpected worker reply');
    setKeyring(done.keyring);
    return done.keyring;
  }, [forget, run]);

  const prove = useCallback(async () => {
    setProofs([]);
    await run({ type: 'prove' }, [], 'proved');
  }, [run]);

  return { keyring, timings, measures, proofs, forge, demo, prove, forget };
}
