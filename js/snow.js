import * as THREE from 'three';
import { trackDist } from './world.js';

// Snow to play with: roll balls into snowmen, and ride a toboggan down into the valley.

const MAX_STACKS = 6, R0 = 0.3, R_MAX = 1.6, GROW = 0.05;
const STORE = 'jc-snowmen';

const mat = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true, ...o });
function mesh(geo, m, cast = true) { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = true; return x; }

const SNOW = mat(0xF4F8FB), COAL = mat(0x1C1E21), CARROT = mat(0xE8772E), STICK = mat(0x5A3E2B);
const ballGeo = new THREE.IcosahedronGeometry(1, 2);

function toboggan() {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  g.rotation.order = 'YXZ';
  const RED = mat(0xC23B2E), DARK = mat(0x8E2A20), ROPE = mat(0xE9D9B0);
  // slats along the deck, forward is +x
  for (const z of [-0.33, -0.11, 0.11, 0.33]) {
    const s = mesh(new THREE.BoxGeometry(2.3, 0.07, 0.2), RED); s.position.set(-0.1, 0.14, z); inner.add(s);
    // the curl at the front, in a few short pieces
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) / 4 * Math.PI;
      const c = mesh(new THREE.BoxGeometry(0.2, 0.07, 0.2), RED);
      c.position.set(1.05 + Math.sin(a) * 0.3, 0.44 - Math.cos(a) * 0.3, z); c.rotation.z = a; inner.add(c);
    }
  }
  for (const x of [-0.9, 0, 0.75]) { const b = mesh(new THREE.BoxGeometry(0.1, 0.06, 0.86), DARK); b.position.set(x, 0.08, 0); inner.add(b); }
  for (const z of [-0.47, 0.47]) { const r = mesh(new THREE.BoxGeometry(1.9, 0.08, 0.06), DARK); r.position.set(-0.15, 0.3, z); inner.add(r);
    for (const x of [-0.9, 0.6]) { const p = mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), DARK); p.position.set(x, 0.22, z); inner.add(p); } }
  const rope = mesh(new THREE.TorusGeometry(0.32, 0.025, 4, 12, Math.PI), ROPE); rope.position.set(1.1, 0.6, 0); rope.rotation.y = Math.PI / 2; inner.add(rope);
  return g;
}

