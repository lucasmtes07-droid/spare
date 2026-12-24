import * as THREE from 'three';
import { VAULT, chainKey, latticeKey, makePlate, metal, stage, treeKey } from './keys';

const BRASS = new THREE.Color('#c4913a');
const HOT = new THREE.Color('#ffb648');
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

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

type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; splits: number };
class Sparks {
  private live: Spark[] = [];
  private pos = new Float32Array(1400 * 6);
  private col = new Float32Array(1400 * 6);
  private tipPos = new Float32Array(1400 * 3);
  private tipCol = new Float32Array(1400 * 3);
  private tips: THREE.Points;
  readonly mesh: THREE.LineSegments;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.mesh.frustumCulled = false;
    this.tips = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.055, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.tips.geometry.setAttribute('position', new THREE.BufferAttribute(this.tipPos, 3)); this.tips.geometry.setAttribute('color', new THREE.BufferAttribute(this.tipCol, 3));
    this.tips.frustumCulled = false; this.mesh.add(this.tips);
  }
  add(p: THREE.Vector3, vx: number, vy: number, life: number, splits = 0) {
    if (this.live.length < 1300) this.live.push({ x: p.x, y: p.y, z: p.z + 0.2, vx, vy, vz: Math.random() * 1.2, life, max: life, splits });
  }
  step(dt: number) {
    const born: Spark[] = [];
    this.live = this.live.filter((s) => {
      s.life -= dt; s.vy -= (s.splits ? 1 : 5) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.life > 0) return true;
      if (s.splits) for (const a of [-0.45, 0.45]) {
        const c = Math.cos(a), n = Math.sin(a);
        born.push({ ...s, vx: s.vx * c - s.vy * n, vy: s.vx * n + s.vy * c, life: s.max, splits: s.splits - 1 });
      }
      return false;
    });
    this.live.push(...born.slice(0, 1300 - this.live.length));
    this.live.forEach((s, i) => {
      const k = s.life / s.max, t = 0.035;
      this.pos.set([s.x, s.y, s.z, s.x - s.vx * t, s.y - s.vy * t, s.z], i * 6);
      const c = [HOT.r * k * 1.6, HOT.g * k * 1.4, HOT.b * k * 1.2];
      this.tipPos.set([s.x, s.y, s.z], i * 3); this.tipCol.set(c, i * 3);
      this.col.set([...c, c[0] * 0.15, c[1] * 0.1, 0], i * 6);
    });
    this.mesh.geometry.setDrawRange(0, this.live.length * 2);
    this.tips.geometry.setDrawRange(0, this.live.length);
    this.tips.geometry.attributes.position.needsUpdate = this.tips.geometry.attributes.color.needsUpdate = true;
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

/** Each scheme throws its own sparks: a grid for ML-DSA, a splitting tree for Falcon, linked rings for SLH-DSA. */
const patterns: ((sparks: Sparks, p: THREE.Vector3, frame: number) => void)[] = [
  (s, p) => { for (let i = 0; i < 9; i++) { const a = Math.PI / 4 + (Math.floor(Math.random() * 4) * Math.PI) / 2, v = 1 + Math.floor(Math.random() * 4) * 0.8; s.add(p, Math.cos(a) * v, Math.sin(a) * v, 0.5); } },
  (s, p, f) => { if (f % 3 === 0) for (const d of [-1, 1]) s.add(p, d * (1.4 + Math.random()), 0.9 + Math.random() * 1.2, 0.24, 3); },
  (s, p, f) => { if (f % 14 === 0) for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; s.add(p, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.55); } },
];

export type Forge = Awaited<ReturnType<typeof openForge>>;

