import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stations } from './content.js';

// Everything here is drawn from code: no models, no photos.

const COL = {
  snow: 0xF2F6FA, snowEdge: 0xC9D4DB, ballast: 0x8F8A84, rail: 0x59626A, sleeper: 0x5B4B3F,
  pine: 0x2F5D4C, pineDeep: 0x24493B, trunk: 0x5B4636, line: 0xD62839, sign: 0x1E2327,
  concrete: 0xC9CED2, brick: 0x9A5844, glass: 0x6F93AE, water: 0x86B3D1, white: 0xF7F9FA,
  barn: 0x8E3B2E, steel: 0xB9C2C8,
};

const UP = new THREE.Vector3(0, 1, 0);
const mats = new Map();
function mat(hex, extra = {}) {
  const key = hex + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: 1, flatShading: true, ...extra }));
  return mats.get(key);
}
function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
function painted(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
function rand(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- the line itself ---------- */

const PTS = [
  [-262, 6], [-222, 4], [-186, 22], [-160, 54], [-128, 86], [-88, 104], [-46, 104], [-14, 86],
  [6, 56], [16, 22], [34, -10], [64, -34], [102, -44], [140, -36], [170, -14], [192, 16],
  [222, 34], [258, 32], [290, 14], [318, -2],
];
export const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
curve.arcLengthDivisions = 3000;
export const LENGTH = curve.getLength();

const _p = new THREE.Vector3(), _t = new THREE.Vector3();
export function frameAt(s, out = {}) {
  const u = THREE.MathUtils.clamp(s / LENGTH, 0, 1);
  out.p = (out.p || new THREE.Vector3()).copy(curve.getPointAt(u, _p));
  const t = curve.getTangentAt(u, _t); t.y = 0; t.normalize();
  out.t = (out.t || new THREE.Vector3()).copy(t);
  out.r = (out.r || new THREE.Vector3()).set(-t.z, 0, t.x);
  out.yaw = Math.atan2(-t.z, t.x);
  return out;
}

// Track samples, for keeping scenery off the rails
const samples = [];
for (let i = 0; i <= 700; i++) { const p = curve.getPointAt(i / 700); samples.push(p.x, p.z); }
export function trackDist(x, z) {
  let best = Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    const dx = samples[i] - x, dz = samples[i + 1] - z, d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function sweep(profile, u0, u1, hex, extra) {
  const segs = Math.max(8, Math.round((u1 - u0) * LENGTH / 1.6));
  const pos = [], idx = [], n = profile.length, f = {};
  for (let i = 0; i <= segs; i++) {
    frameAt((u0 + (u1 - u0) * i / segs) * LENGTH, f);
    for (const [l, h] of profile) pos.push(f.p.x + f.r.x * l, h, f.p.z + f.r.z * l);
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, mat(hex, { side: THREE.DoubleSide, ...extra }));
}

/* ---------- signs and windows drawn on canvas ---------- */

const FONT = "'Overpass', 'Segoe UI', system-ui, sans-serif";
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function fitText(ctx, text, weight, size, maxW) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 20);
}
function stationSignTex(text) {
  return canvasTex(1024, 200, (ctx, w, h) => {
    ctx.fillStyle = '#1E2327'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#D62839'; ctx.beginPath(); ctx.arc(100, h / 2, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(100, h / 2, 26, 0, Math.PI * 2); ctx.fill();
    fitText(ctx, text, 800, 92, w - 210);
    ctx.textBaseline = 'middle'; ctx.fillText(text, 176, h / 2 + 8);
  });
}

let windowMaps;
function windowTextures() {
  if (windowMaps) return windowMaps;
  const lay = (ctx, lit) => {
    const spots = [[8, 10], [36, 10], [8, 38], [36, 38]];
    spots.forEach(([x, y], i) => {
      ctx.fillStyle = lit ? (i === 1 || i === 2 ? '#fff' : '#000') : '#3A4650';
      ctx.fillRect(x, y, 20, 18);
    });
  };
  const map = canvasTex(64, 64, (ctx) => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 64, 64); lay(ctx, false); });
  const emit = canvasTex(64, 64, (ctx) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 64); lay(ctx, true); });
  for (const t of [map, emit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; }
  windowMaps = { map, emit };
  return windowMaps;
}
const litMaterials = [];
function facadeMat(hex, rx, ry) {
  const { map, emit } = windowTextures();
  const m = new THREE.MeshStandardMaterial({
    color: hex, roughness: 1, map: map.clone(), emissiveMap: emit.clone(),
    emissive: 0xFFC56E, emissiveIntensity: 0,
  });
  m.map.repeat.set(rx, ry); m.emissiveMap.repeat.set(rx, ry);
  m.map.needsUpdate = m.emissiveMap.needsUpdate = true;
  litMaterials.push(m);
  return m;
}
function building(w, h, d, hex, roof = COL.white) {
  const cell = 3.2;
  const zf = facadeMat(hex, Math.max(1, Math.round(w / cell)), Math.max(1, Math.round(h / cell)));
  const xf = facadeMat(hex, Math.max(1, Math.round(d / cell)), Math.max(1, Math.round(h / cell)));
  const top = mat(roof);
  const m = mesh(new THREE.BoxGeometry(w, h, d), [xf, xf, top, top, zf, zf]);
  m.position.y = h / 2;
  const g = new THREE.Group(); g.add(m); g.userData.solid = true;
  const lip = mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), mat(roof)); lip.position.y = h + 0.17; g.add(lip);
  return g;
}

/* ---------- reusable pieces ---------- */

function pineGeo() {
  const parts = [
    painted(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6).translate(0, 0.8, 0), COL.trunk),
    painted(new THREE.ConeGeometry(2.3, 3.6, 7).translate(0, 2.9, 0), COL.pineDeep),
    painted(new THREE.ConeGeometry(1.8, 3.0, 7).translate(0, 4.6, 0), COL.pine),
    painted(new THREE.ConeGeometry(1.15, 2.4, 7).translate(0, 6.1, 0), COL.pine),
    painted(new THREE.ConeGeometry(0.62, 1.1, 7).translate(0, 7.05, 0), COL.white),
  ];
  return mergeGeometries(parts);
}
function bareTreeGeo() {
  const parts = [painted(new THREE.CylinderGeometry(0.18, 0.3, 3.4, 5).translate(0, 1.7, 0), COL.trunk)];
  for (const [a, h, l] of [[0.6, 2.4, 1.7], [-0.8, 2.9, 1.5], [2.2, 3.2, 1.3], [-2.4, 2.1, 1.4]]) {
    const b = new THREE.CylinderGeometry(0.07, 0.12, l, 4).translate(0, l / 2, 0);
    b.rotateZ(0.75); b.rotateY(a); b.translate(0, h, 0);
    parts.push(painted(b, COL.trunk));
  }
  parts.push(painted(new THREE.IcosahedronGeometry(1.5, 0).scale(1, 0.55, 1).translate(0, 4.1, 0), COL.white));
  return mergeGeometries(parts);
}

function instanced(geo, material, list, { cast = true } = {}) {
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const o = new THREE.Object3D();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y || 0, it.z);
    o.rotation.set(0, it.ry || 0, 0);
    o.scale.setScalar(it.s || 1);
    if (it.sy) o.scale.y = it.sy;
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    if (it.c != null) im.setColorAt(i, new THREE.Color(it.c));
  });
  im.castShadow = cast; im.receiveShadow = true;
  return im;
}

