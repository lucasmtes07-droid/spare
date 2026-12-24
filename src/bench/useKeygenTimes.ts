import { useEffect, useState } from 'react';
import type { Response } from '../core/spare.worker';
import type { SchemeId } from '../core/protocol';

const RUNS = 3;
/** Average key generation time in this browser, over three throwaway runs in a Worker once the page has settled. */
export function useKeygenTimes() {
  const [ms, setMs] = useState<Record<SchemeId, number> | null>(null);
  useEffect(() => {
    let worker: Worker | undefined;
    const timer = setTimeout(() => {
      worker = new Worker(new URL('../core/spare.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Response>) => { if (data.type === 'timed') setMs(data.ms); worker?.terminate(); };
      worker.postMessage({ type: 'time', runs: RUNS });
    }, 4500);
    return () => { clearTimeout(timer); worker?.terminate(); };
  }, []);
  return ms;
}