export async function openForge(canvas: HTMLCanvasElement) {
  const { renderer, scene, camera } = stage(canvas, { ...VAULT, shadow: 0 });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = new THREE.Group(); scene.add(root);
  const sparks = new Sparks(); root.add(sparks.mesh);
  const keys = [latticeKey(), treeKey(), chainKey()].map((g, i) => {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!, material = metal(VAULT.key, VAULT), pour = pourable(material);
    const group = new THREE.Group(), home = new THREE.Vector3((i - 1) * 2.05, 2.1, 0);
    const mould = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#bcc3c6', transparent: true, opacity: 0.07, depthWrite: false }));
    group.add(mould, new THREE.Mesh(g, material)); group.position.copy(home); root.add(group);
    return { group, home, mould, material, pour, top: max.y, bottom: min.y, spin: 0 };
  });
  const plate = await makePlate(VAULT);
  const plateGroup = new THREE.Group(); plateGroup.add(plate.mesh); plateGroup.visible = false; root.add(plateGroup);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 20, 90), metal('#c4913a', VAULT)); ring.visible = false; plateGroup.add(ring);
  plate.materials.forEach((m) => { m.emissive = BRASS.clone(); m.emissiveIntensity = 0; });

  let alive = true, skip = false, frame = 0, last = 0, pointer = 0;
  const jobs = new Set<(dt: number) => void>();
  /** Runs `on(0…1)` over `seconds`. Resolves at once, at 1, if motion is reduced or skipped. */
  const animate = (seconds: number, on: (t: number, dt: number) => void) => new Promise<void>((done) => {
    let t = 0;
    const job = (dt: number) => {
      t = still || skip ? 1 : Math.min(1, t + dt / seconds);
      on(t, dt);
      if (t === 1) { jobs.delete(job); done(); }
    };
    jobs.add(job);
  });
  const onMove = (e: PointerEvent) => { pointer = (e.clientX / innerWidth) * 2 - 1; };
  if (!still) addEventListener('pointermove', onMove);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.position.z = Math.max(17, 22 / camera.aspect); camera.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(resize); watch.observe(canvas); resize();
  renderer.setAnimationLoop((ms) => {
    const t = ms / 1000, dt = Math.min(t - last, 0.04); last = t; frame++;
    for (const j of [...jobs]) j(dt);
    keys.forEach((k, i) => { k.group.rotation.y = k.spin + (still ? 0.2 : Math.sin(t * 0.5 + i * 1.7) * 0.32 + pointer * 0.25); });
    plateGroup.rotation.set(-0.16, still ? -0.12 : Math.sin(t * 0.4) * 0.1 - 0.06 + pointer * 0.12, 0);
    sparks.step(dt);
    renderer.render(scene, camera);
  });

  return {
    skip() { skip = true; },
    reset() {
      skip = false; plateGroup.visible = ring.visible = false; plate.engrave('');
      keys.forEach((k) => { k.group.visible = k.mould.visible = true; k.group.position.copy(k.home); k.group.scale.setScalar(1); k.spin = 0; k.pour.uLine.value = 9; k.pour.uGlow.value = 0; });
    },
    /** Pours one key from the eyelet down. */
    async pour(i: number) {
      const k = keys[i], p = new THREE.Vector3();
      k.pour.uHeat.value = 1;
      await animate(1.9, (t) => {
        const y = THREE.MathUtils.lerp(k.top, k.bottom - 0.05, t);
        k.pour.uLine.value = y;
        if (t < 1) patterns[i](sparks, p.set(k.home.x + (Math.random() - 0.5) * 0.3, k.home.y + y, 0), frame);
      });
      k.mould.visible = false;
      void animate(1.1, (t) => { k.pour.uHeat.value = 1 - t; });
    },
    /** The keys melt together into the plate, then the root is cut, one character at a time. */
    async merge(rootHex: string, onChar: (n: number) => void) {
      await animate(1.1, (t) => {
        const e = ease(t);
        keys.forEach((k) => {
          k.group.position.lerpVectors(k.home, new THREE.Vector3(0, 1.3, 0), e); k.group.scale.setScalar(1 - e * 0.35);
          k.spin = e * Math.PI * 1.5; k.pour.uGlow.value = e * 2.2;
        });
      });
      keys.forEach((k) => { k.group.visible = false; });
      plateGroup.visible = true;
      const c = new THREE.Vector3();
      if (!skip && !still) for (let i = 0; i < 260; i++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 6; sparks.add(c, Math.cos(a) * v, Math.sin(a) * v, 0.4 + Math.random() * 0.6); }
      await animate(0.9, (t) => {
        plateGroup.scale.setScalar(0.55 + 0.45 * (1 - (1 - t) ** 3));
        plate.materials.forEach((m) => { m.emissiveIntensity = 2.6 * (1 - t) ** 2; });
      });
      let cut = 0;
      await animate(3.4, (t) => {
        const n = Math.round(t * rootHex.length);
        if (n === cut) return;
        cut = n; plate.engrave(rootHex, n); onChar(n);
        if (t < 1) { const p = plate.spot(n - 1).applyEuler(plateGroup.rotation); for (let i = 0; i < 9; i++) sparks.add(p, (Math.random() - 0.3) * 3, Math.random() * 3.2, 0.35); }
      });
    },
    /** On-chain: the plate goes on the ring. */
    async seal() {
      skip = false; ring.visible = true; ring.rotation.set(0, 1.15, 0);
      const { x, y } = plate.hole;
      await animate(0.9, (t) => {
        const fall = t < 0.6 ? (t / 0.6) ** 2 : 1 - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.07;
        ring.position.set(x, y + 0.6 + (1 - fall) * 5, 0.08);
        plateGroup.position.y = t > 0.55 ? -Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.12 : 0;
      });
      if (!still) for (let i = 0; i < 60; i++) sparks.add(new THREE.Vector3(x, y + 0.2, 0), (Math.random() - 0.5) * 6, Math.random() * 4, 0.6);
    },
    dispose() {
      if (!alive) return; alive = false;
      renderer.setAnimationLoop(null); watch.disconnect(); removeEventListener('pointermove', onMove); renderer.dispose();
    },
  };
}