/* ---------- build ---------- */

export function buildWorld(scene) {
  const world = new THREE.Group(); scene.add(world);
  const animators = [];
  const hits = [];
  const circles = [];
  const R = rand(1014);

  // Bounds of the board the diorama sits on
  const box = new THREE.Box2();
  for (let i = 0; i < samples.length; i += 2) box.expandByPoint(new THREE.Vector2(samples[i], samples[i + 1]));
  box.expandByScalar(90);
  const bw = box.max.x - box.min.x, bd = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, cz = (box.min.y + box.max.y) / 2;

  // Paper hills standing along the far edge, three layers deep
  [[0xE3EAEE, 14, 0], [0xD3DEE5, 22, 18], [0xC1D0DA, 30, 36]].forEach(([hex, amp, back], li) => {
    const s = new THREE.Shape();
    const W = bw + 220, steps = 60;
    s.moveTo(-W / 2, 0);
    for (let i = 0; i <= steps; i++) {
      const x = -W / 2 + (W * i) / steps;
      const y = amp * (0.55 + 0.3 * Math.sin(i * 0.37 + li * 2) + 0.2 * Math.sin(i * 0.11 + li));
      s.lineTo(x, y);
    }
    s.lineTo(W / 2, 0); s.lineTo(-W / 2, 0);
    const hill = mesh(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }), mat(hex), { cast: false });
    hill.position.set(cx, -8, box.min.y - 14 - back);
    world.add(hill);
  });

  // A frozen river in a valley. It runs from one edge of the board to the other;
  // snowy slopes lead down to the ice, and the bridge carries the line over it.
  const riverU = 0.415, ICE_Y = -4.6, SLAB = 8, VAL = 11;
  // height of the valley at a distance a from the centreline, for ice half-width w
  const profile = (a, w) => { if (a <= w) return ICE_Y; if (a >= w + VAL) return 0; const s = (a - w) / VAL; return ICE_Y * (1 - s * s * (3 - 2 * s)); };
  const rf = frameAt(riverU * LENGTH);
  const riverPts = [];
  const K = Math.ceil(Math.max(bw, bd) / 26) + 3;
  for (let k = -K; k <= K; k++) {
    const along = k * 26;
    riverPts.push(new THREE.Vector3(rf.p.x + rf.r.x * along + rf.t.x * Math.sin(k * 0.8) * 14, 0, rf.p.z + rf.r.z * along + rf.t.z * Math.sin(k * 0.8) * 14));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const RS = 40 * K;
  const riverW = (i) => 7 + Math.sin(i * 0.3 * 120 / RS * 3) * 1.2;
  const centre = [], banks = [[], []];
  for (let i = 0; i <= RS; i++) {
    const p = riverCurve.getPointAt(i / RS), t = riverCurve.getTangentAt(i / RS); t.y = 0; t.normalize();
    const n = new THREE.Vector2(-t.z, t.x), w = riverW(i);
    centre.push({ x: p.x, z: p.z, nx: n.x, nz: n.y, w });
    banks[0].push([p.x - n.x * (w + VAL), p.z - n.y * (w + VAL)]);
    banks[1].push([p.x + n.x * (w + VAL), p.z + n.y * (w + VAL)]);
  }

  // The board's outline, as a closed polyline with rounded corners
  const r = 30, X0 = box.min.x, X1 = box.max.x, Z0 = box.min.y, Z1 = box.max.y;
  const rim = [];
  const arc = (ox, oz, a0) => { for (let j = 0; j <= 6; j++) { const a = a0 + (j / 6) * Math.PI / 2; rim.push([ox + Math.cos(a) * r, oz + Math.sin(a) * r]); } };
  arc(X1 - r, Z0 + r, -Math.PI / 2); arc(X1 - r, Z1 - r, 0); arc(X0 + r, Z1 - r, Math.PI / 2); arc(X0 + r, Z0 + r, Math.PI);
  const rimLen = []; let acc = 0;
  for (let j = 0; j < rim.length; j++) { rimLen.push(acc); const q = rim[(j + 1) % rim.length]; acc += Math.hypot(q[0] - rim[j][0], q[1] - rim[j][1]); }
  const rimTotal = acc;
  const inside = ([x, z]) => {
    let c = false;
    for (let j = 0, k = rim.length - 1; j < rim.length; k = j++) {
      const [xi, zi] = rim[j], [xk, zk] = rim[k];
      if ((zi > z) !== (zk > z) && x < (xk - xi) * (z - zi) / (zk - zi) + xi) c = !c;
    }
    return c;
  };
  // where a segment a-b crosses the rim: the point and its distance round the rim
  function cross(a, b) {
    for (let j = 0; j < rim.length; j++) {
      const c = rim[j], d = rim[(j + 1) % rim.length];
      const ex = b[0] - a[0], ez = b[1] - a[1], fx = d[0] - c[0], fz = d[1] - c[1];
      const den = ex * fz - ez * fx; if (!den) continue;
      const u = ((c[0] - a[0]) * fz - (c[1] - a[1]) * fx) / den, v = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / den;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return { pt: [a[0] + ex * u, a[1] + ez * u], s: rimLen[j] + v * Math.hypot(fx, fz) };
    }
    return null;
  }
  // each bank, cut to the board: its points inside, plus where it meets the rim
  const cut = banks.map((bank) => {
    let i0 = bank.findIndex(inside), i1 = bank.length - 1;
    while (!inside(bank[i1])) i1--;
    const a = cross(bank[i0 - 1], bank[i0]), z = cross(bank[i1], bank[i1 + 1]);
    return { pts: [a.pt, ...bank.slice(i0, i1 + 1), z.pt], s0: a.s, s1: z.s };
  });
  const within = (s, from, to, dir) => { const span = ((to - from) * dir + rimTotal * 2) % rimTotal, off = ((s - from) * dir + rimTotal * 2) % rimTotal; return off < span; };
  function rimPath(from, to, dir) {
    const out = [], n = rim.length;
    const order = [...Array(n).keys()].map((j) => ({ j, off: ((rimLen[j] - from) * dir + rimTotal * 2) % rimTotal }));
    const span = ((to - from) * dir + rimTotal * 2) % rimTotal;
    order.filter((o) => o.off > 0 && o.off < span).sort((u, v) => u.off - v.off).forEach((o) => out.push(rim[o.j]));
    return out;
  }
  // the two halves of the snow board, one on each side of the river
  const slabMat = [mat(COL.snow), mat(COL.snowEdge)];
  cut.forEach((c, i) => {
    const other = cut[1 - i];
    const dir = within(other.s0, c.s1, c.s0, 1) || within(other.s1, c.s1, c.s0, 1) ? -1 : 1;
    const poly = [...c.pts, ...rimPath(c.s1, c.s0, dir)];
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x - cx, z - cz)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const half = mesh(g, slabMat, { cast: false }); half.position.set(cx, 0, cz);
    world.add(half);
  });

  // the valley: ice in the middle, snow slopes either side, ends that meet the board's edge
  const clampX = (x) => Math.max(X0, Math.min(X1, x)), clampZ = (z) => Math.max(Z0, Math.min(Z1, z));
  const firstIn = Math.max(0, Math.min(...cut.map((c, i) => banks[i].findIndex(inside))) - 1);
  let lastIn = 0; banks.forEach((bk) => { for (let i = bk.length - 1; i >= 0; i--) if (inside(bk[i])) { lastIn = Math.max(lastIn, i + 1); break; } });
  lastIn = Math.min(RS, lastIn);
  // offsets across the valley, as signed distances from the centreline
  const SL = 8;
  const across = (w) => {
    const o = [];
    for (let k = 0; k <= SL; k++) o.push(-(w + VAL * (1 - k / SL)));
    for (let k = 0; k <= SL; k++) o.push(w + VAL * k / SL);
    return o;
  };
  const vpt = (i, off) => { const q = centre[i]; return [clampX(q.x + q.nx * off), profile(Math.abs(off), q.w), clampZ(q.z + q.nz * off)]; };
  function strip(cols, material) {
    const pos = [], idx = [], n = cols(firstIn).length;
    for (let i = firstIn; i <= lastIn; i++) {
      for (const off of cols(i)) pos.push(...vpt(i, off));
      if (i < lastIn) { const a = (i - firstIn) * n; for (let j = 0; j < n - 1; j++) idx.push(a + j, a + j + n, a + j + 1, a + j + 1, a + j + n, a + j + n + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    world.add(mesh(g, material, { cast: false }));
  }
  const slopeMat = mat(COL.snow, { side: THREE.DoubleSide });
  strip((i) => across(centre[i].w).slice(0, SL + 1), slopeMat);
  strip((i) => across(centre[i].w).slice(SL + 1), slopeMat);
  strip((i) => [-centre[i].w, centre[i].w], mat(0xCFE5F1, { side: THREE.DoubleSide, roughness: 0.12, metalness: 0.15 }));
  for (const i of [firstIn, lastIn]) {
    const offs = across(centre[i].w), pos = [], idx = [];
    offs.forEach((off, j) => { const [x, y, z] = vpt(i, off); pos.push(x, y, z, x, -SLAB, z); if (j) idx.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2, j * 2 - 1, j * 2 + 1); });
    const ends = new THREE.BufferGeometry(); ends.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ends.setIndex(idx); ends.computeVertexNormals();
    world.add(mesh(ends, mat(COL.snowEdge, { side: THREE.DoubleSide }), { cast: false }));
  }
  // drifts of snow lying on the ice
  const drifts = [];
  for (let i = 0; i < 26; i++) {
    const q = centre[Math.floor(firstIn + R() * (lastIn - firstIn))], o = (R() - 0.5) * q.w * 1.4;
    drifts.push({ x: q.x + q.nx * o, y: ICE_Y + 0.02, z: q.z + q.nz * o, ry: R() * 6, s: 0.8 + R() * 1.4, sy: 0.05 });
  }
  // where you stand in the valley: the ground's height there, and whether it is ice
  function riverAt(x, z) {
    let best = null, bd = Infinity;
    for (let i = firstIn; i <= lastIn; i++) { const q = centre[i], d = (x - q.x) ** 2 + (z - q.z) ** 2; if (d < bd) { bd = d; best = q; } }
    const a = Math.abs((x - best.x) * best.nx + (z - best.z) * best.nz);
    return { y: profile(a, best.w), ice: a < best.w, off: a, top: best.w + VAL };
  }
  // geese live on the ice and its banks, either side of the bridge
  {
    let ib = 0, bd = Infinity;
    centre.forEach((q, i) => { const d = (q.x - rf.p.x) ** 2 + (q.z - rf.p.z) ** 2; if (d < bd) { bd = d; ib = i; } });
    const flock = [];
    for (let k = 0; k < 7; k++) {
      const side = k % 2 ? 1 : -1;
      const q = centre[Math.max(firstIn, Math.min(lastIn, ib + side * Math.round(14 + R() * 26)))];
      const o = (R() * 2 - 1) * (q.w + 5);
      const home = new THREE.Vector2(q.x + q.nx * o, q.z + q.nz * o);
      const b = goose(); b.position.set(home.x, riverAt(home.x, home.y).y, home.y); world.add(b);
      flock.push({ b, home, tgt: home.clone(), wait: R() * 3, phase: R() * 6, mode: 'idle', k: 0, bite: 0, lunge: 0, slot: k, spook: 0, turf: riverTurf, roam: 12 });
    }
    const riverCentre = new THREE.Vector2(rf.p.x, rf.p.z);
    // the river flock comes for you on the valley floor near the bridge, and gives up once you climb out or run far
    function riverTurf(x, z, rv) {
      const fromHome = Math.hypot(x - riverCentre.x, z - riverCentre.y);
      return { engage: rv.off < rv.top + 4 && fromHome < TURF, keep: rv.off < rv.top + 14 && fromHome < LEASH };
    }
    // a second, smaller flock lives on the pond by the University of Waterloo station
    const ui = stations.findIndex((st) => st.id === 'uw');
    if (ui >= 0) {
      const uf = frameAt(stations[ui].u * LENGTH), c = Math.cos(uf.yaw), sn = Math.sin(uf.yaw);
      const px = uf.p.x + 19 * c + -17 * sn, pz = uf.p.z - 19 * sn + -17 * c;   // station-local (19, -17)
      const pondC = new THREE.Vector2(px, pz);
      const pondY = () => ({ y: 0.12 });
      const pondTurf = (x, z) => { const d = Math.hypot(x - pondC.x, z - pondC.y); return { engage: d < 10.5, keep: d < 22 }; };
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * Math.PI * 2 + R(), r = 2 + R() * 4;
        const home = new THREE.Vector2(px + Math.cos(a) * r, pz + Math.sin(a) * r);
        const b = goose(); b.position.set(home.x, 0.12, home.y); world.add(b);
        flock.push({ b, home, tgt: home.clone(), wait: R() * 3, phase: R() * 6, mode: 'idle', k: 0, bite: 0, lunge: 0, slot: 0, spook: 0, turf: pondTurf, ground: pondY, roam: 6 });
      }
      flock.forEach((q, i) => { q.slot = i; });
    }
    for (const q of flock) q.ground = q.ground || riverAt;
    GEESE = { g: world, flock, at: riverAt };
    // a stretch of open ice upriver from the flock, for pond hockey
    const qi = centre[Math.max(firstIn + 30, Math.min(lastIn - 30, ib - 80))];
    let w = Infinity; for (let j = -30; j <= 30; j++) w = Math.min(w, centre[Math.max(0, Math.min(RS, ib - 80 + j))].w);
    RINK = { x: qi.x, z: qi.z, tx: qi.nz, tz: -qi.nx, nx: qi.nx, nz: qi.nz, w, y: ICE_Y };
    // snow drifts lie about on the ice, but the rink is swept clear
    const clear = drifts.filter((d) => Math.hypot(d.x - RINK.x, d.z - RINK.z) > 32);
    world.add(instanced(painted(new THREE.CylinderGeometry(1, 1, 1, 7), COL.white), mat(0xffffff, { vertexColors: true }), clear, { cast: false }));
    animators.push((t, dt) => {
      for (const q of flock) {
        if (q.mode !== 'idle') continue;
        const bp = q.b.position, dx = q.tgt.x - bp.x, dz = q.tgt.y - bp.z, d = Math.hypot(dx, dz);
        if (d < 0.3) {
          q.wait -= dt;
          q.b.children[3].position.y = 1.78 - Math.max(0, Math.sin(t * 3 + q.phase)) * 0.25;
          bp.y = q.ground(bp.x, bp.z).y;
          if (q.wait < 0) { q.tgt.set(q.home.x + (Math.random() - 0.5) * q.roam, q.home.y + (Math.random() - 0.5) * q.roam); q.wait = 1 + Math.random() * 4; }
        } else {
          const v = q.spook > 0 ? 5.5 : 1.6;
          bp.x += dx / d * dt * v; bp.z += dz / d * dt * v;
          q.b.rotation.y = Math.atan2(-dz, dx);
          bp.y = q.ground(bp.x, bp.z).y + Math.abs(Math.sin(t * 9 + q.phase)) * 0.08;
        }
      }
    });
  }

  // The track: ballast, sleepers, rails, overhead wire
  const END = 0.992;
  world.add(sweep([[-2.7, 0.01], [-1.9, 0.34], [1.9, 0.34], [2.7, 0.01]], 0, 1, COL.ballast));
  const sleepers = [];
  const f = {};
  for (let s = 1; s < LENGTH * END; s += 1.15) {
    frameAt(s, f);
    sleepers.push({ x: f.p.x, y: 0.4, z: f.p.z, ry: f.yaw });
  }
  world.add(instanced(new THREE.BoxGeometry(0.5, 0.14, 3.1), mat(COL.sleeper), sleepers, { cast: false }));
  for (const l of [-0.75, 0.75]) {
    world.add(sweep([[l - 0.1, 0.45], [l - 0.1, 0.66], [l + 0.1, 0.66], [l + 0.1, 0.45]], 0, END, COL.rail, { metalness: 0.4, roughness: 0.6 }));
  }
  // Bridge deck and arches over the river: they follow the curve of the line
  {
    const sb = riverU * LENGTH, HALF = 24, u0 = (sb - HALF) / LENGTH, u1 = (sb + HALF) / LENGTH;
    world.add(sweep([[-3.2, -0.75], [-3.2, 0.45], [3.2, 0.45], [3.2, -0.75], [-3.2, -0.75]], u0, u1, COL.concrete));
    world.add(sweep([[-2.1, -0.75], [-2.1, -1.65], [2.1, -1.65], [2.1, -0.75]], u0, u1, 0x9AA4AC));
    const bf = {};
    for (const e of [-HALF, HALF]) {   // close off the deck's ends
      frameAt(sb + e, bf);
      const cap = mesh(new THREE.BoxGeometry(0.2, 2.1, 6.4), mat(COL.concrete)); cap.position.set(bf.p.x, -0.6, bf.p.z); cap.rotation.y = bf.yaw; world.add(cap);
    }
    // two slim piers standing on the ice
    for (const x of [-6, 6]) {
      frameAt(sb + x, bf);
      const pier = mesh(new THREE.BoxGeometry(1.4, 6.4, 3.6), mat(COL.concrete)); pier.position.set(bf.p.x, -1.6 - 3.2, bf.p.z); pier.rotation.y = bf.yaw; world.add(pier);
      circles.push({ x: bf.p.x, z: bf.p.z, r: 1.9, low: true });
    }
    // an arch along each edge of the deck, bending with it, and the hangers below
    for (const l of [-3.2, 3.2]) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const a = Math.PI * (1 - k / 24), x = Math.cos(a) * 10;
        frameAt(sb + x, bf);
        pts.push(new THREE.Vector3(bf.p.x + bf.r.x * l, 0.4 + Math.sin(a) * 10, bf.p.z + bf.r.z * l));
      }
      world.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.32, 6), mat(COL.line)));
      for (let x = -8; x <= 8; x += 4) {
        const h = Math.sqrt(100 - x * x);
        frameAt(sb + x, bf);
        const v = mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 4), mat(COL.line)); v.position.set(bf.p.x + bf.r.x * l, 0.4 + h / 2, bf.p.z + bf.r.z * l); world.add(v);
      }
    }
  }
  // a bumper where the rails begin, like the one at the far end
  {
    const bf = frameAt(1.2), g = new THREE.Group(); g.position.copy(bf.p); g.rotation.y = bf.yaw;
    const bump = mesh(new THREE.BoxGeometry(1.2, 1.6, 3.4), mat(COL.line)); bump.position.set(0, 1, 0); g.add(bump);
    for (let i = -1; i <= 1; i++) { const st = mesh(new THREE.BoxGeometry(1.24, 0.3, 3.44), mat(0xffffff)); st.position.set(0, 0.7 + (i + 1) * 0.45, 0); g.add(st); }
    world.add(g);
  }
  // Catenary poles and wire
  const poles = [], arms = [];
  for (let s = 8; s < LENGTH * END; s += 19) {
    frameAt(s, f);
    if (Math.abs(s / LENGTH - riverU) < 0.02) continue;
    const x = f.p.x - f.r.x * 3.1, z = f.p.z - f.r.z * 3.1;
    poles.push({ x, y: 3.3, z, ry: f.yaw });
    arms.push({ x: f.p.x - f.r.x * 1.5, y: 6.5, z: f.p.z - f.r.z * 1.5, ry: f.yaw });
  }
  world.add(instanced(new THREE.CylinderGeometry(0.14, 0.18, 6.6, 6), mat(COL.steel), poles));
  world.add(instanced(new THREE.BoxGeometry(0.16, 0.16, 3.4), mat(COL.steel), arms));
  world.add(sweep([[-0.035, 6.32], [0.035, 6.32]], 0, END - 0.004, 0x3C4348, { side: THREE.DoubleSide }));

  // Stations
  const stationGroups = stations.map((st, i) => {
    const sf = frameAt(st.u * LENGTH);
    const g = new THREE.Group(); g.position.copy(sf.p); g.rotation.y = sf.yaw;
    g.userData.index = i;
    world.add(g);
    platform(g, st);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(52, 22, 34), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.set(0, 11, -34); hit.userData.index = i; g.add(hit); hits.push(hit);
    // the doormat: a red ring you walk onto to step inside
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.line, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.position.copy(DOOR).setY(0.05); g.add(ring);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.line, transparent: true, opacity: 0.25, depthWrite: false }));
    dot.position.copy(DOOR).setY(0.04); g.add(dot);
    const marker = new THREE.Group();
    const pinHead = mesh(new THREE.SphereGeometry(0.75, 16, 10), new THREE.MeshBasicMaterial({ color: COL.line }), { cast: false }); marker.add(pinHead);
    const pinDot = mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), { cast: false }); pinDot.position.z = 0.4; marker.add(pinDot);
    marker.position.copy(DOOR).setY(4.2); g.add(marker);
    animators.push((t) => { const k = 1 + Math.sin(t * 3 + i) * 0.08; ring.scale.set(k, 1, k); marker.position.y = 4.2 + Math.sin(t * 2 + i) * 0.35; marker.rotation.y = t; });
    THEMES[st.id]?.(g, animators, R);
    return g;
  });

  // Scenery: towns around the Waterloo stations and London, farms between
  const stationPts = stations.map((st) => curve.getPointAt(st.u));
  const nearStation = (x, z, d) => stationPts.some((p) => Math.hypot(p.x - x, p.z - z) < d);
  const inBoard = (x, z, m = 10) => x > box.min.x + m && x < box.max.x - m && z > box.min.y + m && z < box.max.y - m;
  const riverDist = (x, z) => { let b = Infinity; for (let i = 0; i <= 240; i++) { const p = riverCurve.getPointAt(i / 240); b = Math.min(b, Math.hypot(p.x - x, p.z - z)); } return b; };

  const pines = [], bare = [], houses = [], roofs = [], mounds = [];
  for (let i = 0; i < 2600 && pines.length < 760; i++) {
    const x = box.min.x + R() * bw, z = box.min.y + R() * bd;
    if (!inBoard(x, z, 6) || trackDist(x, z) < 8 || nearStation(x, z, 40) || riverDist(x, z) < 22) continue;
    const cluster = Math.sin(x * 0.03) * Math.cos(z * 0.045) + Math.sin(x * 0.011 + z * 0.02);
    if (cluster < -0.2 && R() < 0.75) continue;
    (R() < 0.16 ? bare : pines).push({ x, z, ry: R() * 6, s: 0.75 + R() * 0.7 });
  }
  const towns = [
    ...['uw', 'magnet', 'yard'].map((id) => ({ p: stationPts[stations.findIndex((s) => s.id === id)], n: 18 })),
    { p: stationPts[stations.findIndex((s) => s.id === 'infotech')], n: 22 },
  ];
  const houseCols = [0xE7DCCB, 0xC7D3DC, 0xB9A189, 0xD9C2A2, 0x9FB2A6, 0xE2E5E7, 0xA7684F];
  for (const town of towns) {
    let placed = 0;
    for (let k = 0; k < 300 && placed < town.n; k++) {
      const a = R() * Math.PI * 2, d = 40 + R() * 46;
      const x = town.p.x + Math.cos(a) * d, z = town.p.z + Math.sin(a) * d;
      if (!inBoard(x, z, 8) || trackDist(x, z) < 10 || riverDist(x, z) < 23) continue;
      if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < 7)) continue;
      const ry = Math.round(R() * 4) * Math.PI / 2 + (R() - 0.5) * 0.3, s = 0.9 + R() * 0.5;
      houses.push({ x, z, ry, s, c: houseCols[Math.floor(R() * houseCols.length)] });
      roofs.push({ x, z, ry, s });
      placed++;
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = box.min.x + R() * bw, z = box.min.y + R() * bd;
    if (!inBoard(x, z, 12) || trackDist(x, z) < 9 || nearStation(x, z, 30) || riverDist(x, z) < 23) continue;
    mounds.push({ x, z, y: -0.2, s: 3 + R() * 6, sy: 0.35, ry: R() * 6 });
  }
  pines.forEach((p) => circles.push({ x: p.x, z: p.z, r: 1.4 * p.s }));
  bare.forEach((p) => circles.push({ x: p.x, z: p.z, r: 0.6 * p.s }));
  houses.forEach((h) => circles.push({ x: h.x, z: h.z, r: 3.1 * h.s }));
  world.add(instanced(pineGeo(), mat(0xffffff, { vertexColors: true }), pines));
  world.add(instanced(bareTreeGeo(), mat(0xffffff, { vertexColors: true }), bare));
  const houseBody = new THREE.BoxGeometry(4.4, 3.2, 5.4).translate(0, 1.6, 0);
  const houseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, map: windowTextures().map.clone(), emissiveMap: windowTextures().emit.clone(), emissive: 0xFFC56E, emissiveIntensity: 0 });
  houseMat.map.repeat.set(1.4, 1); houseMat.emissiveMap.repeat.set(1.4, 1);
  litMaterials.push(houseMat);
  world.add(instanced(houseBody, houseMat, houses));
  const roofGeo = prism(5.4, 2.3, 6.2).translate(0, 3.2, 0);
  world.add(instanced(roofGeo, mat(COL.white), roofs));
  world.add(instanced(new THREE.IcosahedronGeometry(1, 1), mat(COL.snow), mounds, { cast: false }));

  // Farms along the long run out to London
  for (let k = 0; k < 4; k++) {
    const u = 0.1 + k * 0.05;
    const ff = frameAt(u * LENGTH);
    const side = k % 2 ? 1 : -1;
    const fx = ff.p.x + ff.r.x * side * 24, fz = ff.p.z + ff.r.z * side * 24;
    if (riverDist(fx, fz) < 30) continue;
    const g = new THREE.Group(); g.position.set(fx, 0, fz); g.rotation.y = ff.yaw + (R() - 0.5) * 0.4;
    const barn = mesh(new THREE.BoxGeometry(7, 4.4, 9), mat(COL.barn)); barn.position.y = 2.2; barn.userData.solid = true; g.add(barn);
    const broof = mesh(prism(8, 3.4, 9.8), mat(COL.white));
    broof.position.y = 4.4; g.add(broof);
    const silo = mesh(new THREE.CylinderGeometry(1.6, 1.6, 8, 10), mat(COL.steel)); silo.position.set(6, 4, 1); silo.userData.solid = true; g.add(silo);
    const cap = mesh(new THREE.SphereGeometry(1.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(COL.white)); cap.position.set(6, 8, 1); g.add(cap);
    // fence rows
    const posts = [];
    for (let i = -8; i <= 8; i++) posts.push({ x: i * 2.2, y: 0.6, z: 9 + 4 }, { x: i * 2.2, y: 0.6, z: -9 - 4 });
    g.add(instanced(new THREE.BoxGeometry(0.25, 1.2, 0.25), mat(COL.trunk), posts));
    for (const z of [13, -13]) { const rail = mesh(new THREE.BoxGeometry(35.4, 0.16, 0.12), mat(COL.trunk)); rail.position.set(0, 0.9, z); g.add(rail); }
    world.add(g);
  }

  // Snow in the air, around wherever the camera looks
  const flakeN = 1400;
  const flakePos = new Float32Array(flakeN * 3);
  for (let i = 0; i < flakeN; i++) { flakePos[i * 3] = (R() - 0.5) * 160; flakePos[i * 3 + 1] = R() * 60; flakePos[i * 3 + 2] = (R() - 0.5) * 160; }
  const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.42, transparent: true, opacity: 0.95, depthWrite: false }));
  flakes.frustumCulled = false;
  scene.add(flakes);
  // a snowstorm adds a thick, wind-driven layer of bigger flakes
  let storm = 0;
  const gustN = 4200, gustPos = new Float32Array(gustN * 3);
  for (let i = 0; i < gustN; i++) { gustPos[i * 3] = (R() - 0.5) * 120; gustPos[i * 3 + 1] = R() * 50; gustPos[i * 3 + 2] = (R() - 0.5) * 120; }
  const gustGeo = new THREE.BufferGeometry(); gustGeo.setAttribute('position', new THREE.BufferAttribute(gustPos, 3));
  const gusts = new THREE.Points(gustGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, transparent: true, opacity: 0, depthWrite: false }));
  gusts.frustumCulled = false; gusts.visible = false;
  scene.add(gusts);

  // Collision data: boxes from solid things, circles from trees and houses
  world.updateMatrixWorld(true);
  const boxes = [];
  world.traverse((o) => {
    if (!o.userData.solid) return;
    const b = new THREE.Box3().setFromObject(o);
    boxes.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z });
  });
  const platforms = stationGroups.map((g) => ({ p: g.position.clone(), yaw: g.rotation.y }));
  const doors = stationGroups.map((g) => DOOR.clone().applyMatrix4(g.matrixWorld).setY(0));

  return {
    hits, stationGroups, flakes, boxes, circles, platforms, doors, houses, geese: geeseBrain(),
    river: centre, riverAt, get rink() { return RINK; }, bridge: rf.p.clone(),
    setStorm(k) { storm = k; },
    bounds: { x0: box.min.x + 4, x1: box.max.x - 4, z0: box.min.y + 4, z1: box.max.y - 4 }, center: new THREE.Vector3(cx, 0, cz), size: Math.max(bw, bd),
    update(t, dt, focus, calm) {
      for (const a of animators) a(t, dt);
      flakes.visible = !calm;
      if (!calm) {
        const arr = flakeGeo.attributes.position.array;
        for (let i = 0; i < flakeN; i++) {
          arr[i * 3 + 1] -= dt * (3 + (i % 5) * 0.6);
          arr[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.8;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] += 60;
        }
        flakeGeo.attributes.position.needsUpdate = true;
        flakes.position.set(focus.x, 0, focus.z);
      }
      gusts.visible = storm > 0.01;
      gusts.material.opacity = 0.9 * storm;
      if (gusts.visible) {
        const arr = gustGeo.attributes.position.array, wind = calm ? 0 : 1;
        for (let i = 0; i < gustN; i++) {
          arr[i * 3 + 1] -= dt * (7 + (i % 7)) * wind;
          arr[i * 3] += dt * (22 + Math.sin(t * 1.3 + i) * 6) * wind;
          arr[i * 3 + 2] += dt * Math.sin(t * 0.9 + i * 0.7) * 4 * wind;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] += 50;
          if (arr[i * 3] > 60) arr[i * 3] -= 120;
        }
        gustGeo.attributes.position.needsUpdate = true;
        gusts.position.set(focus.x, 0, focus.z);
      }
    },
    setNight(k) { for (const m of litMaterials) m.emissiveIntensity = +k * 1.1; },
  };
}

