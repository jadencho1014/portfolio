import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stations } from './content.js';

// Company and school logos, embedded so they ship inside the bundle.
// Generated from img/logos/*.webp by a script; don't edit by hand.
// @logos-begin
export const LOGOS = {
  uw: 'data:image/webp;base64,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',
  infotech: 'data:image/webp;base64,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',
  magnet: 'data:image/webp;base64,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',
  next: 'data:image/webp;base64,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',
};
// @logos-end

export const LOGO_NAMES = { uw: 'University of Waterloo', infotech: 'Info-Tech', magnet: 'Magnet Forensics', next: 'Atomus' };

// Where each sign stands, in station-group local space (track along x at z = 0,
// platform z -2.7..-6.8). Most stations use the default; a few dodge scenery.
const SPOT = { x: 12, z: -11 };
const SPOTS = {
  uw: { x: 12, z: -9.6 }, // keeps the plinth out of the pond
  infotech: { x: 17, z: -10 }, // clear of the station sign from the follow camera
};

// Each sign is a granite monument: plinth, block, snow cap, the wordmark on an
// inset plaque front and back, and the logo's mark extruded and standing on top.
// `text` is the wordmark's crop of the logo image in pixels [x, y, w, h].
const SIGNS = {
  uw: { text: [0, 0, 308, 70], textH: 1.25, mark: 'shield' },
  infotech: { text: [74, 0, 246, 74], textH: 1.3, mark: 'hex' },
  magnet: { text: null, textH: 1.75, mark: 'm' },
  next: { text: [16, 138, 270, 62], textH: 1.15, mark: 'dots' },
};

const COL = { stone: 0x5D666D, plinth: 0x868E94, snow: 0xF2F6FA, plaque: 0xFFFFFF };
const SCALE = 1.25, PLINTH_H = 0.45, BLOCK_D = 1.0, CAP_H = 0.34;

// outlines of the marks, in 0..1 of their crop box (y up), traced from the images
const SHIELD = [[0.03, 0.985], [0.97, 0.985], [0.97, 0.80], [0.963, 0.67], [0.954, 0.6], [0.935, 0.537], [0.9, 0.405],
  [0.87, 0.339], [0.833, 0.273], [0.787, 0.207], [0.722, 0.14], [0.639, 0.074], [0.5, 0.0], [0.352, 0.074], [0.259, 0.14],
  [0.204, 0.207], [0.157, 0.273], [0.12, 0.339], [0.093, 0.405], [0.065, 0.471], [0.046, 0.537], [0.032, 0.67], [0.03, 0.80]];
const HEX = [[0.48, 0.995], [0.97, 0.73], [0.97, 0.27], [0.48, 0.005], [0.0, 0.27], [0.0, 0.73]];
const M = [[0, 0], [0, 1], [0.24, 1], [0.5, 0.58], [0.76, 1], [1, 1], [1, 0], [0.76, 0], [0.76, 0.56], [0.56, 0.24],
  [0.44, 0.24], [0.24, 0.56], [0.24, 0]];

function mesh(geo, m) { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; }
const stdMat = (hex, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true, ...extra });

// a copy of the logo texture showing only the pixel box [x, y, w, h]
function crop(tex, box) {
  const W = tex.image.width, H = tex.image.height;
  const [x, y, w, h] = box || [0, 0, W, H];
  const t = tex.clone();
  t.repeat.set(w / W, h / H);
  t.offset.set(x / W, 1 - (y + h) / H);
  t.needsUpdate = true;
  return t;
}

// a material that shows a texture and glows faintly with it at night
const glowing = [];
function faceMat(map) {
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  glowing.push(m);
  return m;
}

// a shape from a 0..1 outline scaled to w x h, centred on the origin
function shapeOf(pts, w, h) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo']((x - 0.5) * w, (y - 0.5) * h));
  s.closePath();
  return s;
}

// extrude a shape facing +z, centred in depth; front and back caps map 0..1 over w x h
function extrude(shape, w, h, depth, bevel = 0.07) {
  const uv = {
    generateTopUV(g, v, a, b, c) {
      return [a, b, c].map((i) => new THREE.Vector2(v[i * 3] / w + 0.5, v[i * 3 + 1] / h + 0.5));
    },
    generateSideWallUV() { return [0, 1, 2, 3].map(() => new THREE.Vector2(0, 0)); },
  };
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 16, UVGenerator: uv,
  }).translate(0, 0, -depth / 2);
}

