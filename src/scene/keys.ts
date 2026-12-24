import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loop, reduced } from './loop';

/** Three keys, one per scheme. Origin is the eyelet; each key hangs down along -y. */
const DEPTH = 0.13;
const bevel = { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 40 };

const extrude = (shape: THREE.Shape | THREE.Shape[]) => {
  const g = new THREE.ExtrudeGeometry(shape, bevel);
  g.translate(0, 0, -DEPTH / 2);
  return g;
};
/** Bends the normals of flat faces, as if hand-filed: reflections then slide across instead of flipping on and off. */
function dome(g: THREE.BufferGeometry, centre: number, amount = 0.32) {
  const n = g.attributes.normal, p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    if (Math.abs(n.getZ(i)) < 0.98) continue;
    const side = Math.sign(n.getZ(i)), y = p.getY(i) - centre;
    v.set(p.getX(i) * amount, THREE.MathUtils.clamp(y, -1, 1) * amount, side).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;

function annulus(outer: number, inner: number, y: number) {
  const s = new THREE.Shape().absarc(0, y, outer, 0, Math.PI * 2, false);
  s.holes.push(new THREE.Path().absarc(0, y, inner, 0, Math.PI * 2, true) as THREE.Path);
  return extrude(s as THREE.Shape);
}
function bar(x1: number, y1: number, x2: number, y2: number, w: number) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = (-Math.sin(a) * w) / 2, ny = (Math.cos(a) * w) / 2;
  return extrude(new THREE.Shape([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]].map(([x, y]) => new THREE.Vector2(x, y))));
}
/** Turned shank with two collars. */
function shank(top: number, bottom: number, r = 0.095) {
  const p = [[0, top], [r * 1.9, top], [r * 1.9, top - 0.09], [r * 1.25, top - 0.13], [r * 1.25, top - 0.2], [r * 1.7, top - 0.23], [r * 1.7, top - 0.29], [r, top - 0.34],
    [r, bottom + 0.05], [r * 0.7, bottom], [0, bottom]].reverse();
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 40);
}
/** The bit: a plate at the foot of the shank, with a tooth profile given as cut depths from top to bottom. */
function bit(bottom: number, cuts: number[], width = 0.46, step = 0.115) {
  const h = cuts.length * step, s = new THREE.Shape().moveTo(0.04, bottom + 0.1);
  s.lineTo(0.04, bottom + 0.1 + h);
  cuts.forEach((c, i) => {
    const y = bottom + 0.1 + h - i * step;
    s.lineTo(width - c, y).lineTo(width - c, y - step);
  });
  s.lineTo(0.04, bottom + 0.1);
  return dome(extrude(s), bottom + 0.4, 0.5);
}

/** ML-DSA: the bow is a skewed lattice. */
export function latticeKey() {
  const side = 1.16, n = 4, gap = 0.085, cell = (side - gap * (n + 1)) / n, h = side / 2, r = 0.12;
  const s = new THREE.Shape().moveTo(-h + r, -h).lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r).lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
    .lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r).lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -h + gap + i * (cell + gap), y = -h + gap + j * (cell + gap);
    s.holes.push(new THREE.Path([[x, y], [x, y + cell], [x + cell, y + cell], [x + cell, y]].map(([a, b]) => new THREE.Vector2(a, b))));
  }
  const bow = extrude(s);
  bow.rotateZ(Math.PI / 4).scale(0.86, 1, 1).translate(0, -1.0, 0);
  bow.computeVertexNormals();
  return merge([annulus(0.2, 0.11, -0.08), dome(bow, -1), shank(-1.78, -3.7), bit(-3.7, [0, 0.16, 0.05, 0.22, 0, 0.1])]);
}

