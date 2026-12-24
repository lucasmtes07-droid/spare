import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicKeyring } from '../core/keyring';
import { STATIONS } from '../schemes';
import { reduced } from '../scene/loop';
import { useScene } from '../scene/useScene';
import { clang } from '../sound';
import { useKeyring } from '../wallet/useKeyring';

export type Phase = 'idle' | 'forging' | 'pressing' | 'ready';
const ROWS = 3;

/** One bench: the 3D scene (or its still image), the Worker that holds the keys, and the order of events. */
export function useBench() {
  const keys = useKeyring();
  const { forget } = keys;
  const scene = useScene(async (canvas, fail) => (await import('../scene/workshop')).openWorkshop(canvas, fail), { near: true });
  const [phase, setPhase] = useState<Phase>('idle');
  const [at, setAt] = useState(-1);
  const [rows, setRows] = useState(0);
  const [cut, setCut] = useState(0);
  const [sound, setSound] = useState(false);
  const loud = useRef(false); loud.current = sound;
  const skipped = useRef(false);
  const session = useRef(0);
  const stations = useRef<(HTMLElement | null)[]>([]);

  const reset = useCallback(() => {
    session.current++; skipped.current = false; forget(); scene.api.current?.reset();
    stations.current.forEach((s) => { s?.style.setProperty('--t', '0'); const tape = s?.querySelector('.tape'); if (tape) tape.textContent = ''; });
    setPhase('idle'); setAt(-1); setRows(0); setCut(0);
  }, [forget, scene.api]);
  useEffect(() => () => { session.current++; }, []);

  /** Without WebGL, the same steps on the still image. */
  const tween = (seconds: number, on: (t: number) => void) => new Promise<void>((done) => {
    const start = performance.now();
    const step = () => {
      const t = reduced() || skipped.current ? 1 : Math.min(1, (performance.now() - start) / seconds / 1000);
      on(t); if (t < 1) requestAnimationFrame(step); else done();
    };
    step();
  });

  /** Makes the keys, then shows it. Resolves to the keyring, or to null if the bench was cleared meanwhile. */
  const run = async (make: () => Promise<PublicKeyring>) => {
    reset();
    const mine = session.current, gone = () => mine !== session.current;
    setPhase('forging'); setAt(0);
    scene.canvas.current?.closest('.workbench')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    let ring: PublicKeyring;
    try { ring = await make(); } catch (e) { if (gone()) return null; setPhase('idle'); setAt(-1); throw e; }
    for (const [i, { id }] of STATIONS.entries()) {
      if (gone()) return null;
      setAt(i);
      const el = stations.current[i], tape = el?.querySelector('.tape'), hex = ring.publicKeys[id];
      const css = el && getComputedStyle(el), room = el && css ? el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) : 200;
      const width = Math.max(8, Math.floor(room / (innerWidth < 760 ? 7.3 : 8.2)) & ~1), size = width * ROWS;
      const onPour = (t: number) => {
        el?.style.setProperty('--t', String(t));
        // The window slides over the real public key, and comes to rest on its first bytes.
        const from = t === 1 ? 0 : (Math.floor((t * Math.max(hex.length - size, 0)) / width) * width);
        if (tape) tape.textContent = hex.slice(from, from + size) + (t === 1 && hex.length > size ? '…' : '');
      };
      await (scene.api.current ? scene.api.current.pour(i, onPour) : tween(1.6, onPour));
      onPour(1);
    }
    if (gone()) return null;
    setAt(3); setPhase('pressing');
    const on = {
      step: (s: 'leaves' | 'nodes' | 'root') => { if (!gone()) setRows(s === 'leaves' ? 1 : s === 'nodes' ? 2 : 3); },
      blow: () => { if (loud.current) clang(); },
      cut: (n: number) => { if (!gone()) setCut(n); },
    };
    if (scene.api.current) await scene.api.current.press(ring.root, on);
    else {
      on.step('leaves'); await tween(1.1, () => {}); on.step('nodes'); on.blow(); await tween(1.1, () => {}); on.step('root');
      await tween(3, (t) => on.cut(Math.round(t * 64)));
    }
    if (gone()) return null;
    setRows(3); setCut(64); setPhase('ready');
    return ring;
  };

  const skip = () => { skipped.current = true; scene.api.current?.skip(); };
  const toggleSound = () => setSound((s) => { if (!s) clang(); return !s; });
  return { ...keys, scene, phase, at, rows, cut, sound, stations, run, reset, skip, toggleSound };
}
export type Bench = ReturnType<typeof useBench>;
