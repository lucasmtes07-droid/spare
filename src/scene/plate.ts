import { VAULT, makePlate, stage } from './keys';
import { loop, reduced } from './loop';
import { Sparks } from './sparks';

export type LivePlate = Awaited<ReturnType<typeof openPlate>>;

/** The front-page plate. `show` sets a root at once, `cut` engraves it one character at a time, a spark for each. */
export async function openPlate(canvas: HTMLCanvasElement, root: string, slow?: () => void) {
  const { renderer, scene, camera } = stage(canvas, { ...VAULT, shadow: 0 }), still = reduced();
  const plate = await makePlate(VAULT), sparks = new Sparks();
  scene.add(plate.mesh, sparks.mesh);
  let cutting = '', n = 0, since = 0, x = 0;
  const show = (r: string) => { cutting = ''; plate.engrave(r); draw(0, 0); };
  function draw(_: number, dt: number) {
    if (cutting) {
      since += dt;
      const next = Math.min(cutting.length, Math.floor(since / 0.06));
      if (next > n) {
        n = next; plate.engrave(cutting, n);
        const p = plate.spot(n - 1).applyEuler(plate.mesh.rotation);
        for (let i = 0; i < 12; i++) sparks.add(p, (Math.random() - 0.3) * 3.4, Math.random() * 3.6, 0.4);
        if (n === cutting.length) cutting = '';
      }
    }
    plate.mesh.rotation.y += (-0.1 + x * 0.09 - plate.mesh.rotation.y) * Math.min(1, dt * 3);
    sparks.step(dt); renderer.render(scene, camera);
  }
  plate.engrave(root); plate.mesh.rotation.set(-0.34, -0.1, 0);
  const onMove = (e: PointerEvent) => { x = (e.clientX / innerWidth) * 2 - 1; };
  if (!still) addEventListener('pointermove', onMove);
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.position.z = Math.max(9.6, 21 / camera.aspect); camera.updateProjectionMatrix(); draw(0, 0);
  };
  const watch = new ResizeObserver(resize); watch.observe(canvas); resize();
  const stop = still ? () => {} : loop(renderer, draw, slow);
  return {
    show, render: () => draw(0, 0),
    cut(r: string) { if (still) show(r); else { cutting = r; n = 0; since = 0; plate.engrave(''); } },
    dispose() { stop(); watch.disconnect(); removeEventListener('pointermove', onMove); renderer.dispose(); },
  };
}
