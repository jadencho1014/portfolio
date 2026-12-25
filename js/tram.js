import * as THREE from 'three';
import { frameAt } from './world.js';

// The ION, route 301: a five-section, fully low-floor light rail vehicle
// with a cab at each end, in Grand River Transit's white, black and blue.

const WHITE = '#F3F5F6', BLACK = '#1B2127', BLUE = '#0A6EB4', GREY = '#C9CED2';
const H = 3.0, W = 2.65, FLOOR = 0.4;
// section lengths, front (A) to back (E); B and D are the short hung modules
const SECTIONS = [7.4, 3.0, 7.0, 3.0, 7.4];
const GAP = 0.35;
const LIT = [];

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// one side of a section: skirt, blue stripe, black window band, doors
function sideTextures(len, doors, label) {
  const px = 64, w = Math.round(len * px), h = Math.round(H * px);
  const y = (f) => h - f * h; // f measured from the bottom
  const paint = (ctx, lit) => {
    ctx.fillStyle = lit ? '#000' : WHITE; ctx.fillRect(0, 0, w, h);
    if (!lit) {
      ctx.fillStyle = BLACK; ctx.fillRect(0, y(0.1), w, h * 0.1);
      ctx.fillStyle = BLUE; ctx.fillRect(0, y(0.24), w, h * 0.1);
    }
    ctx.fillStyle = lit ? '#FFE2B0' : BLACK; ctx.fillRect(0, y(0.86), w, h * 0.44);
    if (!lit) {
      ctx.fillStyle = '#2A333B';
      for (let x = px * 1.1; x < w; x += px * 1.25) ctx.fillRect(x, y(0.86), 3, h * 0.44);
    }
    for (const d of doors) {
      const x = d * px - px * 0.7, dw = px * 1.4;
      if (lit) { ctx.fillStyle = '#FFE2B0'; ctx.fillRect(x + 4, y(0.86), dw - 8, h * 0.56); continue; }
      ctx.fillStyle = BLUE; ctx.fillRect(x - 3, y(0.9), dw + 6, h * 0.86);
      ctx.fillStyle = GREY; ctx.fillRect(x, y(0.88), dw, h * 0.84);
      ctx.fillStyle = BLACK; ctx.fillRect(x + 6, y(0.84), dw / 2 - 9, h * 0.46); ctx.fillRect(x + dw / 2 + 3, y(0.84), dw / 2 - 9, h * 0.46);
      ctx.fillRect(x + dw / 2 - 1, y(0.88), 2, h * 0.84);
    }
    if (label && !lit) {
      ctx.fillStyle = BLUE; ctx.font = `900 ${Math.round(h * 0.2)}px 'Overpass', system-ui, sans-serif`;
      ctx.textBaseline = 'alphabetic'; ctx.fillText('ION', px * 0.6, y(0.27));
      ctx.fillStyle = BLACK; ctx.font = `800 ${Math.round(h * 0.13)}px 'Overpass', system-ui, sans-serif`;
      ctx.fillText('301', px * 0.6 + h * 0.48, y(0.28));
    }
  };
  return { map: canvas(w, h, (c) => paint(c, false)), emit: canvas(w, h, (c) => paint(c, true)) };
}

function sideMaterial(len, doors, label) {
  const { map, emit } = sideTextures(len, doors, label);
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: emit, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55 });
  LIT.push(m);
  return m;
}

const plain = (hex, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, ...extra });

function profileGeo(pts, depth) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

function destinationTex() {
  return canvas(256, 48, (ctx, w, h) => {
    ctx.fillStyle = '#0B0E10'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FFB84A'; ctx.font = "800 34px 'Overpass', system-ui, sans-serif"; ctx.textBaseline = 'middle';
    ctx.fillText('301', 14, h / 2 + 3);
    ctx.font = "700 26px 'Overpass', system-ui, sans-serif"; ctx.fillText('ION', 92, h / 2 + 3);
  });
}

function cabNose(material) {
  // side profile of the sloped Flexity nose, pushed across the car's width
  const g = new THREE.Group();
  const lower = new THREE.Mesh(profileGeo([[0, FLOOR - 0.2], [1.05, FLOOR - 0.2], [1.25, 0.95], [1.12, 1.5], [0, 1.5]], W - 0.02), material.white);
  const upper = new THREE.Mesh(profileGeo([[0, 1.5], [1.12, 1.5], [0.42, H + FLOOR - 0.12], [0, H + FLOOR - 0.05]], W - 0.1), material.glass);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, W - 0.2), material.blue); stripe.position.set(1.17, 0.78, 0); stripe.rotation.z = 0.25;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, W - 0.1), material.black); skirt.position.set(0.55, FLOOR - 0.12, 0);
  for (const m of [lower, upper, stripe, skirt]) { m.castShadow = true; g.add(m); }
  for (const z of [-0.92, 0.92]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.42), material.lamp); lamp.position.set(1.2, 1.12, z); lamp.rotation.z = 0.25; g.add(lamp);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshBasicMaterial({ map: destinationTex() }));
  const ang = Math.atan2(1.12 - 0.42, H + FLOOR - 0.12 - 1.5);
  sign.position.set(0.56, 3.05, 0); sign.rotation.set(0, Math.PI / 2, 0); sign.rotateX(-ang);
  sign.position.x += 0.04; g.add(sign);
  return g;
}

