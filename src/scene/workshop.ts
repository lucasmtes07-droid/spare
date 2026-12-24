import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { VAULT, chainKey, latticeKey, makePlate, metal, stage, treeKey } from './keys';
import { loop, reduced } from './loop';
import { Sparks, patterns } from './sparks';

const BRASS = '#c4913a';
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const { lerp } = THREE.MathUtils;
/** Heights: the bench top, the bed of the press, and the press head when it is up. */
const BENCH = -2.7, BED = -2.0, HEAD_UP = 7.4;

/** Metal that exists only above a moving line, and glows where it was just poured. */
function pourable(material: THREE.MeshStandardMaterial) {
  const u = { uLine: { value: 9 }, uHeat: { value: 0 }, uGlow: { value: 0 } };
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalY = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLocalY; uniform float uLine, uHeat, uGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vLocalY < uLine) discard;
        totalEmissiveRadiance += vec3(1.0, 0.42, 0.07) * (uHeat * 2.4 * smoothstep(0.9, 0.0, vLocalY - uLine) + uGlow);`);
  };
  return u;
}


/** The skin of cast iron: coarse sand, in grey. Seeded. */
function castSkin() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, 512, 512);
  let n = 23; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) { const v = rnd() > 0.5 ? 255 : 20; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.22})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 0.6 + rnd() * 2.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export type PressStep = 'leaves' | 'nodes' | 'root';
export type Workshop = Awaited<ReturnType<typeof openWorkshop>>;

/** The bench: three iron moulds, one per scheme, and a press that turns the three keys into one engraved plate. */
export async function openWorkshop(canvas: HTMLCanvasElement, slow?: () => void) {
  const { renderer, scene, camera, sun } = stage(canvas, { ...VAULT, shadow: 0.55 });
  const still = reduced();
  sun.position.set(-9, 5, 7); sun.color.set('#ffe2ba'); sun.intensity = 2.6; // The lamp stands on the left.
  const skin = castSkin();
  const iron = (color: string, rough = 0.62) => new THREE.MeshStandardMaterial({ color, metalness: 0.82, roughness: rough, envMapIntensity: 0.5, bumpMap: skin, bumpScale: 2.2, roughnessMap: skin });
  const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(0.07, h / 3)), m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; return mesh;
  };
  const brass = metal(BRASS, VAULT), steel = metal(VAULT.key, VAULT);
  const bench = new THREE.Group();
  bench.add(box(60, 0.7, 6, iron('#5a5049', 0.7), 0, BENCH - 0.35, 1), box(60, 0.07, 0.06, brass, 0, BENCH - 0.06, 4.03));
  scene.add(bench);
  const sparks = new Sparks(); scene.add(sparks.mesh);
  const glow = new THREE.PointLight('#ff8a2a', 0, 9, 1.6); scene.add(glow);

  const stations = [latticeKey(), treeKey(), chainKey()].map((g, i) => {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!, scale = 4.5 / (max.y - min.y), material = metal(VAULT.key, VAULT), pour = pourable(material);
    const mould = new THREE.Group(), key = new THREE.Group(), mesh = new THREE.Mesh(g, material);
    mould.add(box(2.5, 5.15, 0.5, iron('#6b6762'), 0, BENCH + 2.575, -0.45));
    for (const x of [-1.05, 1.05]) for (const y of [BENCH + 0.22, BENCH + 4.93]) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 12).scale(1, 1, 0.6), brass); bolt.position.set(x, y, -0.2); bolt.castShadow = true; mould.add(bolt);
    }
    // The hollow the metal runs into: the key itself, flattened and black.
    const hollow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0f0c0a' }));
    hollow.scale.set(scale * 1.05, scale * 1.012, 0.05); hollow.position.set(0, 2.1, -0.19); mould.add(hollow);
    key.add(mesh); key.scale.setScalar(scale); scene.add(mould, key);
    return { mould, key, mesh, pour, scale, top: max.y, bottom: min.y, x: 0, out: 0, sway: i * 1.7 };
  });

  const press = new THREE.Group(), head = new THREE.Group();
  for (const x of [-4.75, 4.75]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 16, 32), steel); post.position.set(x, 5.9, 0); post.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.5, 32), brass); foot.position.set(x, BED + 0.02, 0); foot.castShadow = true; press.add(post, foot);
  }
  press.add(box(11.2, 0.6, 2.8, iron('#6b6762'), 0, BED - 0.36, 0));
  head.add(box(10.4, 1.3, 2.3, iron('#77726c'), 0, 0.8, 0), box(8.6, 0.3, 2, steel, 0, 0, 0), box(10.42, 0.1, 2.32, brass, 0, 0.55, 0));
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 9, 40), steel); screw.position.y = 5.9; screw.castShadow = true; head.add(screw);
  press.add(head); scene.add(press);
  const plate = await makePlate(VAULT), plateGroup = new THREE.Group(); plateGroup.add(plate.mesh); scene.add(plateGroup);
  plate.materials.forEach((m) => { m.emissive = new THREE.Color(BRASS); m.emissiveIntensity = 0; });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 20, 90), brass); ring.castShadow = true; plateGroup.add(ring);

  let hurry = false, closed = false, frame = 0, clock = 0, pointer = 0, shake = 0, close = 0, facing = false;
  const jobs = new Set<(dt: number) => void>();
  /** Runs `on(0…1)` over `seconds`. Ends at once if motion is reduced, skipped, or the scene is closed. */
  const animate = (seconds: number, on: (t: number) => void) => new Promise<void>((done) => {
    let t = 0;
    const job = (dt: number) => { t = still || hurry || closed ? 1 : Math.min(1, t + dt / seconds); on(t); if (t === 1) { jobs.delete(job); done(); } };
    if (still || hurry || closed) job(0); else jobs.add(job);
    if (still && !closed) render(0);
  });
  const onMove = (e: PointerEvent) => { pointer = (e.clientX / innerWidth) * 2 - 1; };
  if (!still) addEventListener('pointermove', onMove);

  const view = 2 * Math.tan((camera.fov * Math.PI) / 360);
  let far = 16, wide = 16;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    far = Math.max(16, 6.9 / view / camera.aspect); wide = Math.max(17, 11 / view / camera.aspect);
    // One mould in the middle of each third, above its own readout.
    stations.forEach((s, i) => { s.x = ((i - 1) * far * view * camera.aspect) / 3; s.mould.position.x = s.x; });
    render(0);
  };
  function render(dt: number) {
    if (closed) return;
    clock += dt; frame++;
    for (const j of [...jobs]) j(dt);
    stations.forEach((s) => {
      if (s.out <= 1) { s.key.position.set(s.x, 2.1, -0.1 + s.out * 1.1); s.mesh.rotation.y = s.out * (still ? 0.25 : Math.sin(clock * 0.6 + s.sway) * 0.4 + pointer * 0.25); }
    });
    if (facing) plateGroup.rotation.set(-0.14, still ? -0.1 : Math.sin(clock * 0.4) * 0.09 - 0.05 + pointer * 0.12, 0);
    shake = Math.max(0, shake - dt * 2.4);
    const s = shake * shake * 0.14;
    camera.position.set(Math.sin(clock * 91) * s, 1.1 + Math.sin(clock * 77) * s, lerp(far, wide, close)); camera.lookAt(0, -0.15, 0);
    sparks.step(dt); renderer.render(scene, camera);
  }
  const reset = () => {
    hurry = false; close = 0; facing = false; press.visible = plateGroup.visible = ring.visible = false; press.position.y = 0; glow.intensity = 0; plate.engrave('');
    stations.forEach((s) => {
      s.mould.visible = s.key.visible = true; s.mould.position.y = 0; s.out = 0; s.key.rotation.set(0, 0, 0); s.key.scale.setScalar(s.scale);
      s.mesh.castShadow = false; s.pour.uLine.value = 9; s.pour.uHeat.value = s.pour.uGlow.value = 0;
    });
    render(0);
  };
  reset();
  const watch = new ResizeObserver(resize); watch.observe(canvas); resize();
  const stop = still ? () => {} : loop(renderer, (_, dt) => render(dt), slow);

  return {
    reset, bench,
    render: () => render(0),
    /** Ends the show: everything still to come happens at once. */
    skip() { hurry = true; },
    /** Pours one key, from the eyelet down, then lifts it out of its mould. */
    async pour(i: number, onPour: (t: number) => void) {
      const s = stations[i], p = new THREE.Vector3();
      s.pour.uHeat.value = 1;
      await animate(2.1, (t) => {
        const y = lerp(s.top, s.bottom - 0.05, t);
        s.pour.uLine.value = y; onPour(t);
        p.set(s.x + (Math.random() - 0.5) * 0.3, 2.1 + y * s.scale, 0.1);
        glow.position.set(s.x, p.y, 1.6); glow.intensity = t < 1 ? 26 + Math.random() * 10 : 0;
        if (t < 1) patterns[i](sparks, p, frame);
      });
      s.mesh.castShadow = true;
      void animate(1, (t) => { s.pour.uHeat.value = 1 - t; s.out = ease(t); });
    },
    /** The keys drop into the press. One blow, and the root is cut into the plate one character at a time. */
    async press(root: string, on: { step(s: PressStep): void; blow(): void; cut(n: number): void }) {
      await animate(0.9, () => {});
      press.visible = true; head.position.y = HEAD_UP;
      await animate(1.2, (t) => {
        const e = ease(t); close = e; press.position.y = (1 - e) * 11;
        stations.forEach((s) => { s.mould.position.y = e * 10; });
      });
      stations.forEach((s) => { s.mould.visible = false; });
      on.step('leaves');
      const from = stations.map((s) => s.key.position.clone());
      stations.forEach((s) => { s.out = 2; });
      await animate(1, (t) => stations.forEach((s, i) => {
        const side = i - 1, slide = ease(Math.min(1, t * 1.6)), fall = Math.max(0, (t - 0.35) / 0.65) ** 2;
        s.key.position.set(lerp(from[i].x, side * 1.15 - 2.2, slide), lerp(from[i].y, BED + 0.25, fall), lerp(from[i].z, side * 0.3, slide));
        s.key.rotation.z = fall * (Math.PI / 2 + side * 0.12);
      }));
      await animate(0.45, () => {});
      await animate(0.32, (t) => { head.position.y = lerp(HEAD_UP, BED + 0.35, t ** 3); });
      stations.forEach((s) => { s.key.visible = false; });
      if (!still && !hurry && !closed) {
        on.blow(); shake = 1;
        for (let i = 0; i < 420; i++) { const side = Math.random() < 0.5 ? -1 : 1; sparks.add(new THREE.Vector3(side * Math.random() * 4.3, BED + 0.2, 1), side * Math.random() * 8, Math.random() * 5, 0.4 + Math.random() * 0.8); }
      }
      on.step('nodes');
      glow.position.set(0, BED + 0.4, 2.6);
      plateGroup.visible = true; plateGroup.position.set(0, BED + 0.1, 0); plateGroup.rotation.set(-Math.PI / 2, 0, 0);
      await animate(0.5, (t) => { glow.intensity = 90 * (1 - t); });
      await animate(1.9, (t) => {
        const up = ease(Math.max(0, (t - 0.4) / 0.6)); // The head clears the way first.
        head.position.y = lerp(BED + 0.35, HEAD_UP, ease(Math.min(1, t / 0.6)));
        plateGroup.position.set(0, lerp(BED + 0.1, 0.35, up), lerp(0, 2, up)); plateGroup.rotation.set(lerp(-Math.PI / 2, -0.14, up), lerp(0, -0.05, up), 0);
        plate.materials.forEach((m) => { m.emissiveIntensity = 2.4 * (1 - t) ** 2; });
      });
      facing = true; clock = 0;
      on.step('root');
      let cut = 0;
      await animate(3.6, (t) => {
        const n = Math.round(t * root.length); if (n === cut) return;
        cut = n; plate.engrave(root, n); on.cut(n);
        if (t < 1) { const p = plate.spot(n - 1).applyEuler(plateGroup.rotation).add(plateGroup.position); for (let i = 0; i < 9; i++) sparks.add(p, (Math.random() - 0.3) * 3, Math.random() * 3.2, 0.35); }
      });
      render(0);
    },
    /** On-chain: the plate goes on a brass ring. */
    async seal() {
      hurry = false; ring.visible = true; ring.rotation.set(0, 1.15, 0);
      const { x, y } = plate.hole;
      await animate(0.9, (t) => {
        const fall = t < 0.6 ? (t / 0.6) ** 2 : 1 - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.07;
        ring.position.set(x, y + 0.6 + (1 - fall) * 5, 0.08);
        plateGroup.position.y = 0.35 - (t > 0.55 ? Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.12 : 0);
      });
      render(0);
    },
    dispose() {
      if (closed) return; closed = true;
      for (const j of [...jobs]) j(0);
      stop(); watch.disconnect(); removeEventListener('pointermove', onMove); renderer.dispose();
    },
  };
}