/* ---------- stations ---------- */

export const PLAT_LEN = 34;
export const DOOR = new THREE.Vector3(0, 0, -15);   // where you step inside, in station space

function platform(g, st) {
  const isEnd = st.id === 'next';
  const plat = mesh(new THREE.BoxGeometry(PLAT_LEN, 1.1, 4.4), mat(COL.concrete)); plat.position.set(0, 0.55, -4.6); g.add(plat);
  const edge = mesh(new THREE.BoxGeometry(PLAT_LEN, 0.06, 0.5), mat(0xF2C230)); edge.position.set(0, 1.12, -2.7); g.add(edge);
  if (!isEnd) {
    const roof = mesh(new THREE.BoxGeometry(22, 0.35, 4.8), mat(COL.white)); roof.position.set(0, 4.6, -5.2); roof.rotation.x = -0.08; g.add(roof);
    const fascia = mesh(new THREE.BoxGeometry(22, 0.5, 0.12), mat(COL.line)); fascia.position.set(0, 4.6, -2.75); g.add(fascia);
    for (const x of [-9.5, -3.2, 3.2, 9.5]) { const p = mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.5, 6), mat(COL.sign)); p.position.set(x, 2.85, -6.4); g.add(p); }
    const bench = mesh(new THREE.BoxGeometry(3.4, 0.5, 0.9), mat(COL.trunk)); bench.position.set(6.4, 1.45, -6.2); g.add(bench);
  }
  // the station sign, facing the track
  const sign = new THREE.Group();
  const board = mesh(new THREE.PlaneGeometry(10, 1.95), new THREE.MeshBasicMaterial({ map: stationSignTex(st.sign) }), { cast: false });
  board.position.set(0, 0, 0.07); sign.add(board);
  const back = mesh(new THREE.BoxGeometry(10.2, 2.15, 0.12), mat(COL.sign)); sign.add(back);
  const postLen = isEnd ? 4.2 : 1.6;
  for (const x of [-4.2, 4.2]) { const post = mesh(new THREE.CylinderGeometry(0.1, 0.1, postLen, 6), mat(COL.sign)); post.position.set(x, -1.05 - postLen / 2, -0.1); sign.add(post); }
  sign.position.set(0, isEnd ? 6.4 : 6.7, isEnd ? -5.2 : -5.4);
  sign.scale.setScalar(1.15);
  g.add(sign);
}