export function buildSnow(ctx) {
  const { scene, world, player, sound, say, keys } = ctx;
  const groundY = (x, z) => world.riverAt(x, z).y;
  const canRoll = (x, z) => !world.riverAt(x, z).ice && trackDist(x, z) > 3.6;

  /* ---------- snowmen ---------- */
  const stacks = [];   // { x, z, y0, balls: [{ r, m, y }], circle, deco }
  function removeStack(s) {
    s.balls.forEach((b) => scene.remove(b.m)); if (s.deco) scene.remove(s.deco);
    const i = world.circles.indexOf(s.circle); if (i >= 0) world.circles.splice(i, 1);
    stacks.splice(stacks.indexOf(s), 1);
  }
  function ballMesh(r) { const m = mesh(ballGeo, SNOW); m.scale.setScalar(r); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m); return m; }
  function newStack(x, z, r) {
    if (stacks.length >= MAX_STACKS) removeStack(stacks[0]);
    const y0 = groundY(x, z), m = ballMesh(r), y = y0 + r * 0.85;
    m.position.set(x, y, z);
    const s = { x, z, y0, balls: [{ r, m, y }], circle: { x, z, r: r * 0.9 }, deco: null };
    world.circles.push(s.circle); stacks.push(s);
    return s;
  }
  function addBall(s, r) {
    const top = s.balls[s.balls.length - 1], m = ballMesh(r), y = top.y + top.r * 0.8 + r * 0.8;
    m.position.set(s.x, y, s.z); s.balls.push({ r, m, y });
    if (s.deco) { scene.remove(s.deco); s.deco = null; }
    if (s.balls.length >= 2) dress(s, s.balls.length === 2 ? undefined : s.h);
  }
  // a fourth ball is too much: the snowman collapses into a heap of snow
  const piles = [], chunks = [];
  function crumble(s, r) {
    const vol = s.balls.reduce((a, b) => a + b.r ** 3, r ** 3), R = Math.cbrt(vol) * 1.15;
    const top = s.balls[s.balls.length - 1], fromY = top.y + top.r;
    for (const b of [...s.balls, { r, y: fromY }]) for (let i = 0; i < 4; i++) {
      const m = mesh(ballGeo, SNOW), a = Math.random() * 6.28, sp = 1.5 + Math.random() * 2.5;
      m.scale.setScalar(b.r * (0.3 + Math.random() * 0.25)); m.position.set(s.x, b.y, s.z); scene.add(m);
      chunks.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1 + Math.random() * 3, life: 0.9 + Math.random() * 0.4 });
    }
    const x = s.x, z = s.z, y0 = s.y0;
    removeStack(s); persist();
    const pile = new THREE.Group(); pile.position.set(x, y0, z);
    const heap = mesh(ballGeo, SNOW); heap.scale.set(R * 1.5, R * 0.5, R * 1.35); heap.rotation.y = Math.random() * 6; pile.add(heap);
    for (let i = 0; i < 6; i++) {
      const c = mesh(ballGeo, SNOW), a = i * 1.05 + Math.random() * 0.5, d = R * (1.1 + Math.random() * 0.5);
      c.scale.setScalar(R * (0.2 + Math.random() * 0.2)); c.position.set(Math.cos(a) * d, R * 0.05, Math.sin(a) * d); pile.add(c);
    }
    pile.scale.set(1, 0.01, 1); scene.add(pile);
    piles.push({ g: pile, t: 0 }); if (piles.length > 6) scene.remove(piles.shift().g);
    sound.step();
  }
  function updatePiles(dt) {
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i]; c.life -= dt; c.vy -= 14 * dt;
      c.m.position.x += c.vx * dt; c.m.position.z += c.vz * dt; c.m.position.y += c.vy * dt;
      const g = groundY(c.m.position.x, c.m.position.z) + c.m.scale.x * 0.6;
      if (c.m.position.y < g) { c.m.position.y = g; c.vx *= 0.5; c.vz *= 0.5; c.vy = 0; }
      if (c.life <= 0) { scene.remove(c.m); chunks.splice(i, 1); }
    }
    for (const p of piles) if (p.t < 1) { p.t = Math.min(1, p.t + dt * 2.2); p.g.scale.y = 1 - (1 - p.t) ** 3; }
  }
  // coal eyes, a carrot nose, stick arms, and buttons, facing h
  function dress(s, h = player.heading + Math.PI) {
    const d = new THREE.Group(); d.position.set(s.x, 0, s.z); d.rotation.y = h; s.h = h;
    const mid = s.balls[s.balls.length - 2], head = s.balls[s.balls.length - 1];
    for (const z of [-0.33, 0.33]) { const e = mesh(new THREE.IcosahedronGeometry(0.09 * head.r / 0.6, 0), COAL); e.position.set(head.r * 0.88, head.y + head.r * 0.25, z * head.r); d.add(e); }
    const nose = mesh(new THREE.ConeGeometry(0.08 * head.r / 0.5, head.r * 0.9, 6).rotateZ(-Math.PI / 2), CARROT); nose.position.set(head.r * 1.3, head.y, 0); d.add(nose);
    for (const k of [-0.3, 0, 0.3]) { const b = mesh(new THREE.IcosahedronGeometry(0.07 * mid.r, 0), COAL); b.position.set(mid.r * Math.cos(k) * 0.98, mid.y + Math.sin(k) * mid.r, 0); d.add(b); }
    for (const side of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(0, mid.y + mid.r * 0.3, side * mid.r * 0.85); arm.rotation.x = side * 1.0; d.add(arm);
      const stick = mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.6 * mid.r), STICK); stick.position.y = 0.8 * mid.r; arm.add(stick);
      const twig = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.5 * mid.r), STICK); twig.position.set(0, 1.25 * mid.r, 0); twig.rotation.z = 0.7; twig.translateY(0.2 * mid.r); arm.add(twig);
    }
    scene.add(d); s.deco = d;
  }
  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify(stacks.filter((s) => s.balls.length >= 2).map((s) => ({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), r: s.balls.map((b) => +b.r.toFixed(2)), h: +(s.h || 0).toFixed(2) })))); } catch {}
  }
  try {
    for (const q of JSON.parse(localStorage.getItem(STORE) || '[]').slice(-MAX_STACKS)) {
      if (!(q && Array.isArray(q.r) && (q.r.length === 2 || q.r.length === 3) && isFinite(q.x) && isFinite(q.z))) continue;
      const s = newStack(q.x, q.z, q.r[0]); for (let i = 1; i < q.r.length; i++) addBallQuiet(s, q.r[i], i === q.r.length - 1 ? q.h : undefined);
    }
  } catch {}
  function addBallQuiet(s, r, h) {
    const top = s.balls[s.balls.length - 1], m = ballMesh(r), y = top.y + top.r * 0.8 + r * 0.8;
    m.position.set(s.x, y, s.z); s.balls.push({ r, m, y });
    if (s.balls.length === 2 && h === undefined) return;
    if (s.deco) { scene.remove(s.deco); s.deco = null; }
    if (h !== undefined) dress(s, h);
  }

  /* ---------- rolling ---------- */
  let roll = null;   // { m, r, x, z }
  const axis = new THREE.Vector3();
  const fwd = () => ({ x: Math.cos(player.heading), z: -Math.sin(player.heading) });
  function startRoll() {
    const f = fwd(), x = player.pos.x + f.x * (0.9 + R0), z = player.pos.z + f.z * (0.9 + R0);
    if (!canRoll(player.pos.x, player.pos.z) || !canRoll(x, z)) { say('Not here', 'Find some deep snow, off the ice and the track'); return; }
    roll = { m: ballMesh(R0), r: R0, x, z };
    roll.m.position.set(x, groundY(x, z) + R0, z);
    sound.step();
  }
  function release() {
    if (!roll) return;
    const { m, r, x, z } = roll; roll = null; scene.remove(m);
    if (!canRoll(x, z)) { say('It crumbles', 'Snowballs need snow under them'); return; }
    // stack on a bigger ball in reach
    let best = null, bd = Infinity;
    for (const s of stacks) {
      const top = s.balls[s.balls.length - 1], d = Math.hypot(s.x - x, s.z - z);
      const ok = s.balls.length === 3 ? d < Math.max(top.r, s.balls[0].r) + 1.3 : r < top.r * 0.97 && d < top.r + 1.3;
      if (ok && d < bd) { best = s; bd = d; }
    }
    if (best) {
      if (best.balls.length === 3) { crumble(best, r); say('It crumbled', 'Three balls is as tall as a snowman gets'); return; }
      addBall(best, r); sound.good(); persist();
      if (best.balls.length === 2) say('Snowman built', 'Stack one more, smaller, to make him taller');
      else say('A tall snowman', 'He will still be here next time');
      return;
    }
    // too close to another one to stand on its own? nudge it out
    for (const s of stacks) if (Math.hypot(s.x - x, s.z - z) < s.balls[0].r + r) { say('Too big to stack', 'Roll a smaller ball for the top'); }
    newStack(x, z, r); sound.step();
    if (r > 0.7) say('A big snowball', 'Roll a smaller one and let go beside it to stack');
  }
  function updateRoll(dt) {
    if (!roll) return;
    const f = fwd(), want = 0.9 + roll.r;
    const nx = player.pos.x + f.x * want, nz = player.pos.z + f.z * want;
    const dx = nx - roll.x, dz = nz - roll.z, dist = Math.hypot(dx, dz);
    roll.x = nx; roll.z = nz;
    if (dist > 1e-4 && dist < 3) {
      if (canRoll(nx, nz) && roll.r < R_MAX) roll.r = Math.min(R_MAX, roll.r + dist * GROW * (1 - roll.r / (R_MAX * 1.6)));
      axis.set(dz, 0, -dx).normalize();
      roll.m.rotateOnWorldAxis(axis, dist / roll.r);
    }
    roll.m.scale.setScalar(roll.r);
    roll.m.position.set(nx, groundY(nx, nz) + roll.r * 0.92, nz);
  }

  /* ---------- the toboggan ---------- */
  const sled = toboggan(); scene.add(sled);
  const S = { x: 0, z: 0, h: 0, circle: null };
  {
    const R = world.river, b = world.bridge, B = world.bounds;
    let bi = 0, bd = Infinity;
    R.forEach((q, i) => { const d = (q.x - b.x) ** 2 + (q.z - b.z) ** 2; if (d < bd) { bd = d; bi = i; } });
    const tries = [];
    for (let k = 14; k < 70; k++) for (const dir of [1, -1]) for (const side of [1, -1]) tries.push([bi + dir * k, side]);
    let pick = null, score = Infinity;
    for (const [i, side] of tries) {
      const q = R[i]; if (!q) continue;
      const x = q.x + q.nx * side * (q.w + 10), z = q.z + q.nz * side * (q.w + 10);
      if (x < B.x0 + 6 || x > B.x1 - 6 || z < B.z0 + 6 || z > B.z1 - 6 || trackDist(x, z) < 10) continue;
      if (world.boxes.some((o) => x > o.x0 - 3 && x < o.x1 + 3 && z > o.z0 - 3 && z < o.z1 + 3)) continue;
      if (world.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.5)) continue;
      const sc = Math.abs(Math.hypot(x - b.x, z - b.z) - 32);
      if (sc < score) { score = sc; pick = { x, z, h: Math.atan2(q.nz * side, -q.nx * side) }; }
    }
    pick = pick || { x: b.x + 20, z: b.z, h: 0 };
    Object.assign(S, pick);
  }
  function park() {
    S.circle = { x: S.x, z: S.z, r: 0.9 }; world.circles.push(S.circle);
    sled.position.set(S.x, groundY(S.x, S.z), S.z); sled.rotation.set(0, S.h, 0);
  }
  park();

  let sledding = false, wheeT = 0, wasFast = false;
  const prev = new THREE.Vector3();
  const slopeAt = (x, z, h = 0.6) => ({ gx: (groundY(x + h, z) - groundY(x - h, z)) / (2 * h), gz: (groundY(x, z + h) - groundY(x, z - h)) / (2 * h) });
  function drive(dt) {
    const p = player.pos, v = player.vel;
    const { gx, gz } = slopeAt(p.x, p.z), ice = world.riverAt(p.x, p.z).ice;
    v.x -= gx * 26 * dt; v.z -= gz * 26 * dt;
    let sp = Math.hypot(v.x, v.z);
    const turn = (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0);
    let h = sp > 0.3 ? Math.atan2(-v.z, v.x) : S.h;
    if (turn) {
      h += turn * dt * (sp > 0.3 ? 1.7 : 2.4);
      if (sp > 0.3) { v.x = Math.cos(h) * sp; v.z = -Math.sin(h) * sp; } else player.face(h);
    }
    S.h = h;
    if (keys.has('f') && sp < 4) { v.x += Math.cos(h) * 5 * dt; v.z -= Math.sin(h) * 5 * dt; }
    // friction: next to none on the ice, a little in the snow, more if you dig your heels in
    const mu = (ice ? 0.06 : 0.35) + (keys.has('b') ? 2.2 : 0);
    sp = Math.hypot(v.x, v.z);
    const k = Math.max(0, sp - (ice ? 0.05 : 0.5) * dt) * Math.max(0, 1 - mu * dt) / Math.max(sp, 1e-6);
    v.x *= Math.min(1, k); v.z *= Math.min(1, k);
    if (sp > 22) { v.x *= 22 / sp; v.z *= 22 / sp; }
  }
  function getOn() {
    if (sledding || roll) return;
    sledding = true;
    const i = world.circles.indexOf(S.circle); if (i >= 0) world.circles.splice(i, 1);
    player.teleport(S.x, S.z, S.h);
    player.seated = true; player.drive = drive;
    player.vel.set(Math.cos(S.h) * 3, 0, -Math.sin(S.h) * 3);
    prev.copy(player.pos);
    sound.tone(330, 0.1, 'triangle', 0.08);
  }
  function getOff() {
    if (!sledding) return;
    sledding = false; player.drive = null; player.seated = false;
    S.x = player.pos.x; S.z = player.pos.z;
    park();
    const rx = Math.sin(S.h), rz = Math.cos(S.h);   // to the sled's right
    player.teleport(S.x + rx * 2.1, S.z + rz * 2.1, S.h);
  }
  function whee() {
    for (let i = 0; i < 6; i++) sound.tone(500 + i * 120, 0.09, 'sine', 0.07, i * 0.05);
    sound.tone(1200, 0.25, 'sine', 0.06, 0.3);
  }

  // snow spray thrown up behind the sled
  const N = 90, sprayPos = new Float32Array(N * 3), sprayVel = new Float32Array(N * 3), life = new Float32Array(N);
  const sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85, depthWrite: false }));
  spray.frustumCulled = false; scene.add(spray);
  for (let i = 0; i < N; i++) sprayPos[i * 3 + 1] = -99;
  let sprayI = 0, sprayAcc = 0;
  function updateSpray(dt, sp) {
    if (sledding && sp > 4) {
      sprayAcc += dt * sp * 4;
      const p = player.pos, h = S.h, y = player.footY;
      while (sprayAcc > 1) {
        sprayAcc--;
        const j = sprayI; sprayI = (sprayI + 1) % N;
        const side = Math.random() < 0.5 ? -1 : 1;
        sprayPos.set([p.x - Math.cos(h) * 1.1 + Math.sin(h) * 0.5 * side, y + 0.1, p.z + Math.sin(h) * 1.1 + Math.cos(h) * 0.5 * side], j * 3);
        sprayVel.set([-Math.cos(h) * sp * 0.25 + Math.sin(h) * side * 2 + (Math.random() - 0.5) * 2, 2 + Math.random() * 3, Math.sin(h) * sp * 0.25 + Math.cos(h) * side * 2 + (Math.random() - 0.5) * 2], j * 3);
        life[j] = 0.7;
      }
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { sprayPos[i * 3 + 1] = -99; continue; }
      sprayVel[i * 3 + 1] -= 12 * dt;
      for (let a = 0; a < 3; a++) sprayPos[i * 3 + a] += sprayVel[i * 3 + a] * dt;
    }
    sprayGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- a hint, once ---------- */
  let hintT = 0, hinted = false;
  try { hinted = !!localStorage.getItem('jc-snow-hint'); } catch {}

  let lastKey = 0;
  const api = {
    update(t, dt, state) {
      if ((state.riding || state.dead) && sledding) getOff();
      if ((state.riding || state.dead) && roll) { scene.remove(roll.m); roll = null; }
      updateRoll(dt);
      let sp = 0;
      if (sledding) {
        const p = player.pos, v = player.vel;
        // if something stopped us (a wall, a goose's circle), lose that speed
        const ax = (p.x - prev.x) / Math.max(dt, 1e-4), az = (p.z - prev.z) / Math.max(dt, 1e-4);
        if (Math.hypot(ax, az) < Math.hypot(v.x, v.z) * 0.6) { v.x = v.x * 0.5 + ax * 0.5; v.z = v.z * 0.5 + az * 0.5; }
        prev.copy(p);
        sp = Math.hypot(v.x, v.z);
        const f = { x: Math.cos(S.h), z: -Math.sin(S.h) };
        const pitch = Math.atan((groundY(p.x + f.x * 0.8, p.z + f.z * 0.8) - groundY(p.x - f.x * 0.8, p.z - f.z * 0.8)) / 1.6);
        sled.position.set(p.x, player.footY, p.z);
        sled.rotation.set(0, S.h, pitch);
        wheeT -= dt;
        if (sp > 9 && !wasFast && wheeT <= 0) { whee(); wheeT = 5; }
        wasFast = sp > 9;
      }
      updateSpray(dt, sp); updatePiles(dt);
      if (!hinted && !state.riding) {
        hintT += dt;
        if (hintT > 14) { hinted = true; say('Fresh snow', 'R rolls a snowball. G rides the toboggan by the river.'); try { localStorage.setItem('jc-snow-hint', '1'); } catch {} }
      }
    },
    prompt() {
      if (sledding) return { key: 'sled-off', title: 'Toboggan: steer with left and right', actions: [{ label: 'Get off', run: getOff }] };
      if (roll) return { key: 'roll', title: `Rolling a snowball (R to let go)`, actions: [{ label: 'Let go', run: release }] };
      if (Math.hypot(player.pos.x - S.x, player.pos.z - S.z) < 3.4) return { key: 'sled', title: 'Toboggan', actions: [{ label: 'Ride the toboggan', run: getOn }] };
      return null;
    },
    key(k) {
      if (k !== 'r' && k !== 'g') return false;
      const now = performance.now(); if (now - lastKey < 250) return true; lastKey = now;
      if (k === 'r') { if (sledding) return true; if (roll) release(); else startRoll(); return true; }
      if (sledding) getOff();
      else if (Math.hypot(player.pos.x - S.x, player.pos.z - S.z) < 4) getOn();
      else say('The toboggan', 'It waits at the top of the river bank, near the bridge');
      return true;
    },
    // for tests
    get sledding() { return sledding; }, get rolling() { return roll; }, stacks, sledAt: S,
    getOn, getOff, startRoll, release,
  };
  if (typeof window !== "undefined") window.__snow = api;
  return api;
}