// the logo's mark, standing with its base at y = 0
function mark(kind, tex) {
  const g = new THREE.Group();
  if (kind === 'shield') {
    // the crest itself on the front, gold round the edges
    const w = 2.1, h = 2.35;
    const front = faceMat(crop(tex, [100, 79, 108, 121]));
    const m = mesh(extrude(shapeOf(SHIELD, w, h), w, h, 0.42, 0.09), [front, stdMat(0xD9A21B, { roughness: 0.5, metalness: 0.2 })]);
    m.position.y = h / 2 + 0.1; g.add(m);
  } else if (kind === 'hex') {
    const w = 2.0, h = 2.3;
    const front = faceMat(crop(tex, [0, 0, 64, 74]));
    const m = mesh(extrude(shapeOf(HEX, w, h), w, h, 0.5, 0.09), [front, stdMat(0x4B22A8, { roughness: 0.6 })]);
    m.position.y = h / 2 + 0.1; g.add(m);
  } else if (kind === 'm') {
    // a chunky blue M with a lighter face, like the wordmark's letters
    const w = 2.3, h = 1.9;
    const blue = stdMat(0x1A47D6, { roughness: 0.55 }), face = stdMat(0x2C63F2, { roughness: 0.5 });
    glowing.push(face); face.emissive.set(0x2C63F2);
    const m = mesh(extrude(shapeOf(M, w, h), w, h, 0.55, 0.08), [face, blue]);
    m.position.y = h / 2 + 0.08; g.add(m);
  } else if (kind === 'dots') {
    // three candy discs, each with a raised centre, overlapping like the logo
    const cols = [[0xA97BEF, 0x8E5BE0], [0xF06B6B, 0xF4A3A3], [0xF7E36C, 0xEBD54F]];
    const r = 1.0, gap = 1.42;
    cols.forEach(([outer, inner], i) => {
      const x = (i - 1) * gap, z = (1 - Math.abs(i - 1)) * 0.22 + i * 0.02;
      const om = stdMat(outer, { roughness: 0.45 }), im = stdMat(inner, { roughness: 0.4 });
      glowing.push(om, im); om.emissive.set(outer); im.emissive.set(inner);
      const disc = mesh(new THREE.CylinderGeometry(r, r, 0.34, 28).rotateX(Math.PI / 2), om);
      disc.position.set(x, r + 0.1, z); g.add(disc);
      const hub = mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.5, 24).rotateX(Math.PI / 2), im);
      hub.position.set(x, r + 0.1, z); g.add(hub);
    });
  }
  return g;
}

function snowCap(w, d) {
  const g = new THREE.Group();
  const snow = stdMat(COL.snow, { roughness: 1 });
  const slab = mesh(new RoundedBoxGeometry(w, CAP_H, d, 2, 0.14), snow);
  slab.position.y = CAP_H / 2; g.add(slab);
  // a few soft lumps along the top so it reads as snow, not a lid
  for (const [x, s] of [[-0.36, 0.42], [0.05, 0.34], [0.4, 0.38]]) {
    const lump = mesh(new THREE.SphereGeometry(s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snow);
    lump.scale.set(1.7, 0.42, 1.0);
    lump.position.set(x * w * 0.8, CAP_H - 0.02, (x > 0 ? -0.12 : 0.1));
    g.add(lump);
  }
  return g;
}

// the whole monument, facing +z (toward the track)
function monument(id, tex) {
  const cfg = SIGNS[id];
  const wordTex = crop(tex, cfg.text);
  const [, , cw, ch] = cfg.text || [0, 0, tex.image.width, tex.image.height];
  const th = cfg.textH, tw = th * cw / ch;
  const pw = tw + 0.6, ph = th + 0.5; // the plaque
  const bw = pw + 0.8, bh = ph + 0.7; // the block
  const g = new THREE.Group();

  const plinth = mesh(new RoundedBoxGeometry(bw + 0.7, PLINTH_H, BLOCK_D + 0.8, 2, 0.08), stdMat(COL.plinth));
  plinth.position.y = PLINTH_H / 2; g.add(plinth);
  const block = mesh(new RoundedBoxGeometry(bw, bh, BLOCK_D, 2, 0.12), stdMat(COL.stone));
  block.position.y = PLINTH_H + bh / 2; g.add(block);

  // the plaque: a white slab set into both faces, the wordmark printed on it
  const white = stdMat(COL.plaque, { roughness: 0.6, flatShading: false, emissive: 0xffffff });
  white.userData.glow = 0.4; glowing.push(white);
  const word = faceMat(wordTex);
  const plaque = mesh(new THREE.BoxGeometry(pw, ph, BLOCK_D + 0.14), [white, white, white, white, white, white]);
  plaque.position.y = block.position.y; g.add(plaque);
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), word);
    face.position.set(0, block.position.y, side * (BLOCK_D / 2 + 0.07 + 0.012));
    if (side < 0) face.rotation.y = Math.PI;
    face.receiveShadow = true;
    g.add(face);
  }

  const cap = snowCap(bw + 0.22, BLOCK_D + 0.22);
  cap.position.y = PLINTH_H + bh - 0.04; g.add(cap);

  const top = PLINTH_H + bh + CAP_H - 0.12;
  const em = mark(cfg.mark, tex);
  em.position.y = top; g.add(em);
  return g;
}

// Adds a logo monument at each station that has a logo. Needs the object from buildWorld().
export function addLogoBoards(world) {
  const loader = new THREE.TextureLoader();
  stations.forEach((st, i) => {
    const url = LOGOS[st.id];
    const group = world.stationGroups?.[i];
    if (!url || !group || !SIGNS[st.id]) return;
    const spot = SPOTS[st.id] || SPOT;
    const holder = new THREE.Group();
    holder.position.set(spot.x, 0, spot.z);
    holder.scale.setScalar(SCALE);
    group.add(holder);
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      holder.add(monument(st.id, tex));
      setGlow(lastK);
    });
    // collision: two circles spanning the monument, in world coords
    group.updateMatrixWorld(true);
    for (const dx of [-2.6, 2.6]) {
      const p = new THREE.Vector3(spot.x + dx, 0, spot.z).applyMatrix4(group.matrixWorld);
      world.circles?.push({ x: p.x, z: p.z, r: 2.2 });
    }
  });
  // glow a little at night: follow the world's own day/night switch
  const setNight = world.setNight;
  if (typeof setNight === 'function' && !setNight.__logos) {
    world.setNight = function (k) { setGlow(+k); return setNight.apply(this, arguments); };
    world.setNight.__logos = true;
  }
}

let lastK = 0;
function setGlow(k) {
  lastK = k;
  for (const m of glowing) m.emissiveIntensity = k * (m.userData.glow ?? (m.map ? 0.4 : 0.25));
}