export function buildTram(scene) {
  const material = {
    white: plain(0xF3F5F6), black: plain(0x1B2127), blue: plain(0x0A6EB4), roof: plain(0xC9CED2),
    glass: plain(0x151B20, { roughness: 0.15, metalness: 0.3 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xFFF4D6 }),
    bogie: plain(0x2B3136),
  };
  const doorsFor = [[2.2], [], [1.6, 5.4], [], [5.2]];
  const sections = SECTIONS.map((len, i) => {
    const g = new THREE.Group();
    const side = sideMaterial(len, doorsFor[i], i === 2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, H, W), [material.white, material.white, material.roof, material.black, side, side]);
    body.position.y = FLOOR + H / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const roofLen = i % 2 ? len - 0.4 : len - 1.6;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.26, 1.4), material.roof); roof.position.y = FLOOR + H + 0.13; roof.castShadow = true; g.add(roof);
    if (i % 2 === 0) {
      for (const x of [-len / 2 + 1.6, len / 2 - 1.6]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 2.2), material.bogie); b.position.set(i === 2 ? x * 0 : x, 0.3, 0);
        if (i !== 2 || x < 0) g.add(b);
      }
    }
    if (i === 0) { const n = cabNose(material); n.position.x = len / 2; g.add(n); }
    if (i === 4) { const n = cabNose(material); n.rotation.y = Math.PI; n.position.x = -len / 2; g.add(n); }
    if (i === 2) {
      // pantograph reaching up to the wire
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 1.2), material.bogie); base.position.y = FLOOR + H + 0.52; g.add(base);
      const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), material.bogie); a1.position.set(-0.3, FLOOR + H + 1.3, 0); a1.rotation.z = 0.6; g.add(a1);
      const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), material.bogie); a2.position.set(-0.05, FLOOR + H + 2.25, 0); a2.rotation.z = -0.7; g.add(a2);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 1.5), material.bogie); shoe.position.set(-0.45, FLOOR + H + 2.62, 0); g.add(shoe);
    }
    scene.add(g);
    return { g, len };
  });
  // the flexible joints between sections
  const joints = [0, 1, 2, 3].map(() => {
    const j = new THREE.Mesh(new THREE.BoxGeometry(0.6, H - 0.3, W - 0.25), material.black);
    j.castShadow = true; scene.add(j); return j;
  });

  // section centres, measured from the middle of the vehicle
  const total = SECTIONS.reduce((a, b) => a + b, 0) + GAP * 4;
  const centres = []; let x = total / 2;
  for (const len of SECTIONS) { centres.push(x - len / 2); x -= len + GAP; }

  const head = new THREE.SpotLight(0xFFE7B8, 0, 70, 0.5, 0.6, 1.2);
  scene.add(head, head.target);
  const a = {}, b = {}, c = {};
  const state = { sectionsAt: [] };

  return {
    LENGTH: total,
    place(s, dir) {
      state.sectionsAt = sections.map((sec, i) => {
        const mid = s + centres[i];
        frameAt(mid + sec.len / 2 - 0.4, a); frameAt(mid - sec.len / 2 + 0.4, b);
        sec.g.position.set((a.p.x + b.p.x) / 2, 0.18, (a.p.z + b.p.z) / 2);
        sec.g.rotation.y = Math.atan2(-(a.p.z - b.p.z), a.p.x - b.p.x);
        return { x: sec.g.position.x, z: sec.g.position.z, yaw: sec.g.rotation.y, hl: sec.len / 2 + 0.6, hw: W / 2 };
      });
      for (let i = 0; i < 4; i++) {
        frameAt(s + (centres[i] + centres[i + 1]) / 2, c);
        joints[i].position.set(c.p.x, 0.18 + FLOOR + H / 2, c.p.z); joints[i].rotation.y = c.yaw;
      }
      // the headlight shines whichever way the tram is going
      frameAt(s + dir * (total / 2 + 1), a);
      head.position.set(a.p.x, 1.4, a.p.z);
      head.target.position.set(a.p.x + a.t.x * dir * 22, 0, a.p.z + a.t.z * dir * 22);
    },
    get sections() { return state.sectionsAt; },
    meshes: sections.map((s) => s.g),
    setNight(k) { head.intensity = +k * 900; for (const m of LIT) m.emissiveIntensity = +k * 0.9; },
  };
}