/** Falcon: the bow holds a binary tree, eight leaves on the rim. */
export function treeKey() {
  const cy = -1.0, R = 0.8, parts: THREE.BufferGeometry[] = [annulus(0.2, 0.11, -0.08), annulus(R, R - 0.1, cy)];
  // A small tree in a ring: one trunk, three forks, eight leaves.
  const levels = [-0.4, -0.12, 0.13], widths = [0.1, 0.075, 0.055, 0.042], leafX = (i: number) => -0.525 + 0.15 * i;
  const grow = (lo: number, hi: number, depth: number, fromX: number, fromY: number) => {
    const x = (leafX(lo) + leafX(hi - 1)) / 2;
    const y = cy + (depth === 3 ? 0.5 - x * x * 0.75 : levels[depth] - x * x * 0.3);
    const joint = depth === 3 ? 0.068 : widths[depth] * 0.62;
    parts.push(bar(fromX, fromY, x, y, widths[depth]));
    parts.push(new THREE.SphereGeometry(joint, 24, 16).scale(1, 1, depth === 3 ? 1.25 : 1.5).translate(x, y, 0));
    if (depth === 3) return;
    const mid = (lo + hi) / 2;
    grow(lo, mid, depth + 1, x, y); grow(mid, hi, depth + 1, x, y);
  };
  grow(0, 8, 0, 0, cy - R + 0.05);
  parts.forEach((g) => dome(g, cy));
  return merge([...parts, shank(-1.76, -3.95), bit(-3.95, [0.12, 0, 0.2, 0.2, 0.06, 0, 0.14], 0.42)]);
}

class Stadium extends THREE.Curve<THREE.Vector3> {
  constructor(private r: number, private straight: number) { super(); }
  getPoint(t: number, out = new THREE.Vector3()) {
    const { r, straight: s } = this, arc = Math.PI * r, d = t * (2 * arc + 2 * s);
    if (d < s) return out.set(r, d - s / 2, 0);
    if (d < s + arc) { const a = (d - s) / r; return out.set(Math.cos(a) * r, s / 2 + Math.sin(a) * r, 0); }
    if (d < 2 * s + arc) return out.set(-r, s / 2 - (d - s - arc), 0);
    const a = Math.PI + (d - 2 * s - arc) / r;
    return out.set(Math.cos(a) * r, -s / 2 + Math.sin(a) * r, 0);
  }
}
const link = (r: number, straight: number, wire: number, y: number, turned: boolean) => {
  const g = new THREE.TubeGeometry(new Stadium(r, straight), 90, wire, 14, true);
  if (turned) g.rotateY(Math.PI / 2);
  return g.translate(0, y, 0);
};

/** SLH-DSA: a chain of hashes, each link held by the one before. */
export function chainKey() {
  const parts: THREE.BufferGeometry[] = [annulus(0.2, 0.11, -0.08), link(0.46, 0.34, 0.085, -0.9, false)];
  let y = -1.72;
  for (let i = 0; i < 5; i++, y -= 0.385) parts.push(link(0.135, 0.2, 0.055, y, i % 2 === 0));
  return merge([...parts, shank(y + 0.2, -4.35), bit(-4.35, [0, 0, 0.18, 0.06, 0.18, 0], 0.44)]);
}

export type Look = { key: string; ring: string; roughness: number; light: number; ambient: number; shadow: number };

