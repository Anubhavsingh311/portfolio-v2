import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const vector = (...xyz) => new THREE.Vector3(...xyz);
export const clamp = (t) => Math.max(0, Math.min(1, t));
export const ease = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const seeded = (n) => () => (n = (n * 48271) % 2147483647) / 2147483647;
const rnd = seeded(77);
const cube = new THREE.BoxGeometry(),
  globe = new THREE.SphereGeometry(1, 24, 16);
const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 32);
const up = vector(0, 1, 0);

// Brushing and grain share the same tile so surface relief follows the colour.
// Per-texel white noise makes specular highlights sparkle as the camera moves, so
// the same random draws are low-pass filtered and restored to their original contrast.
function smoothNoise(size) {
  let a = Float32Array.from({ length: size * size }, () => rnd()),
    b = new Float32Array(a.length);
  const wrap = (n) => (n + size) % size;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        b[y * size + x] =
          (a[y * size + wrap(x - 1)] + a[y * size + x] + a[y * size + wrap(x + 1)]) / 3;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        a[y * size + x] =
          (b[wrap(y - 1) * size + x] + b[y * size + x] + b[wrap(y + 1) * size + x]) / 3;
  }
  let mean = 0,
    variance = 0;
  for (const v of a) mean += v / a.length;
  for (const v of a) variance += (v - mean) ** 2 / a.length;
  const scale = 0.2887 / Math.sqrt(variance);
  return a.map((v) => Math.max(0, Math.min(1, 0.5 + (v - mean) * scale)));
}
function texture(wood = false) {
  const data = new Uint8Array(256 * 256 * 4),
    noise = smoothNoise(256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const k = (y * 256 + x) * 4;
      const grain = Math.sin(y * 0.7854 + Math.sin(x * 0.049) * 1.5 + Math.cos(y * 0.098) * 2);
      const n = noise[y * 256 + x];
      data[k] = data[k + 1] = data[k + 2] = wood ? 172 + grain * 45 + 32 * n : 145 + n * 110;
      data[k + 3] = 255;
    }
  const map = new THREE.DataTexture(data, 256, 256);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
const grain = texture(),
  wood = texture(true);
function normals(source) {
  const { data, width, height } = source.image;
  const pixels = new Uint8Array(data.length);
  const sample = (x, y) => data[(((y + height) % height) * width + ((x + width) % width)) * 4];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = vector(
        sample(x - 1, y) - sample(x + 1, y),
        sample(x, y - 1) - sample(x, y + 1),
        155,
      ).normalize();
      pixels.set(
        [127.5 + v.x * 127.5, 127.5 + v.y * 127.5, v.z * 127.5 + 127.5, 255],
        (y * width + x) * 4,
      );
    }
  const map = source.clone();
  map.source = new THREE.TextureSource({ data: pixels, width, height });
  map.needsUpdate = true;
  return map;
}
const brushed = normals(grain);
const standard = (color, metalness = 0.15, roughness = 0.4, extra = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    roughnessMap: grain,
    ...extra,
  });
