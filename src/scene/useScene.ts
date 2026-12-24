import { useEffect, useRef, useState } from 'react';

export type SceneApi = { dispose(): void };
/** 'wait': still image, scene loading. 'live': the canvas has drawn. 'still': the image stays. */
export type SceneStatus = 'wait' | 'live' | 'still';
const LIMIT = 3000;

/**
 * Opens a WebGL scene over a pre-rendered image of the same scene. The image stays if WebGL is missing, is emulated in
 * software, is not drawn within 3 s, runs too slowly, or loses its context.
 */
export function useScene<T extends SceneApi>(open: (canvas: HTMLCanvasElement, fail: () => void) => Promise<T>, { near = false } = {}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<T | null>(null);
  const opener = useRef(open); opener.current = open;
  const [status, setStatus] = useState<SceneStatus>('wait');
  useEffect(() => {
    const el = canvas.current!;
    let over = false, timer = 0, soon = 0;
    const fail = () => { if (over) return; over = true; clearTimeout(timer); api.current?.dispose(); api.current = null; setStatus('still'); };
    const start = () => {
      // On a first visit the limit counts from the click on the link, not from the end of the download.
      const spent = near || performance.now() > 10_000 ? 0 : performance.now();
      timer = window.setTimeout(fail, Math.max(0, LIMIT - spent));
      opener.current(el, fail).then((scene) => {
        if (over) { scene.dispose(); return; }
        clearTimeout(timer); api.current = scene; setStatus('live');
      }, fail);
    };
    const lost = (e: Event) => { e.preventDefault(); fail(); };
    el.addEventListener('webglcontextlost', lost);
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); start(); } }, { rootMargin: '700px' });
    // One task later: an effect undone at once (React strict mode) must not leave two renderers on one canvas.
    if (near) seen.observe(el); else soon = window.setTimeout(start);
    return () => { over = true; clearTimeout(timer); clearTimeout(soon); seen.disconnect(); el.removeEventListener('webglcontextlost', lost); api.current?.dispose(); api.current = null; };
  }, [near]);
  return { canvas, api, status };
}
