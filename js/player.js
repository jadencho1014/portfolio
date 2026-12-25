import * as THREE from 'three';
import { trackDist, PLAT_LEN } from './world.js';

// You: a small person in winter gear who walks the line.

const RADIUS = 0.75;

function part(geo, hex, { cast = true } = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true }));
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}

function person() {
  const root = new THREE.Group();
  const rig = new THREE.Group(); root.add(rig);
  const JACKET = 0x2E4A62, JEANS = 0x2B3440, BOOT = 0x3B2B22, RED = 0xD62839, SKIN = 0xE0B48C;

  const legs = [-0.17, 0.17].map((z) => {
    const hip = new THREE.Group(); hip.position.set(0, 0.95, z);
    const leg = part(new THREE.CylinderGeometry(0.14, 0.12, 0.82, 7), JEANS); leg.position.y = -0.41; hip.add(leg);
    const boot = part(new THREE.BoxGeometry(0.4, 0.2, 0.24), BOOT); boot.position.set(0.07, -0.86, 0); hip.add(boot);
    rig.add(hip); return hip;
  });
  const torso = part(new THREE.CapsuleGeometry(0.36, 0.48, 4, 10).scale(0.82, 1, 1), JACKET); torso.position.y = 1.36; rig.add(torso);
  for (const y of [1.18, 1.42]) { const band = part(new THREE.TorusGeometry(0.33, 0.035, 5, 16).rotateX(Math.PI / 2), 0x263F55); band.position.y = y; band.scale.set(0.85, 1, 1.03); rig.add(band); }
  const pack = part(new THREE.BoxGeometry(0.3, 0.6, 0.5), 0x3D4A55); pack.position.set(-0.36, 1.4, 0); rig.add(pack);
  const flap = part(new THREE.BoxGeometry(0.06, 0.2, 0.36), 0xF2C230); flap.position.set(-0.52, 1.52, 0); rig.add(flap);
  const arms = [-0.43, 0.43].map((z) => {
    const sh = new THREE.Group(); sh.position.set(0, 1.66, z);
    const arm = part(new THREE.CylinderGeometry(0.11, 0.1, 0.66, 6), JACKET); arm.position.y = -0.33; sh.add(arm);
    const mitt = part(new THREE.SphereGeometry(0.12, 8, 6), RED); mitt.position.y = -0.7; sh.add(mitt);
    sh.rotation.x = z < 0 ? 0.12 : -0.12;
    rig.add(sh); return sh;
  });
  const scarf = part(new THREE.TorusGeometry(0.2, 0.08, 6, 14).rotateX(Math.PI / 2), RED); scarf.position.y = 1.78; rig.add(scarf);
  const tail = part(new THREE.BoxGeometry(0.06, 0.38, 0.14), RED); tail.position.set(0.18, 1.6, 0.12); tail.rotation.z = 0.2; rig.add(tail);
  const head = part(new THREE.SphereGeometry(0.27, 12, 10), SKIN); head.position.y = 2.06; rig.add(head);
  for (const z of [-0.09, 0.09]) { const eye = part(new THREE.SphereGeometry(0.035, 6, 4), 0x1A1D20, { cast: false }); eye.position.set(0.25, 2.08, z); rig.add(eye); }
  const hat = part(new THREE.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), RED); hat.position.y = 2.12; rig.add(hat);
  const cuff = part(new THREE.TorusGeometry(0.27, 0.06, 6, 16).rotateX(Math.PI / 2), 0xB61F2F); cuff.position.y = 2.14; rig.add(cuff);
  const pom = part(new THREE.IcosahedronGeometry(0.11, 1), 0xF7F9FA); pom.position.y = 2.46; rig.add(pom);
  root.scale.setScalar(1.4);
  return { root, rig, legs, arms };
}