export const materials = {
  gold: standard(0xedb762, 0.89, 0.35, {
    normalMap: brushed,
    normalScale: new THREE.Vector2(0.12, 0.12),
  }),
  bronze: standard(0xab6429, 0.79, 0.42),
  white: standard(0xfbf4e4, 0.16, 0.28, {
    normalMap: brushed,
    normalScale: new THREE.Vector2(0.07, 0.07),
  }),
  iron: standard(0x18213d, 0.65, 0.44),
  blue: standard(0x123380, 0.43, 0.28),
  night: standard(0x081637, 0.35, 0.31),
  wood: standard(0x9d5838, 0.06, 0.54, {
    map: wood,
    normalMap: normals(wood),
    normalScale: new THREE.Vector2(0.27, 0.27),
  }),
  paper: standard(0xffedd0, 0, 0.95),
  green: standard(0x229577, 0.13, 0.5),
  red: standard(0x790a08, 0.12, 0.29, { emissive: 0xff0000, emissiveIntensity: 1.35 }),
  mint: standard(0x062a1e, 0.2, 0.23, { emissive: 0x2fe0a8, emissiveIntensity: 1.8 }),
  light: standard(0xffbe64, 0.1, 0.24, { emissive: 0xffa52c, emissiveIntensity: 2.3 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xbadbff,
    transparent: true,
    opacity: 0.15,
    roughness: 0.07,
    metalness: 0.22,
    envMapIntensity: 1.8,
    depthWrite: false,
    clearcoat: 1,
  }),
  amber: new THREE.MeshPhysicalMaterial({ color: 0xff8c00, roughness: 0.14, clearcoat: 1 }),
};
materials.amber.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    vec3 eye=normalize(vViewPosition);
    float back=pow(saturate(dot(eye,-normalize(vec3(-.5,.4,-1.)+normal*.45))),2.);
    float rim=1.-saturate(dot(normal,eye));
    totalEmissiveRadiance+=diffuseColor.rgb*(back+rim*.45+.12)+vec3(.45,.7,1.)*pow(rim,3.)*2.;`,
  );
};
function attach(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
export const group = (parent, ...xyz) => attach(parent, new THREE.Group(), ...xyz);
export function mesh(parent, geo, mat, ...xyz) {
  const obj = attach(parent, new THREE.Mesh(geo, mat), ...xyz);
  obj.castShadow = !mat.transparent;
  obj.receiveShadow = true;
  return obj;
}
export function box(parent, m, x, y, z, w, h, d) {
  const obj = mesh(parent, cube, m, x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export function ball(parent, m, x, y, z, r) {
  const obj = mesh(parent, globe, m, x, y, z);
  obj.scale.setScalar(r);
  return obj;
}
export function cylinder(parent, m, x, y, z, r, h, top = 1) {
  const obj = mesh(
    parent,
    top === 1 ? unitCylinder : new THREE.CylinderGeometry(top, 1, 1, 40),
    m,
    x,
    y,
    z,
  );
  obj.scale.set(r, h, r);
  return obj;
}
export function rod(parent, m, a, b, r) {
  const d = vector(...b).sub(vector(...a)),
    mid = vector(...a).lerp(vector(...b), 0.5);
  const obj = cylinder(parent, m, ...mid.toArray(), r, d.length());
  obj.quaternion.setFromUnitVectors(up, d.normalize());
  return obj;
}
export function ring(parent, m, x, y, z, r, t = 0.025, horizontal = false) {
  const obj = mesh(parent, new THREE.TorusGeometry(r, t, 8, 52), m, x, y, z);
  if (horizontal) obj.rotation.x = Math.PI / 2;
  return obj;
}
export function wire(parent, m, path, r, steps = 32) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => vector(...p)));
  return mesh(parent, new THREE.TubeGeometry(curve, steps, r, 8), m);
}
export function runInstances(obj, fn) {
  const transform = new THREE.Object3D();
  for (let i = 0; i < obj.count; i++) {
    fn(i, transform);
    transform.updateMatrix();
    obj.setMatrixAt(i, transform.matrix);
  }
  obj.instanceMatrix.needsUpdate = true;
  obj.boundingSphere = null;
}
export function instances(parent, m, n, shape, fn) {
  const obj = new THREE.InstancedMesh(
    shape === 'box' ? cube : shape === 'pin' ? unitCylinder : new THREE.SphereGeometry(1, 14, 10),
    m,
    n,
  );
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  if (fn) runInstances(obj, fn);
  return obj;
}
// Only freeze the dressing group. Mechanical parts keep their local pivots.
export function weld(parent) {
  const groups = new Map();
  parent.updateWorldMatrix(true, true);
  const inverse = parent.matrixWorld.clone().invert();
  parent.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh) return;
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    if (!groups.has(child.material)) groups.set(child.material, []);
    groups.get(child.material).push(geo);
  });
  parent.clear();
  for (const [m, geos] of groups) mesh(parent, mergeGeometries(geos), m);
}
export function plaque(parent, text, x, y, z, w, h, light = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  const ctx = canvas.getContext('2d'),
    H = canvas.height;
  ctx.fillStyle = light ? '#ffedc6' : '#091734';
  ctx.fillRect(0, 0, 512, H);
  ctx.fillStyle = light ? '#112249' : '#ffdc8d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.floor(H * 0.64)}px monospace`;
  ctx.fillText(text, 256, H * 0.52, 470);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  box(parent, materials.gold, x, y, z, w + 0.045, h + 0.045, 0.055);
  return mesh(
    parent,
    new THREE.PlaneGeometry(w, h),
    standard(0xffffff, 0.12, 0.46, { map, bumpMap: map, bumpScale: 0.002 }),
    x,
    y,
    z + 0.03,
  );
}
const gearShapes = new Map();
export function gear(parent, x, y, z, r, n = 18) {
  const g = group(parent, x, y, z);
  if (!gearShapes.has(n)) {
    const profile = new THREE.Shape();
    for (let i = 0; i < n * 4; i++) {
      const a = (i * TAU) / (n * 4),
        v = i % 4 < 2 ? 0.89 : 1;
      profile[i ? 'lineTo' : 'moveTo'](Math.cos(a) * v, Math.sin(a) * v);
    }
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6,
        hole = new THREE.Path();
      hole.absarc(0.556 * Math.cos(a), 0.556 * Math.sin(a), 0.205, 0, TAU, false);
      profile.holes.push(hole);
    }
    gearShapes.set(
      n,
      new THREE.ExtrudeGeometry(profile, {
        depth: 0.12,
        bevelSize: 0.012,
        bevelThickness: 0.01,
        bevelSegments: 1,
        curveSegments: 5,
      }),
    );
  }
  mesh(g, gearShapes.get(n), materials.gold);
  cylinder(g, materials.bronze, 0, 0, 0.08, 0.25, 0.26).rotation.x = TAU / 4;
  cylinder(g, materials.gold, 0, 0, 0.2, 0.14, 0.085).rotation.x = TAU / 4;
  box(g, materials.iron, 0, 0, 0.245, 0.185, 0.037, 0.012);
  g.scale.setScalar(r);
  return g;
}
export function gauge(parent, x, y, z, r, label) {
  const g = group(parent, x, y, z);
  cylinder(g, materials.gold, 0, 0, 0, r, 0.16).rotation.x = TAU / 4;
  cylinder(g, materials.paper, 0, 0, 0.09, r * 0.91, 0.04).rotation.x = TAU / 4;
  ring(g, materials.bronze, 0, 0, 0.113, r * 0.91, 0.022);
  for (let k = 0; k <= 32; k++) {
    const a = (k - 16) * 0.1375;
    box(
      g,
      k > 28 ? materials.red : materials.iron,
      Math.sin(a) * r * 0.76,
      Math.cos(a) * r * 0.76,
      0.12,
      0.018,
      k % 4 ? r * 0.08 : r * 0.16,
      0.012,
    ).rotation.z = -a;
  }
  plaque(g, label, 0, -0.39 * r, 0.12, r * 0.95, r * 0.24, true);
  ball(g, materials.gold, 0, 0, 0.15, r * 0.13);
  weld(g);
  const hand = group(g, 0, 0, 0.138);
  box(hand, materials.bronze, 0, 0.3 * r, 0, 0.045, 0.91 * r, 0.02);
  return hand;
}
export function jar(g, x, y, z, r, h) {
  cylinder(g, materials.glass, x, y + h / 2, z, r, h);
  for (const v of [0, h]) cylinder(g, materials.gold, x, y + v, z, r * 1.04, 0.05);
  cylinder(g, materials.bronze, x, y + h + 0.046, z, r * 0.77, 0.04);
  ball(g, materials.gold, x, y + h + 0.08, z, r * 0.2);
}
export function plant(g, x, z) {
  cylinder(g, materials.paper, x, 0.18, z, 0.19, 0.36, 1.35);
  cylinder(g, materials.gold, x, 0.35, z, 0.27, 0.062);
  cylinder(g, materials.wood, x, 0.39, z, 0.23, 0.025);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4;
    const leaf = ball(
      g,
      materials.green,
      x + Math.sin(a) * 0.14,
      0.59 + rnd() * 0.18,
      z + 0.15 * Math.cos(a),
      0.1,
    );
    leaf.scale.set(0.075, 0.31, 0.11);
    leaf.rotation.set(0.6, a, 0.2, 'YXZ');
  }
}
export function deck(parent, i) {
  const g = group(parent),
    d = group(g);
  box(d, materials.wood, 0, -0.14, 0, 5.3, 0.28, 3.2);
  for (const y of [-0.04, -0.26]) box(d, materials.gold, 0, y, 0, 5.33, 0.045, 3.23);
  box(d, materials.night, 0, -0.46, 0, 4.95, 0.35, 2.86);
  box(d, materials.gold, 0, -0.64, 0, 5, 0.045, 2.96);
  plaque(d, `Nº 0${i}`, -1.99, -0.15, 1.62, 0.74, 0.23);
  for (const sign of [-1, 1]) {
    box(d, materials.iron, sign * 1.12, -0.43, -2.18, 0.24, 0.34, 3.2);
    rod(d, materials.gold, [sign * 1.14, -0.47, -0.25], [sign * 0.46, -2, -3.9], 0.08);
    for (let j = 0; j < 5; j++)
      ball(d, materials.bronze, sign * (0.2 + j * 0.31), -0.14, 1.6, 0.045);
    const x = sign * 2.49;
    cylinder(d, materials.gold, x, 1.29, -1.39, 0.06, 2.6);
    for (const y of [0.08, 0.28, 2.34, 2.56])
      cylinder(d, materials.bronze, x, y, -1.39, 0.1, 0.088);
    ball(d, materials.gold, x, 2.66, -1.39, 0.12);
  }
  // Brass task lamp, power lead and a tiny bank of status indicators.
  const x = i % 2 ? 2.22 : -2.22;
  wire(
    d,
    materials.gold,
    [
      [x, 0, -1.05],
      [x, 2.65, -1.05],
      [x, 2.96, -0.91],
      [x * 0.87, 3, -0.42],
      [x * 0.87, 2.78, -0.3],
    ],
    0.045,
  );
  cylinder(d, materials.blue, x * 0.87, 2.68, -0.3, 0.38, 0.27, 0.24);
  cylinder(d, materials.gold, x * 0.87, 2.55, -0.3, 0.393, 0.045);
  ball(d, materials.light, x * 0.87, 2.54, -0.3, 0.14);
  for (let k = 0; k < 6; k++)
    ball(d, k === 0 ? materials.mint : materials.gold, 1.45 + 0.16 * k, -0.44, 1.44, 0.044);
  weld(d);
  const cogs = [
    gear(g, -1.25, -0.56, 1.48, 0.42),
    gear(g, -0.57, -0.48, 1.49, 0.31, 14),
    gear(g, 0.23, -0.59, 1.48, 0.54, 24),
  ];
  return {
    g,
    tick(t, p) {
      cogs.forEach((c, j) => (c.rotation.z = ((j % 2 ? -1 : 1) * (t * 0.15 + p * 2)) / c.scale.x));
    },
  };
}