function environment(renderer: THREE.WebGLRenderer, look: Look) {
  const s = new THREE.Scene();
  s.background = new THREE.Color().setScalar(look.ambient);
  const box = (w: number, h: number, x: number, y: number, z: number, power: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(power * look.light), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(2.2, 9, -6, 2, 3, 9); box(1, 9, 6, 1, 4, 7); box(8, 2, 0, 7, 2, 6); box(5, 1.2, 1, -5, 5, 2.2); box(0.7, 7, 1.6, 2, 8, 3);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const t = pmrem.fromScene(s, 0.015).texture;
  pmrem.dispose();
  return t;
}
let worn: THREE.Texture | undefined;
/** Fine wear, so the metal is not a perfect mirror. Seeded: identical on every load. */
function wear() {
  if (worn) return worn;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!; g.fillStyle = '#909090'; g.fillRect(0, 0, 512, 512);
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1600; i++) {
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '30,30,30'},${rnd() * 0.16})`; g.lineWidth = rnd() * 1.4;
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, l = rnd() * 70;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.6, 0.6); return (worn = t);
}

export type Placement = { x: number; y: number; scale: number };

export function stage(canvas: HTMLCanvasElement, look: Look) {
  const phone = innerWidth < 760;
  // A software renderer is too slow for this: refuse it, and the still image takes over.
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.75 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  scene.environment = environment(renderer, look);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  camera.position.z = 22;
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(-5, 6, 9); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.radius = phone ? 5 : 10; sun.shadow.blurSamples = phone ? 12 : 25; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: look.shadow }));
  wall.position.z = -0.95; wall.receiveShadow = true;
  scene.add(sun, wall);
  return { renderer, scene, camera, sun };
}
export const metal = (color: string, look: Look, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: look.roughness, roughnessMap: wear(), ...extra });

/** Position in fractions of the canvas, and scale: --kx, --ky and --ks in the theme, shared with the still image. */
const placed = (canvas: HTMLCanvasElement): Placement => {
  const css = getComputedStyle(canvas), read = (n: string) => Number(css.getPropertyValue(n));
  return { x: read('--kx'), y: read('--ky'), scale: read('--ks') };
};

/** Hangs the three keys. */
export function hangKeyring(canvas: HTMLCanvasElement, look: Look, slow?: () => void) {
  const { renderer, scene, camera } = stage(canvas, look);
  const root = new THREE.Group(), RING = 1.15;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.05, 20, 140), metal(look.ring, look));
  ring.castShadow = true; root.add(ring);
  const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 28), metal(look.ring, look));
  nail.rotation.x = Math.PI / 2; nail.position.set(0, RING - 0.14, -0.35);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 16).scale(1, 1, 0.45), metal(look.ring, look));
  cap.position.set(0, RING - 0.14, 0.42); cap.castShadow = true; root.add(nail, cap);

  const keys = [[latticeKey(), -143, -0.17, 0.05], [treeKey(), -90, 0, 0.28], [chainKey(), -37, 0.17, -0.05]].map(([g, deg, lean, z], i) => {
    const pivot = new THREE.Group(), a = ((deg as number) * Math.PI) / 180;
    pivot.position.set(Math.cos(a) * RING, Math.sin(a) * RING + 0.06, z as number);
    const mesh = new THREE.Mesh(g as THREE.BufferGeometry, metal(look.key, look));
    mesh.castShadow = true;
    pivot.add(mesh); root.add(pivot);
    return { pivot, lean: lean as number, phase: i * 2.1, swing: 0, speed: 0 };
  });
  scene.add(root);

  const pointer = { x: 0, y: 0, vx: 0 };
  const onMove = (e: PointerEvent) => {
    const x = (e.clientX / innerWidth) * 2 - 1;
    pointer.vx += x - pointer.x; pointer.x = x; pointer.y = (e.clientY / innerHeight) * 2 - 1;
  };
  const still = reduced();
  if (!still) addEventListener('pointermove', onMove);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const viewH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360), p = placed(canvas);
    root.position.set((p.x - 0.5) * viewH * camera.aspect, (0.5 - p.y) * viewH, 0);
    root.scale.setScalar(p.scale);
    draw(1.4, 0);
  };
  const draw = (t: number, dt: number) => {
    for (const k of keys) {
      k.speed += (-k.swing * 14 - k.speed * 1.5) * dt + pointer.vx * 0.55;
      k.swing += k.speed * dt;
      k.pivot.rotation.z = k.lean + k.swing * 0.35 + Math.sin(t * 0.7 + k.phase) * 0.018;
      k.pivot.rotation.y = Math.sin(t * 0.42 + k.phase) * 0.5 + pointer.x * 0.35;
      k.pivot.rotation.x = pointer.y * 0.07;
    }
    pointer.vx = 0;
    const follow = Math.min(1, dt * 3);
    root.rotation.y += (pointer.x * 0.1 - root.rotation.y) * follow; root.rotation.x += (pointer.y * 0.05 - root.rotation.x) * follow;
    renderer.render(scene, camera);
  };
  const watch = new ResizeObserver(resize); watch.observe(canvas); resize();
  const stop = still ? () => {} : loop(renderer, draw, slow);
  return { render: () => draw(1.4, 0), dispose: () => { stop(); watch.disconnect(); removeEventListener('pointermove', onMove); renderer.dispose(); } };
}

export const PLATE_FONT = '"Commit Mono"';
const PLATE = { w: 7.6, h: 3.3 };

/** The plate the keys become: the 32-byte root, engraved in four rows of sixteen. */
export async function makePlate(look: Look) {
  await document.fonts.load(`100px ${PLATE_FONT}`);
  const { w: W, h: H } = PLATE, r = 0.22, h = H / 2, w = W / 2;
  const s = new THREE.Shape().moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h)
    .lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  s.holes.push(new THREE.Path().absarc(-w + 0.42, h - 0.42, 0.17, 0, Math.PI * 2, true) as THREE.Path);
  const canvas = document.createElement('canvas'); canvas.width = 1520; canvas.height = 660;
  const g = canvas.getContext('2d')!, map = new THREE.CanvasTexture(canvas), bumpMap = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bumpMap.anisotropy = 8;
  const at = (i: number) => ({ x: 220 + (i % 16) * 74, y: 123 + Math.floor(i / 16) * 138 });
  /** Engraves the first `count` characters. */
  const engrave = (root: string, count = root.length) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#2b2b2b'; g.font = `115px ${PLATE_FONT}`; g.textBaseline = 'middle';
    for (let i = 0; i < count; i++) { const p = at(i); g.fillText(root[i], p.x, p.y); }
    map.needsUpdate = bumpMap.needsUpdate = true;
  };
  engrave('');
  const body = new THREE.ExtrudeGeometry(s, { ...bevel, depth: 0.16 });
  const uv = body.attributes.uv, pos = body.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + w) / W, (pos.getY(i) + h) / H);
  dome(body, 0, 0.07);
  const face = metal(look.key, look, { map, bumpMap, bumpScale: 7, roughnessMap: null, roughness: look.roughness * 0.75 });
  const mesh = new THREE.Mesh(body, [face, metal(look.key, look)]);
  mesh.castShadow = true;
  /** Where character `i` sits, in the plate's own space. */
  const spot = (i: number) => { const p = at(i); return new THREE.Vector3((p.x + 32) / canvas.width * W - w, h - (p.y / canvas.height) * H, 0.24); };
  return { mesh, engrave, spot, hole: new THREE.Vector3(-w + 0.42, h - 0.42, 0.08), materials: mesh.material as THREE.MeshStandardMaterial[] };
}

/** A still plate. Returns a function that engraves another root. */
export async function showPlate(canvas: HTMLCanvasElement, look: Look, root: string, tilt: [number, number], distance = 21) {
  const { renderer, scene, camera } = stage(canvas, { ...look, shadow: 0 });
  const plate = await makePlate(look);
  plate.engrave(root); plate.mesh.rotation.set(tilt[0], tilt[1], 0); scene.add(plate.mesh);
  const render = () => {
    renderer.setSize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height, false);
    camera.aspect = canvas.width / canvas.height;
    camera.position.z = Math.max(9.6, distance / camera.aspect); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  };
  const watch = new ResizeObserver(render); watch.observe(canvas); render();
  return { engrave: (r: string) => { plate.engrave(r); render(); }, dispose: () => { watch.disconnect(); renderer.dispose(); } };
}

/** The vault: steel keys, one brass ring, on carbon. */
export const VAULT: Look = { key: '#aab2b6', ring: '#c4913a', roughness: 0.3, light: 1, ambient: 0.16, shadow: 0.45 };