export function buildPlayer(scene, world) {
  const body = person();
  scene.add(body.root);

  // footprints pressed into the snow, fading as you go
  const PRINTS = 140;
  const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 10).scale(1.5, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }), PRINTS);
  prints.frustumCulled = false;
  const SNOW = new THREE.Color(0xF2F6FA), PRINT = new THREE.Color(0xAFC0CE);
  const dummy = new THREE.Object3D(), printAge = new Float32Array(PRINTS).fill(99), printCol = new THREE.Color();
  for (let i = 0; i < PRINTS; i++) { dummy.position.set(0, -50, 0); dummy.updateMatrix(); prints.setMatrixAt(i, dummy.matrix); prints.setColorAt(i, printCol.set(0xB7C6D2)); }
  scene.add(prints);
  let printI = 0, printDist = 0, printSide = 1;

  const p = new THREE.Vector3(), vel = new THREE.Vector3();
  let heading = 0, phase = 0, y = 0;

  // platforms let you step up onto them; ballast lifts you a little
  const plats = world.platforms.map(({ p: c, yaw }) => ({ c, cos: Math.cos(yaw), sin: Math.sin(yaw) }));
  let area = null;   // when set, a closed room replaces the town's collisions
  function groundAt(x, z) {
    if (area) return 0;
    for (const q of plats) {
      const dx = x - q.c.x, dz = z - q.c.z;
      const lx = dx * q.cos - dz * q.sin, lz = dx * q.sin + dz * q.cos;
      if (Math.abs(lx) < PLAT_LEN / 2 && lz < -2.4 && lz > -6.8) return 1.1;
    }
    const td = trackDist(x, z);
    const low = world.riverAt ? world.riverAt(x, z).y : 0;
    // the track, and the bridge deck over the valley, unless you're down in the valley under it
    if (td < 3.2 && !(low < -1 && y < low + 1.8)) return td < 2.3 ? 0.34 : 0;
    return low;
  }
  // on the frozen river (and off the bridge) you skate
  const onIce = (x, z) => !area && world.riverAt && (y < -1 || trackDist(x, z) > 3.2) && world.riverAt(x, z).ice;
  let skate = 0;
  // jumping and spinning: hop is the height above the ground, spin the turn still to make
  let hop = 0, vy = 0, spin = 0, spun = 0, airT = 0, spins = 0;
  const air = () => hop > 0.001 || vy > 0;
  // something else (the toboggan) can take over the motion: drive(dt) sets vel itself; seated sits you down
  let drive = null, seated = false;

  // push the walker out of boxes, circles, the moving tram and the board edge
  function collide(tramSections) {
    if (area) {
      p.x = Math.max(area.x0 + RADIUS, Math.min(area.x1 - RADIUS, p.x));
      p.z = Math.max(area.z0 + RADIUS, Math.min(area.z1 - RADIUS, p.z));
      return;
    }
    const { boxes, circles, bounds } = world;
    for (const b of boxes) {
      if (p.x < b.x0 - RADIUS || p.x > b.x1 + RADIUS || p.z < b.z0 - RADIUS || p.z > b.z1 + RADIUS) continue;
      const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
      let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d === 0) { // inside: leave by the nearest face
        const opts = [[b.x0 - RADIUS - p.x, 0], [b.x1 + RADIUS - p.x, 0], [0, b.z0 - RADIUS - p.z], [0, b.z1 + RADIUS - p.z]];
        const m = opts.sort((u, v) => Math.hypot(...u) - Math.hypot(...v))[0];
        p.x += m[0]; p.z += m[1]; continue;
      }
      if (d < RADIUS) { p.x += dx / d * (RADIUS - d); p.z += dz / d * (RADIUS - d); }
    }
    for (const c of circles) {
      if (c.low && y > -1) continue;   // piers under the bridge only stop you down on the ice
      const dx = p.x - c.x, dz = p.z - c.z, r = c.r + RADIUS;
      if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      const d = Math.hypot(dx, dz);
      if (d < r && d > 0) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
    }
    for (const s of tramSections || []) {
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      const dx = p.x - s.x, dz = p.z - s.z;
      const lx = dx * c - dz * n, lz = dx * n + dz * c;
      const ex = s.hl + RADIUS, ez = s.hw + RADIUS;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
        let mx = 0, mz = 0;
        if (pz < px) mz = Math.sign(lz || 1) * pz; else mx = Math.sign(lx || 1) * px;
        p.x += mx * c + mz * n; p.z += -mx * n + mz * c;
      }
    }
    p.x = Math.max(bounds.x0, Math.min(bounds.x1, p.x));
    p.z = Math.max(bounds.z0, Math.min(bounds.z1, p.z));
  }

  return {
    pos: p,
    get heading() { return heading; },
    get speed() { return Math.hypot(vel.x, vel.z); },
    set visible(v) { body.root.visible = v; },
    teleport(x, z, h = heading) { hop = 0; vy = 0; spin = 0; spun = 0; p.set(x, 0, z); vel.set(0, 0, 0); heading = h; y = groundAt(x, z); body.root.position.set(x, y, z); body.root.rotation.y = h; },
    face(h) { heading = h; },
    setArea(a) { area = a; },
    get airborne() { return air(); },
    get body() { return body; },   // root, rig, legs, arms, hat, pom, ...
    get footY() { return y + hop; },
    get skating() { return skate > 0.5; },
    get vel() { return vel; },
    get drive() { return drive; }, set drive(f) { drive = f; },
    get seated() { return seated; }, set seated(v) { seated = v; },
    jump() { if (air() || area) return false; vy = 8.2; airT = 0; spins = 0; return true; },
    // a full turn on the spot (or in the air)
    spin() { if (area || spin > Math.PI) return false; spin += Math.PI * 2; return true; },
    knock(x, z) { vel.x += x; vel.z += z; p.x += x * 0.08; p.z += z * 0.08; },
    topple(on) { body.rig.rotation.x = on ? 1.45 : 0; },
    // wish: desired velocity on the ground plane (units per second)
    update(dt, wish, tramSections, onStep, onTrick) {
      skate += ((onIce(p.x, p.z) ? 1 : 0) - skate) * Math.min(1, dt * 6);
      // on ice you glide: you speed up slowly, carry momentum, and can go faster
      const grip = THREE.MathUtils.lerp(10, 1.3, skate), boost = 1 + skate * 0.45;
      const wx = wish.x * boost, wz = wish.z * boost;
      if (drive) drive(dt);
      else if (skate > 0.5 && !wish.x && !wish.z) { const k = Math.max(0, 1 - dt * 0.35); vel.x *= k; vel.z *= k; }
      else { vel.x += (wx - vel.x) * Math.min(1, dt * grip); vel.z += (wz - vel.z) * Math.min(1, dt * grip); }
      const before = p.clone();
      p.x += vel.x * dt; p.z += vel.z * dt;
      collide(tramSections);
      const moved = Math.hypot(p.x - before.x, p.z - before.z);
      const sp = moved / Math.max(dt, 1e-4);
      if (Math.hypot(vel.x, vel.z) > 0.3) {
        const want = Math.atan2(-vel.z, vel.x);
        let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
        heading += d * Math.min(1, dt * 12);
      }
      y += (groundAt(p.x, p.z) - y) * Math.min(1, dt * 14);
      // in the air: gravity, then land and report what you did up there
      if (air()) {
        airT += dt; vy -= 24 * dt; hop += vy * dt;
        if (hop <= 0) {
          hop = 0; vy = 0;
          onTrick?.({ kind: 'land', air: airT, spins, ice: skate > 0.5, speed: Math.hypot(vel.x, vel.z) });
          spins = 0;
        }
      }
      if (spin > 0) {
        const step = Math.min(spin, dt * 13);
        spin -= step; spun += step;
        if (spin <= 0) {
          spin = 0; spun = 0;
          if (air()) spins++;
          else onTrick?.({ kind: 'spin', ice: skate > 0.5, speed: Math.hypot(vel.x, vel.z) });
        }
      }
      // walk cycle
      // walking strides; skating is slow, wide pushes with the arms swinging across
      phase += sp * dt * THREE.MathUtils.lerp(1.25, 0.42, skate);
      const swing = Math.min(1, sp / 6) * THREE.MathUtils.lerp(0.75, 0.45, skate);
      body.legs[0].rotation.z = Math.sin(phase) * swing; body.legs[1].rotation.z = -Math.sin(phase) * swing;
      body.legs[0].rotation.x = -Math.max(0, Math.sin(phase)) * 0.35 * skate; body.legs[1].rotation.x = Math.max(0, -Math.sin(phase)) * 0.35 * skate;
      body.arms[0].rotation.z = -Math.sin(phase) * swing * 0.9; body.arms[1].rotation.z = Math.sin(phase) * swing * 0.9;
      body.rig.position.y = Math.abs(Math.sin(phase)) * 0.09 * Math.min(1, sp / 4) * (1 - skate);
      body.rig.rotation.z = -Math.min(0.12 + skate * 0.14, sp * 0.008 * (1 + skate * 1.5));
      body.root.position.set(p.x, y + hop, p.z);
      body.root.rotation.y = heading + spun;
      if (hop > 0) { body.legs[0].rotation.x = -0.5; body.legs[1].rotation.x = 0.5; body.arms[0].rotation.z = 1.2; body.arms[1].rotation.z = -1.2; }
      if (seated) {   // sitting: legs out in front, body low, mitts on the rails
        body.legs[0].rotation.set(0, 0, 1.45); body.legs[1].rotation.set(0, 0, 1.45);
        body.arms[0].rotation.z = 0.7; body.arms[1].rotation.z = 0.7;
        body.rig.position.y = -0.62; body.rig.rotation.z = 0;
      }
      // footprints
      printDist += seated ? 0 : moved;
      if (printDist > 0.9 && Math.abs(y) < 0.05 && skate < 0.5 && hop === 0) {
        printDist = 0; printSide *= -1;
        const nx = -Math.sin(heading), nz = -Math.cos(heading);
        dummy.position.set(p.x + nx * 0.2 * printSide, 0.03, p.z + nz * 0.2 * printSide);
        dummy.rotation.set(0, heading, 0); dummy.updateMatrix();
        prints.setMatrixAt(printI, dummy.matrix); printAge[printI] = 0;
        printI = (printI + 1) % PRINTS;
        prints.instanceMatrix.needsUpdate = true;
        onStep?.();
      }
      for (let i = 0; i < PRINTS; i++) {
        if (printAge[i] > 30) continue;
        printAge[i] += dt;
        prints.setColorAt(i, printCol.copy(PRINT).lerp(SNOW, Math.min(1, printAge[i] / 30)));
      }
      prints.instanceColor.needsUpdate = true;
    },
  };
}
