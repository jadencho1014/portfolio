// Ten gold-and-red Waterloo pins hidden around the map. Find them all for a golden toque.
import * as THREE from 'three';
import { frameAt, trackDist, LENGTH } from './world.js';

const N = 10, STORE = 'jc-pins', CROWN = 'jc-crown';
const GOLD = 0xF2C230, RED = 0xD62839;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function load(key, def) { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

// small seeded random, so fallback nudges are always the same
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// a lapel pin: gold disc rim, red shield face on both sides with a gold chevron
function pinMesh() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.55, roughness: 0.35, emissive: 0x5A4000, emissiveIntensity: 0.35, flatShading: true });
  const red = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5, emissive: 0x3A0008, emissiveIntensity: 0.3, flatShading: true });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10).rotateX(Math.PI / 2), gold);
  disc.castShadow = true; g.add(disc);
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.24); s.lineTo(0.24, 0.24); s.lineTo(0.24, 0.02); s.quadraticCurveTo(0.22, -0.2, 0, -0.3); s.quadraticCurveTo(-0.22, -0.2, -0.24, 0.02); s.closePath();
  const shield = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.08);
  g.add(new THREE.Mesh(shield, red));
  const chev = new THREE.Shape();
  chev.moveTo(-0.15, 0.12); chev.lineTo(0, 0.0); chev.lineTo(0.15, 0.12); chev.lineTo(0.15, 0.03); chev.lineTo(0, -0.09); chev.lineTo(-0.15, 0.03); chev.closePath();
  const cg = new THREE.ExtrudeGeometry(chev, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
  g.add(new THREE.Mesh(cg, gold));
  // a soft shadow dot on the ground, set by the caller
  return g;
}