function station(g, x, z, obj, ry = 0) { obj.position.set(x, 0, z); obj.rotation.y = ry; g.add(obj); return obj; }

// The geese on the frozen river guard their stretch of it.
let GEESE = null, RINK = null;
const TURF = 72, LEASH = 95, GOOSE_V = 7.4;
// idle and angry poses for the neck, head, chin and beak (children 2-5)
const POSE = [
  [[0.62, 1.28, -0.35], [0.86, 1.78], [0.86, 1.72], [1.12, 1.76]],
  [[0.86, 1.1, -1.05], [1.3, 1.36], [1.3, 1.3], [1.56, 1.34]],
];
function pose(b, k) {
  const c = b.children;
  c[2].position.set(THREE.MathUtils.lerp(POSE[0][0][0], POSE[1][0][0], k), THREE.MathUtils.lerp(POSE[0][0][1], POSE[1][0][1], k), 0);
  c[2].rotation.z = THREE.MathUtils.lerp(POSE[0][0][2], POSE[1][0][2], k);
  for (let i = 1; i < 4; i++) c[i + 2].position.set(THREE.MathUtils.lerp(POSE[0][i][0], POSE[1][i][0], k), THREE.MathUtils.lerp(POSE[0][i][1], POSE[1][i][1], k), 0);
}
function geeseBrain() {
  const local = new THREE.Vector3(), knock = new THREE.Vector3();
  return {
    // pos: where you are (world space); open: whether the geese may come for you.
    // Returns the bites landed this frame, which way they shove you, and how many are chasing.
    update(t, dt, pos, open) {
      const out = { bites: 0, knock, hunting: 0, honk: false };
      if (!GEESE) return out;
      knock.set(0, 0, 0);
      local.copy(pos); GEESE.g.worldToLocal(local);
      const rv = GEESE.at(local.x, local.z), turfs = new Map();
      for (const q of GEESE.flock) {
        if (!turfs.has(q.turf)) turfs.set(q.turf, q.turf(local.x, local.z, rv));
        const tf = turfs.get(q.turf);
        const b = q.b, dx = local.x - b.position.x, dz = local.z - b.position.z, d = Math.hypot(dx, dz) || 1;
        q.bite -= dt; q.spook -= dt;
        if (q.mode === 'idle' && q.spook <= 0 && open && tf.engage && d < 20) { q.mode = 'hunt'; out.honk = true; }
        if (q.mode === 'hunt' && (!open || !tf.keep)) { q.mode = 'idle'; q.tgt.copy(q.home); q.wait = 2 + Math.random() * 2; }
        if (q.mode === 'idle') {
          if (q.k > 0) { q.k = Math.max(0, q.k - dt * 2); pose(b, q.k); }
          continue;
        }
        out.hunting++;
        q.k = Math.min(1, q.k + dt * 5);
        q.lunge = Math.max(0, q.lunge - dt * 4);
        pose(b, q.k);
        b.children[3].position.x += q.lunge * 0.5; b.children[5].position.x += q.lunge * 0.5;
        // each goose takes its own spot around you, so they surround rather than stack
        const ang = (q.slot / GEESE.flock.length) * Math.PI * 2 + t * 0.3;
        const sx = local.x - Math.cos(ang) * 1.9 - b.position.x, sz = local.z - Math.sin(ang) * 1.9 - b.position.z, sd = Math.hypot(sx, sz);
        if (sd > 0.15) { const v = Math.min(sd, GOOSE_V * dt); b.position.x += sx / sd * v; b.position.z += sz / sd * v; }
        b.rotation.y = Math.atan2(-dz, dx);
        b.position.y = q.ground(b.position.x, b.position.z).y + Math.abs(Math.sin(t * 16 + q.phase)) * 0.14;
        if (d < 2.1 && q.bite <= 0) { q.bite = 0.85; q.lunge = 1; out.bites++; knock.x += dx / d; knock.z += dz / d; }
      }
      // keep every goose at least a body apart
      const F = GEESE.flock;
      for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
        const a = F[i].b.position, c = F[j].b.position, ex = c.x - a.x, ez = c.z - a.z, e = Math.hypot(ex, ez) || 0.01;
        if (e < 1.9) { const m = (1.9 - e) / 2 / e; a.x -= ex * m; a.z -= ez * m; c.x += ex * m; c.z += ez * m; }
      }
      if (out.bites) knock.transformDirection(GEESE.g.matrixWorld);
      return out;
    },
    // where each goose is, and whether it is after you
    list() { return GEESE ? GEESE.flock.map((q) => ({ p: q.b.position, hunting: q.mode === 'hunt', spooked: q.spook > 0 })) : []; },
    // a snowball landed near (x, z): the goose there runs home and keeps away a while
    scare(x, z, r = 1.5) {
      if (!GEESE) return false;
      for (const q of GEESE.flock) {
        const b = q.b.position;
        if (Math.hypot(b.x - x, b.z - z) > r) continue;
        q.mode = 'idle'; q.tgt.copy(q.home); q.wait = 2; q.spook = 9; q.k = Math.min(q.k, 0.6);
        return true;
      }
      return false;
    },
    // after you go down, the flock waddles home and settles
    calm() {
      if (!GEESE) return;
      for (const q of GEESE.flock) { q.mode = 'idle'; q.tgt.copy(q.home); q.wait = 1; }
    },
  };
}

