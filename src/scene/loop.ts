import type * as THREE from 'three';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `frame(time, dt)` while the canvas is on screen. Calls `slow` if the device cannot hold about 18 frames a second. */
export function loop(renderer: THREE.WebGLRenderer, frame: (t: number, dt: number) => void, slow?: () => void) {
  let last = 0, times: number[] | null = [];
  const tick = (ms: number) => {
    const t = ms / 1000, gap = t - last; last = t;
    if (times && gap < 1) {
      times.push(gap);
      if (times.length === 45) { const median = times.slice(10).sort((a, b) => a - b)[17]; times = null; if (median > 0.055 && slow) { slow(); return; } }
    }
    frame(t, Math.min(gap, 0.04));
  };
  const seen = new IntersectionObserver(([e]) => { last = performance.now() / 1000; renderer.setAnimationLoop(e.isIntersecting ? tick : null); });
  seen.observe(renderer.domElement);
  return () => { seen.disconnect(); renderer.setAnimationLoop(null); };
}