function crownMesh() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.6, roughness: 0.3, emissive: 0x5A4000, emissiveIntensity: 0.3, flatShading: true });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.1, 10, 1, true), gold); band.material.side = THREE.DoubleSide; g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), gold);
    tip.position.set(Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.15); g.add(tip);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), new THREE.MeshStandardMaterial({ color: RED, roughness: 0.3 }));
  gem.position.set(0, 0.02, 0.165); g.add(gem);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCollect(ctx) {
  const { scene, world, player, sound, say } = ctx;
  const B = world.bounds;
  const groundAt = (x, z) => (world.riverAt ? world.riverAt(x, z).y : 0);

  // is a spot clear to stand on?
  function clear(x, z, wantIce = false) {
    if (x < B.x0 + 3 || x > B.x1 - 3 || z < B.z0 + 3 || z > B.z1 - 3) return false;
    if (trackDist(x, z) < 4) return false;
    for (const b of world.boxes) if (x > b.x0 - 1.4 && x < b.x1 + 1.4 && z > b.z0 - 1.4 && z < b.z1 + 1.4) return false;
    for (const c of world.circles) if (!c.low && Math.hypot(x - c.x, z - c.z) < c.r + 1.2) return false;
    if (world.platforms) for (const q of world.platforms) {
      const dx = x - q.p.x, dz = z - q.p.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < 19 && lz < -1.5 && lz > -8) return false;
    }
    const r = world.riverAt?.(x, z);
    if (wantIce && !r?.ice) return false;
    // stay out of steep valley walls: either on the ice or on level ground
    if (!wantIce && r && r.y < -0.2 && !r.ice) return false;
    return true;
  }
  // find a clear spot at or near a wanted point, nudging in a fixed spiral
  function settle(x, z, seed, wantIce = false) {
    if (clear(x, z, wantIce)) return { x, z };
    const R = rng(seed);
    for (let k = 1; k < 220; k++) {
      const a = R() * Math.PI * 2, d = 1 + k * 0.12;
      const nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d;
      if (clear(nx, nz, wantIce)) return { x: nx, z: nz };
    }
    return null;
  }

  // wanted spots: near each station (station space), the river ice, the two ends of the line
  const sg = world.stationGroups;
  const v = new THREE.Vector3();
  const local = (i, x, z) => { sg[i].updateWorldMatrix(true, false); v.set(x, 0, z).applyMatrix4(sg[i].matrixWorld); return [v.x, v.z]; };
  const wants = [
    [...local(0, -12, -34), 0],        // behind the Waterloo buildings
    [...local(0, 10, 12), 0],          // across the track from Waterloo
    [...local(1, 14, -14), 0],         // by the second stop
    [...local(2, -16, -36), 0],        // behind the infotech towers
    [...local(3, 12, 10), 0],          // across from the fourth stop
    [...local(4, -10, -22), 0],        // by the last stop
  ];
  const river = world.river || [];
  const ice = river.filter((q) => world.riverAt?.(q.x, q.z).ice && trackDist(q.x, q.z) > 12);
  for (const f of [0.25, 0.75]) {
    const q = ice[Math.floor(f * (ice.length - 1))];
    if (q) wants.push([q.x + q.nx * q.w * 0.3, q.z + q.nz * q.w * 0.3, 1]);
  }
  for (const s of [0, LENGTH]) {
    const f = frameAt(s), dir = s ? 1 : -1;
    wants.push([f.p.x + f.t.x * dir * 3 + f.r.x * 6, f.p.z + f.t.z * dir * 3 + f.r.z * 6, 0]);
  }
  while (wants.length < N) wants.push([...local(wants.length % 5, -22, 8), 0]);

  const pins = [];
  const found = new Set(load(STORE, []).filter((i) => i >= 0 && i < N));
  wants.slice(0, N).forEach(([x, z, wantIce], i) => {
    let p = settle(x, z, 1000 + i * 77, !!wantIce) || settle(x, z, 2000 + i * 77, false);
    if (!p) p = { x: THREE.MathUtils.clamp(x, B.x0 + 4, B.x1 - 4), z: THREE.MathUtils.clamp(z, B.z0 + 4, B.z1 - 4) };
    const g = pinMesh();
    const y = groundAt(p.x, p.z) + 1.35;
    g.scale.setScalar(1.7);
    g.position.set(p.x, y, p.z);
    g.rotation.y = i * 1.3;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1E2327, transparent: true, opacity: 0.18, depthWrite: false }));
    shadow.position.set(p.x, y - 1.3, p.z);
    scene.add(g, shadow);
    const on = !found.has(i);
    g.visible = shadow.visible = on;
    pins.push({ i, g, shadow, x: p.x, z: p.z, y, on });
  });

  // counter chip, under the name plate
  const css = document.createElement('style');
  css.textContent = `.pin-chip{position:fixed;top:170px;left:16px;z-index:3;display:inline-flex;align-items:center;gap:7px;background:var(--card,#fff);color:var(--ink,#1E2327);border:1.5px solid var(--rule,#DDE3E7);border-radius:999px;padding:5px 12px 5px 8px;font:700 13.5px/1.2 var(--font,'Overpass',system-ui,sans-serif);box-shadow:0 6px 0 -3px rgba(30,35,39,.15)}
.pin-chip[hidden]{display:none}
.pin-chip i{width:14px;height:14px;border-radius:50%;background:#D62839;box-shadow:inset 0 0 0 3px #F2C230;flex:none}
.pin-chip.done{background:#F2C230;color:#1E2327;border-color:#C99A10}`;
  document.head.append(css);
  const chip = document.createElement('p');
  chip.className = 'pin-chip'; chip.setAttribute('role', 'status'); chip.setAttribute('aria-live', 'polite');
  document.body.append(chip);
  function renderChip() {
    chip.hidden = found.size === 0;
    chip.innerHTML = `<i aria-hidden="true"></i>${found.size === N ? 'All 10 pins found' : `Pins ${found.size} of ${N}`}`;
    chip.classList.toggle('done', found.size === N);
  }
  renderChip();

  // the reward: a little gold crown on the toque, and the toque turned gold
  let crowned = false;
  function crown() {
    if (crowned) return; crowned = true;
    const rig = player.body?.rig;
    if (!rig) return;
    const c = crownMesh(); c.position.y = 2.5; rig.add(c);
    const goldHat = (m) => { if (m?.color) { m = m.clone(); m.color.setHex(GOLD); } return m; };
    rig.traverse((o) => {
      if (!o.isMesh || o.position.y < 2.0 || o.position.y > 2.3 || !o.material?.color) return;
      const c3 = o.material.color;
      if (c3.r > 0.5 && c3.g < 0.35 && c3.b < 0.35) o.material = goldHat(o.material);
    });
  }
  if (load(CROWN, false) || found.size === N) crown();

  // sparkles: a short burst of gold and white points
  const bursts = [];
  function sparkle(x, y, z) {
    const n = 26, pos = new Float32Array(n * 3), vel = [];
    for (let k = 0; k < n; k++) {
      pos.set([x, y, z], k * 3);
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = 2.5 + Math.random() * 2.5;
      vel.push(Math.cos(a) * Math.sqrt(1 - u * u) * s, Math.abs(u) * s + 1.5, Math.sin(a) * Math.sqrt(1 - u * u) * s);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: k2(), size: 0.22, transparent: true, depthWrite: false }));
    pts.frustumCulled = false;
    scene.add(pts);
    bursts.push({ pts, vel, t: 0 });
  }
  let flip = 0; function k2() { return (flip++ % 2) ? 0xffffff : GOLD; }

  function collect(p) {
    p.on = false; p.g.visible = p.shadow.visible = false;
    found.add(p.i); save(STORE, [...found]);
    sparkle(p.x, p.y, p.z); sparkle(p.x, p.y + 0.2, p.z);
    sound?.good?.();
    renderChip();
    if (found.size === N) {
      save(CROWN, true); crown();
      say('All 10 found', 'You earned the golden toque');
      sound?.chime?.();
    } else {
      say(`Pin ${found.size} of ${N}`, found.size === 1 ? 'Nine more are hidden around the line' : `${N - found.size} still hiding`);
    }
  }

  return {
    pins,
    update(t, dt) {
      const P = player.pos, fy = player.footY ?? 0;
      for (const p of pins) {
        if (!p.on) continue;
        if (!reduce) { p.g.rotation.y += dt * 1.6; p.g.position.y = p.y + Math.sin(t * 2 + p.i) * 0.12; }
        if (Math.hypot(P.x - p.x, P.z - p.z) < 1.6 && Math.abs(fy - (p.y - 1.35)) < 2.2) collect(p);
      }
      for (let k = bursts.length - 1; k >= 0; k--) {
        const b = bursts[k]; b.t += dt;
        const a = b.pts.geometry.attributes.position;
        for (let j = 0; j < b.vel.length / 3; j++) {
          b.vel[j * 3 + 1] -= 9 * dt;
          a.array[j * 3] += b.vel[j * 3] * dt; a.array[j * 3 + 1] += b.vel[j * 3 + 1] * dt; a.array[j * 3 + 2] += b.vel[j * 3 + 2] * dt;
        }
        a.needsUpdate = true;
        b.pts.material.opacity = Math.max(0, 1 - b.t / 0.9);
        if (b.t > 0.9) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(k, 1); }
      }
    },
    prompt() { return null; },
    key() { return false; },
  };
}