function goose() {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.62, 8, 6).scale(1.25, 0.72, 0.75), mat(0x7D6F60)); body.position.y = 0.75; g.add(body);
  const tail = mesh(new THREE.ConeGeometry(0.3, 0.6, 5).rotateZ(Math.PI / 2), mat(0xEDEFF0)); tail.position.set(-0.85, 0.8, 0); g.add(tail);
  const neck = mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.0, 5), mat(0x1A1D20)); neck.position.set(0.62, 1.28, 0); neck.rotation.z = -0.35; g.add(neck);
  const head = mesh(new THREE.SphereGeometry(0.2, 6, 5).scale(1.3, 1, 1), mat(0x1A1D20)); head.position.set(0.86, 1.78, 0); g.add(head);
  const chin = mesh(new THREE.BoxGeometry(0.14, 0.12, 0.3), mat(0xF7F9FA)); chin.position.set(0.86, 1.72, 0); g.add(chin);
  const beak = mesh(new THREE.ConeGeometry(0.08, 0.3, 4).rotateZ(-Math.PI / 2), mat(0x1A1D20)); beak.position.set(1.12, 1.76, 0); g.add(beak);
  for (const z of [-0.18, 0.18]) { const leg = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 4), mat(0x2A2A2A)); leg.position.set(0.05, 0.25, z); g.add(leg); }
  g.scale.setScalar(1.25);
  return g;
}

