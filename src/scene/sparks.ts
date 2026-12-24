import * as THREE from 'three';

const HOT = new THREE.Color('#ffb648');
type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; splits: number };
export class Sparks {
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
export const patterns: ((sparks: Sparks, p: THREE.Vector3, frame: number) => void)[] = [
  (s, p) => { for (let i = 0; i < 9; i++) { const a = Math.PI / 4 + (Math.floor(Math.random() * 4) * Math.PI) / 2, v = 1 + Math.floor(Math.random() * 4) * 0.8; s.add(p, Math.cos(a) * v, Math.sin(a) * v, 0.5); } },
  (s, p, f) => { if (f % 3 === 0) for (const d of [-1, 1]) s.add(p, d * (1.4 + Math.random()), 0.9 + Math.random() * 1.2, 0.24, 3); },
  (s, p, f) => { if (f % 14 === 0) for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; s.add(p, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.55); } },
];