function billboard(w, h, draw) {
  const g = new THREE.Group();
  const face = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(512, Math.round(512 * h / w), draw) }), { cast: false });
  face.position.set(0, 0, 0.12); g.add(face);
  const back = mesh(new THREE.BoxGeometry(w + 0.4, h + 0.4, 0.2), mat(COL.sign)); g.add(back);
  for (const x of [-w / 3, w / 3]) { const p = mesh(new THREE.BoxGeometry(0.3, 5, 0.3), mat(COL.sign)); p.position.set(x, -h / 2 - 2.5, -0.2); g.add(p); }
  return g;
}

const THEMES = {
  uw(g) {
    station(g, -16, -24, building(16, 7, 11, COL.concrete));
    station(g, 6, -27, building(11, 13, 11, 0xB7BEC4));
    station(g, -4, -44, building(26, 4.5, 9, COL.brick));
    station(g, 22, -40, building(6, 19, 6, COL.concrete));
    // the pond
    const pond = mesh(new THREE.CylinderGeometry(7, 7, 0.1, 18).scale(1.3, 1, 1), mat(COL.water, { roughness: 0.4 }), { cast: false });
    pond.position.set(19, 0.07, -17); g.add(pond);
  },
  infotech(g) {
    station(g, -8, -26, building(9, 24, 9, COL.glass, 0xDDE5EA));
    station(g, 8, -24, building(11, 15, 11, COL.brick));
    station(g, -22, -22, building(8, 10, 9, COL.concrete));
    station(g, 22, -34, building(9, 12, 8, 0xD5C8B4));
    station(g, 2, -44, building(14, 18, 9, 0x8FA3B3));
    // report printer out front: a stack of paper
    for (let i = 0; i < 6; i++) {
      const sheet = mesh(new THREE.BoxGeometry(2.4, 0.12, 3.2), mat(0xffffff)); sheet.position.set(-12, 0.06 + i * 0.14, -11); sheet.rotation.y = (i % 3 - 1) * 0.08; g.add(sheet);
    }
  },
  exdev(g) {
    station(g, -10, -24, building(14, 6.5, 10, COL.brick));
    station(g, 10, -40, building(12, 9, 9, 0xD9CDBB));
    const bb = billboard(13, 7.2, (ctx, w, h) => {
      ctx.fillStyle = '#1E2327'; ctx.fillRect(0, 0, w, h);
      // phone
      ctx.fillStyle = '#F5F7F8'; roundRect(ctx, 30, 26, 118, 230, 18); ctx.fill();
      ctx.fillStyle = '#1E2327'; roundRect(ctx, 40, 44, 98, 190, 8); ctx.fill();
      const cols = ['#D62839', '#F2C230', '#6F93AE', '#2E8B57'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i % 4];
        roundRect(ctx, 46 + (i % 2) * 46, 52 + Math.floor(i / 2) * 58, 40, 50, 6); ctx.fill();
      }
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
      ctx.font = `900 54px ${FONT}`; ctx.fillText('infiniteX2P', 172, 112);
      ctx.font = `600 30px ${FONT}`; ctx.fillStyle = '#C9D1D6';
      ctx.fillText('8k+ weekly users', 174, 164); ctx.fillText('150 countries', 174, 204);
      ctx.fillStyle = '#F2C230'; ctx.fillText('★★★★½', 174, 244);
    });
    bb.position.set(13, 7.6, -14); bb.rotation.y = -0.25; g.add(bb);
  },
  magnet(g, anim) {
    station(g, 2, -28, building(22, 10, 12, COL.glass, 0xE8EDF0));
    station(g, -18, -30, building(10, 6, 10, COL.concrete));
    station(g, 20, -42, building(10, 13, 9, 0xB7BEC4));
    // a horseshoe magnet on the lawn
    const mg = new THREE.Group();
    const arc = mesh(new THREE.TorusGeometry(2.4, 0.85, 10, 24, Math.PI), mat(COL.line)); arc.position.y = 5.4; mg.add(arc);
    for (const x of [-2.4, 2.4]) {
      const leg = mesh(new THREE.BoxGeometry(1.7, 3.2, 1.7), mat(COL.line)); leg.position.set(x, 3.6, 0); mg.add(leg);
      const tip = mesh(new THREE.BoxGeometry(1.74, 1.4, 1.74), mat(COL.steel, { metalness: 0.6, roughness: 0.35 })); tip.position.set(x, 1.3, 0); mg.add(tip);
    }
    const plinth = mesh(new THREE.BoxGeometry(8, 0.6, 3.4), mat(COL.concrete)); plinth.position.y = 0.3; mg.add(plinth);
    mg.position.set(-14, 0, -13); mg.rotation.y = 0.3; mg.userData.solid = true; g.add(mg);
    // map pins over the Device Map, bobbing
    const pins = [];
    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Group();
      const head = mesh(new THREE.SphereGeometry(0.9, 12, 8), mat(COL.line)); head.position.y = 1.6; pin.add(head);
      const dot = mesh(new THREE.SphereGeometry(0.38, 8, 6), mat(0xffffff)); dot.position.set(0, 1.6, 0.6); pin.add(dot);
      const cone = mesh(new THREE.ConeGeometry(0.62, 1.6, 10).rotateX(Math.PI), mat(COL.line)); cone.position.y = 0.75; pin.add(cone);
      pin.position.set(-3 + i * 5.5, 11.5 + (i % 2) * 1.5, -20 + (i % 2) * 3);
      g.add(pin); pins.push(pin);
    }
    anim.push((t) => pins.forEach((p, i) => { p.position.y = 11.5 + (i % 2) * 1.5 + Math.sin(t * 1.6 + i) * 0.6; p.rotation.y = t * 0.8 + i; }));
  },
  yard(g, anim) {
    // side tracks
    for (const z of [-12, -15.5]) {
      const ballast = mesh(new THREE.BoxGeometry(40, 0.3, 3.2), mat(COL.ballast)); ballast.position.set(-6, 0.15, z); g.add(ballast);
      for (const dz of [-0.75, 0.75]) { const rl = mesh(new THREE.BoxGeometry(40, 0.2, 0.2), mat(COL.rail, { metalness: 0.4 })); rl.position.set(-6, 0.42, z + dz); g.add(rl); }
    }
    const wagon = mesh(new RoundedBoxGeometry(9, 2.6, 2.6, 2, 0.3), mat(0x6F93AE)); wagon.position.set(-14, 1.9, -15.5); wagon.userData.solid = true; g.add(wagon);
    // a five-node cluster in a ring; the leader carries the beacon
    const ring = [], c = new THREE.Vector3(8, 0, -30), rad = 9;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const hut = new THREE.Group();
      const body = mesh(new THREE.BoxGeometry(3.4, 4, 3.4), mat(COL.sign)); body.position.y = 2; hut.add(body);
      const roof = mesh(new THREE.BoxGeometry(3.8, 0.3, 3.8), mat(COL.white)); roof.position.y = 4.15; hut.add(roof);
      const leds = [];
      for (let k = 0; k < 3; k++) {
        const led = mesh(new THREE.BoxGeometry(2.4, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: 0x3FD07A })); led.position.set(0, 1.2 + k * 0.8, 1.75); hut.add(led); leds.push(led);
      }
      hut.position.set(c.x + Math.cos(a) * rad, 0, c.z + Math.sin(a) * rad);
      hut.userData.solid = true; g.add(hut); ring.push({ hut, leds });
    }
    const beacon = mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: COL.line })); g.add(beacon);
    const packets = [];
    for (let i = 0; i < 4; i++) { const p = mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(p); packets.push(p); }
    let leader = 0;
    anim.push((t) => {
      leader = Math.floor(t / 9) % 5;
      const L = ring[leader].hut.position;
      beacon.position.set(L.x, 4.9 + Math.sin(t * 4) * 0.2, L.z);
      beacon.scale.setScalar(1 + 0.25 * Math.max(0, Math.sin(t * 6)));
      const k = (t * 0.9) % 1;
      let j = 0;
      ring.forEach((n, i) => {
        n.leds.forEach((l, q) => { l.visible = Math.sin(t * (3 + i) + q * 2) > -0.4; });
        if (i === leader) return;
        const p = packets[j++]; const P = n.hut.position;
        p.position.set(L.x + (P.x - L.x) * k, 2.6 + Math.sin(k * Math.PI) * 2.4, L.z + (P.z - L.z) * k);
      });
    });
    // the course-planner kiosk
    station(g, -20, -30, building(9, 5, 8, 0xD9CDBB));
    const sb = billboard(8, 2.2, (ctx, w, h) => {
      ctx.fillStyle = '#1E2327'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.font = `800 64px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('Course planner', 26, h / 2 + 6);
    });
    sb.scale.setScalar(0.85); sb.position.set(-20, 8.6, -25.6); g.add(sb);
  },
  next(g) {
    // bumper at the end of the rails
    const bump = mesh(new THREE.BoxGeometry(1.2, 1.6, 3.4), mat(COL.line)); bump.position.set(14.5, 1, 0); g.add(bump);
    for (let i = -1; i <= 1; i++) { const st = mesh(new THREE.BoxGeometry(1.24, 0.3, 3.44), mat(0xffffff)); st.position.set(14.5, 0.7 + (i + 1) * 0.45, 0); g.add(st); }
    // barriers and cones
    for (const z of [-2.6, 2.6]) {
      const bar = mesh(new THREE.BoxGeometry(0.3, 0.7, 2.6), mat(0xF2C230)); bar.position.set(17, 1.4, z); g.add(bar);
      for (const dz of [-1, 1]) { const leg = mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), mat(COL.sign)); leg.position.set(17, 0.7, z + dz); g.add(leg); }
    }
    for (let i = 0; i < 5; i++) {
      const cone = mesh(new THREE.ConeGeometry(0.45, 1.3, 8), mat(0xF07A2A)); cone.position.set(20 + i * 3, 0.65, (i % 2 ? 1.2 : -1.2)); g.add(cone);
    }
    // a station still being built: scaffolding
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(14, 8, 9)), new THREE.LineBasicMaterial({ color: 0x59626A }));
    frame.position.set(4, 4, -18); g.add(frame);
    const frame2 = frame.clone(); frame2.scale.set(1, 0.5, 1); frame2.position.set(4, 10, -18); g.add(frame2);
    const crane = new THREE.Group();
    const mast = mesh(new THREE.BoxGeometry(0.8, 22, 0.8), mat(0xF2C230)); mast.position.y = 11; crane.add(mast);
    const jib = mesh(new THREE.BoxGeometry(20, 0.7, 0.7), mat(0xF2C230)); jib.position.set(6, 21.5, 0); crane.add(jib);
    const cable = mesh(new THREE.BoxGeometry(0.08, 8, 0.08), mat(COL.sign)); cable.position.set(13, 17.5, 0); crane.add(cable);
    const load = mesh(new THREE.BoxGeometry(2.4, 1.2, 2.4), mat(COL.concrete)); load.position.set(13, 13, 0); crane.add(load);
    crane.position.set(-12, 0, -26); g.add(crane);
    const craneFoot = new THREE.Object3D(); craneFoot.userData.solid = true; craneFoot.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2))); craneFoot.children[0].visible = false; craneFoot.position.set(-12, 0.5, -26); g.add(craneFoot);
    const bb = billboard(12, 4, (ctx, w, h) => {
      ctx.fillStyle = '#F5F7F8'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#D62839'; ctx.fillRect(0, 0, 18, h);
      ctx.fillStyle = '#1E2327'; ctx.font = `900 52px ${FONT}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText('Opening soon:', 44, 76); ctx.fillText('Atomus, SF', 44, 136);
    });
    bb.position.set(10, 8.6, -14); g.add(bb);
  },
};

// a gable roof: a triangle pushed along z, base sitting on y = 0
function prism(w, h, d) {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
  return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
