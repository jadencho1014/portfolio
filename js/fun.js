// Things to do between stations: pond hockey, snowballs, coffee, skate tricks, departure boards.
import * as THREE from 'three';
import { stations } from './content.js';
import { sound } from './sound.js';

const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const shadow = (o) => { o.castShadow = true; o.receiveShadow = true; return o; };

export function buildFun({ scene, world, player, tr, stops, onCoffee }) {
  /* ---------- the score popup ---------- */
  const pop = document.createElement('div');
  pop.className = 'pop'; pop.setAttribute('role', 'status'); pop.setAttribute('aria-live', 'polite');
  pop.innerHTML = '<b></b><span></span>';
  document.body.appendChild(pop);
  let popT = 0;
  function say(big, small = '') {
    pop.firstChild.textContent = big; pop.lastChild.textContent = small;
    pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on');
    clearTimeout(popT); popT = setTimeout(() => pop.classList.remove('on'), 2200);
  }

  /* ---------- skate tricks ---------- */
  let best = 0;
  try { best = +localStorage.getItem('jc-trick') || 0; } catch {}
  function trick(e) {
    if (!e.ice) return;
    let score = 0, name = '';
    if (e.kind === 'land') {
      if (e.air < 0.3) return;
      score = 50 + e.spins * 150 + Math.round(e.speed * 5);
      name = e.spins ? `${e.spins * 360} spin` : 'Ice hop';
    } else {
      score = 40 + Math.round(e.speed * 4);
      name = 'Pirouette';
    }
    const isBest = score > best;
    if (isBest) { best = score; try { localStorage.setItem('jc-trick', String(best)); } catch {} }
    sound.good();
    say(`${name} +${score}`, isBest ? 'New best' : `Best ${best}`);
  }

  /* ---------- pond hockey ---------- */
  const R = world.rink;
  const puck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 16), m(0x15181B, { roughness: 0.5 })));
  const pk = { s: 0, o: 0, vs: 0, vo: 0, wait: 0 };
  let goals = 0;
  const NET = 13, MOUTH = 1.25, LONG = 24;
  const toWorld = (s, o, out) => out.set(R.x + R.tx * s + R.nx * o, R.y, R.z + R.tz * s + R.nz * o);
  if (R) {
    scene.add(puck);
    for (const dir of [1, -1]) {
      const net = new THREE.Group();
      const red = m(0xC8102E), white = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
      for (const z of [-MOUTH, MOUTH]) { const p = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), red)); p.position.set(0, 0.6, z); net.add(p); }
      const bar = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, MOUTH * 2, 8).rotateX(Math.PI / 2), red)); bar.position.y = 1.2; net.add(bar);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH * 2, 1.2).rotateY(Math.PI / 2), white); back.position.set(1.1, 0.6, 0); net.add(back);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.1, MOUTH * 2).rotateX(-Math.PI / 2), white); top.position.set(0.55, 1.2, 0); net.add(top);
      for (const z of [-MOUTH, MOUTH]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), white); side.position.set(0.55, 0.6, z); net.add(side); }
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, R.w * 2 - 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xC8102E, transparent: true, opacity: 0.6, depthWrite: false }));
      line.position.set(0, 0.03, 0); net.add(line);
      const blue = line.clone(); blue.material = new THREE.MeshBasicMaterial({ color: 0x2E5AAC, transparent: true, opacity: 0.5, depthWrite: false }); blue.position.x = -NET * 0.55; net.add(blue);
      const p = toWorld(dir * NET, 0, new THREE.Vector3());
      net.position.set(p.x, R.y + 0.01, p.z);
      net.rotation.y = Math.atan2(-R.tz * dir, R.tx * dir);
      scene.add(net);
      const c = toWorld(dir * (NET + 0.6), 0, new THREE.Vector3());
      world.circles.push({ x: c.x, z: c.z, r: 1.1 });
    }
    const centreDot = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2E5AAC, transparent: true, opacity: 0.5, depthWrite: false }));
    toWorld(0, 0, centreDot.position).y += 0.03; scene.add(centreDot);
  }
  /* the goalie: a goose in the crease of the +s net, sliding to cover the puck */
  const GS = NET - 0.55, GREACH = 0.55, GSPEED = 4, GMAX = MOUTH - 0.3;
  const gk = { o: 0, v: 0, flap: 0, nap: 0, napCool: 4, step: 0 };
  const goalie = new THREE.Group(), gBody = new THREE.Group(), wings = [];
  if (R) {
    const brown = m(0x7D6F60), black = m(0x1A1D20), white = m(0xF2F4F5), legM = m(0x2A2A2A);
    const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6).scale(1.25, 0.72, 0.75), brown)); body.position.y = 0.75; gBody.add(body);
    const tail = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 5).rotateZ(Math.PI / 2), white)); tail.position.set(-0.85, 0.8, 0); gBody.add(tail);
    const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.0, 5), black)); neck.position.set(0.62, 1.28, 0); neck.rotation.z = -0.35; gBody.add(neck);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5).scale(1.3, 1, 1), black)); head.position.set(0.86, 1.78, 0); gBody.add(head);
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.3), white); chin.position.set(0.86, 1.72, 0); gBody.add(chin);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 4).rotateZ(-Math.PI / 2), m(0xE08A2E)); beak.position.set(1.12, 1.76, 0); gBody.add(beak);
    for (const z of [-1, 1]) {
      // wings hinge at the back; they flap on a save
      const w = new THREE.Group(); w.position.set(0.1, 0.95, z * 0.42);
      const blade = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.36), brown)); blade.position.set(-0.15, 0, z * 0.16); w.add(blade);
      gBody.add(w); wings.push({ w, z });
    }
    for (const z of [-0.18, 0.18]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 4), legM); l.position.set(0.05, 0.25, z); goalie.add(l); }
    goalie.add(gBody);
    goalie.scale.setScalar(0.95);
    goalie.rotation.y = Math.atan2(R.tz, -R.tx);   // facing back up the rink
    scene.add(goalie);
  }
  function goalieUpdate(dt) {
    // tracks the puck, but only so fast, and now and then gets distracted
    gk.napCool -= dt; gk.nap -= dt;
    if (gk.napCool <= 0) { gk.napCool = 5 + Math.random() * 6; if (Math.random() < 0.35) gk.nap = 0.5 + Math.random() * 0.5; }
    let want = pk.wait > 0 ? 0 : pk.o;
    if (pk.vs > 2 && pk.s < GS) want = pk.o + pk.vo * Math.min(0.5, (GS - pk.s) / pk.vs) * 0.6;   // reads the shot a little
    want = Math.max(-GMAX, Math.min(GMAX, want));
    const sp = gk.nap > 0 ? 0.6 : GSPEED;
    const d = want - gk.o, mv = Math.sign(d) * Math.min(Math.abs(d), sp * dt);
    gk.o += mv; gk.v = mv / Math.max(dt, 1e-4);
    const moving = Math.abs(gk.v) > 0.3;
    gk.step += dt * (moving ? 14 : 0);
    gk.flap = Math.max(0, gk.flap - dt);
    toWorld(GS, gk.o, goalie.position);
    gBody.rotation.x = moving ? Math.sin(gk.step) * 0.16 : gBody.rotation.x * 0.85;
    gBody.position.y = moving ? Math.abs(Math.sin(gk.step)) * 0.08 : 0;
    gBody.rotation.y = gk.nap > 0 ? Math.sin(gk.nap * 6) * 0.5 : 0;   // looking around, not at the puck
    const f = gk.flap > 0 ? Math.sin(gk.flap * 28) * 0.9 + 0.6 : 0;
    for (const { w, z } of wings) w.rotation.x = z * f;
  }

  /* a 60 s match against the goalie */
  const chip = document.createElement('div');
  chip.className = 'hk-chip'; chip.setAttribute('role', 'status'); chip.hidden = true;
  document.body.appendChild(chip);
  const css = document.createElement('style');
  css.textContent = `.hk-chip{position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:4;pointer-events:none;
background:var(--sign,#22272B);color:#fff;font:700 15px/1 Overpass,system-ui,sans-serif;padding:8px 14px 7px;border-radius:999px;
box-shadow:0 4px 16px rgb(0 0 0/.18);font-variant-numeric:tabular-nums;white-space:nowrap}.hk-chip[hidden]{display:none}
.hk-chip.hot{background:#C8102E}`;
  document.head.appendChild(css);
  const MATCH = 60;
  const match = { on: false, t: 0, goals: 0, last: '' };
  let hockeyBest = 0;
  try { hockeyBest = +localStorage.getItem('jc-hockey') || 0; } catch {}
  function resetPuck() { pk.s = 0; pk.o = 0; pk.vs = 0; pk.vo = 0; pk.wait = 0; }
  function startMatch() {
    if (!R || match.on) return;
    match.on = true; match.t = MATCH; match.goals = 0; match.last = '';
    resetPuck(); gk.o = 0; gk.nap = 0;
    sound.chime();
    say('Face-off', 'Beat the goose. 60 seconds.');
    drawChip();
  }
  function endMatch(early) {
    if (!match.on) return;
    match.on = false; chip.hidden = true;
    if (early) { say('Match abandoned', 'You left the ice'); return; }
    const isBest = match.goals > hockeyBest;
    if (isBest) { hockeyBest = match.goals; try { localStorage.setItem('jc-hockey', String(hockeyBest)); } catch {} }
    sound.good();
    say('Full time', `${match.goals} ${match.goals === 1 ? 'goal' : 'goals'} · ${isBest ? 'New best' : `Best ${hockeyBest}`}`);
  }
  function drawChip() {
    const s = Math.max(0, Math.ceil(match.t));
    const txt = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · Goals ${match.goals}`;
    chip.hidden = false;
    chip.classList.toggle('hot', s <= 10);
    if (txt !== match.last) { chip.textContent = txt; match.last = txt; }
  }
  const rinkCoords = () => {
    const px = player.pos.x - R.x, pz = player.pos.z - R.z;
    return [px * R.tx + pz * R.tz, px * R.nx + pz * R.nz];
  };
  const onRink = () => { if (!R) return false; const [s, o] = rinkCoords(); return Math.abs(s) < 22 && Math.abs(o) < R.w; };

  function scored(dir) {
    pk.wait = 1.6; pk.vs *= 0.15; pk.vo = 0;
    pk.s = dir * (NET + 0.6);
    sound.good(); sound.good();
    if (match.on) {
      if (dir > 0) { match.goals++; say('Goal!', `${match.goals} in this match`); drawChip(); }
      else say('Wrong net', 'Only the goose\u2019s net counts');
      return;
    }
    goals++;
    say('Goal!', goals === 1 ? '1 goal' : `${goals} goals`);
  }

  function hockey(dt) {
    if (!R) return;
    const [ps, po] = rinkCoords();
    if (match.on) {
      match.t -= dt;
      if (Math.hypot(ps, po) > 30) endMatch(true);
      else if (match.t <= 0) endMatch(false);
      else drawChip();
    }
    if (pk.wait > 0) {
      pk.wait -= dt;
      if (pk.wait <= 0) resetPuck();
    } else if (Math.abs(ps) < 40 && Math.abs(po) < R.w + 12) {
      // your skates carry the puck: touch it and it goes where you're going, a bit faster (more if you're flying)
      const ds = pk.s - ps, dO = pk.o - po, d = Math.hypot(ds, dO);
      if (d < 1.05 && !player.airborne) {
        const v = player.vel, vs = v.x * R.tx + v.z * R.tz, vo = v.x * R.nx + v.z * R.nz;
        const ns = d ? ds / d : 1, no = d ? dO / d : 0;
        const k = 1.25 + Math.min(0.35, Math.max(0, Math.hypot(vs, vo) - 7) * 0.06);
        pk.s = ps + ns * 1.05; pk.o = po + no * 1.05;
        pk.vs = vs * k + ns * 2.5; pk.vo = vo * k + no * 2.5;
      }
      const f = Math.exp(-dt * 0.45);
      pk.vs *= f; pk.vo *= f;
      const s0 = pk.s;
      pk.s += pk.vs * dt; pk.o += pk.vo * dt;
      const ow = R.w - 0.45;
      if (Math.abs(pk.o) > ow) { pk.o = Math.sign(pk.o) * ow; pk.vo *= -0.7; }
      if (Math.abs(pk.s) > LONG) { pk.s = Math.sign(pk.s) * LONG; pk.vs *= -0.7; }
      // the goalie, standing just in front of the +s goal line
      if (s0 <= GS && pk.s > GS && Math.abs(pk.o) < MOUTH + 0.3 && Math.abs(pk.o - gk.o) < GREACH) {
        pk.s = GS - 0.05; pk.vs = -Math.max(3, Math.abs(pk.vs) * 0.55); pk.vo = (Math.random() - 0.5) * 6 + gk.v * 0.3;
        gk.flap = 0.7; sound.honk();
        say('Saved!', 'The goose is unimpressed');
      // over the goal line, between the posts
      } else if (Math.abs(s0) <= NET && Math.abs(pk.s) > NET) {
        if (Math.abs(pk.o) < MOUTH - 0.2) scored(Math.sign(pk.s));
        else if (Math.abs(pk.o) < MOUTH + 0.3) { pk.s = s0; pk.vs *= -0.6; }   // off the post
      } else if (Math.abs(pk.s) > NET && Math.abs(pk.s) < NET + 1.2 && Math.abs(pk.o) < MOUTH + 0.3) {
        // behind the goal line the net's frame is solid
        pk.s = Math.sign(pk.s) * NET + Math.sign(pk.s) * (pk.wait > 0 ? 0.6 : 1.25); pk.vs *= -0.5;
      }
    }
    toWorld(pk.s, pk.o, puck.position).y += 0.08;
    goalieUpdate(dt);
  }

  /* ---------- snowballs ---------- */
  const ballGeo = new THREE.SphereGeometry(0.26, 10, 8), ballMat = m(0xffffff, { roughness: 0.9 });
  const balls = [], poofs = [];
  for (let i = 0; i < 8; i++) {
    const b = shadow(new THREE.Mesh(ballGeo, ballMat)); b.visible = false; scene.add(b);
    balls.push({ b, v: new THREE.Vector3(), live: false });
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    p.visible = false; scene.add(p); poofs.push({ p, t: 1 });
  }
  let ballI = 0, poofI = 0, throwCool = 0;
  const groundY = (x, z) => (world.riverAt ? world.riverAt(x, z).y : 0);
  function poof(at) {
    const q = poofs[poofI++ % poofs.length]; q.t = 0; q.p.position.copy(at); q.p.visible = true;
  }
  function throwBall() {
    if (throwCool > 0) return false;
    throwCool = 0.35;
    const q = balls[ballI++ % balls.length];
    const from = q.b.position.set(player.pos.x, player.footY + 1.6, player.pos.z);
    // aim at the nearest goose in range, chasing ones first; otherwise throw where you face
    let target = null, bd = 30;
    for (const g of world.geese.list()) {
      const d = Math.hypot(g.p.x - from.x, g.p.z - from.z) - (g.hunting ? 8 : 0);
      if (d < bd && !g.spooked) { bd = d; target = g.p; }
    }
    if (target) {
      const dx = target.x - from.x, dz = target.z - from.z, d = Math.hypot(dx, dz), T = Math.max(0.25, d / 24);
      q.v.set(dx / T, (target.y + 1 - from.y) / T + 0.5 * 22 * T, dz / T);
      player.face(Math.atan2(-dz, dx));
    } else {
      const h = player.heading;
      q.v.set(Math.cos(h) * 22, 6, -Math.sin(h) * 22);
    }
    q.v.x += player.vel.x * 0.5; q.v.z += player.vel.z * 0.5;
    q.live = true; q.b.visible = true;
    sound.tone(520, 0.1, 'triangle', 0.06); sound.tone(380, 0.12, 'triangle', 0.05, 0.05);
    return true;
  }
  function snowballs(dt) {
    throwCool -= dt;
    for (const q of balls) {
      if (!q.live) continue;
      q.v.y -= 22 * dt;
      q.b.position.addScaledVector(q.v, dt);
      const p = q.b.position;
      let hit = false;
      for (const g of world.geese.list()) if (Math.abs(p.y - g.p.y - 1) < 1.6 && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 1.4) { hit = true; break; }
      if (hit && world.geese.scare(p.x, p.z, 1.6)) { sound.honk(); say('Bonk', 'The goose runs home'); }
      if (hit || p.y < groundY(p.x, p.z) + 0.1 || p.y < -20) { q.live = false; q.b.visible = false; poof(p); sound.step(); }
    }
    for (const q of poofs) {
      if (q.t >= 1) continue;
      q.t += dt * 3.5;
      q.p.scale.setScalar(0.4 + q.t * 1.6);
      q.p.material.opacity = 0.85 * (1 - Math.min(1, q.t));
      if (q.t >= 1) q.p.visible = false;
    }
  }

  /* ---------- the coffee stand, by the London platform ---------- */
  const ci = Math.max(0, stations.findIndex((s) => s.id === 'infotech'));
  const sg = world.stationGroups[ci];
  const kiosk = new THREE.Group();
  {
    const wood = m(0x8A5A3C), cream = m(0xF1E6D2), awn = m(0xC8102E);
    const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 2.2), wood)); body.position.y = 1.1; kiosk.add(body);
    const counter = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.18, 0.7), cream)); counter.position.set(0, 1.5, 1.3); kiosk.add(counter);
    const window_ = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), new THREE.MeshStandardMaterial({ color: 0x2B2420, emissive: 0xFFB561, emissiveIntensity: 0.35 })); window_.position.set(0, 2.0, 1.11); kiosk.add(window_);
    for (let i = 0; i < 5; i++) {
      const s = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 1.4), i % 2 ? cream : awn));
      s.position.set(-1.52 + i * 0.76, 2.85, 1.35); s.rotation.x = 0.35; kiosk.add(s);
    }
    const roof = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 2.4), m(0xF2F6FA))); roof.position.y = 2.6; kiosk.add(roof);
    // a giant cup on the roof, so you can spot it from the line
    const cup = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 1.4, 20), cream)); cup.position.y = 3.45; kiosk.add(cup);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.66, 0.4, 20), awn); band.position.y = 3.4; kiosk.add(band);
    const lid = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.18, 20), m(0x5B4B3F))); lid.position.y = 4.2; kiosk.add(lid);
    kiosk.position.set(-21, 0, -9); kiosk.rotation.y = 0.4;
    sg.add(kiosk);
  }
  sg.updateMatrixWorld(true);
  const kioskAt = new THREE.Vector3(0, 0, 0).applyMatrix4(kiosk.matrixWorld);
  const kioskFront = new THREE.Vector3(0, 0, 2.6).applyMatrix4(kiosk.matrixWorld);
  world.circles.push({ x: kioskAt.x, z: kioskAt.z, r: 1.9 });
  // steam from the cup
  const steam = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
    kiosk.add(s); steam.push(s);
  }
  let coffeeCool = 0, boostT = 0;
  function drink() {
    if (coffeeCool > 0) return;
    coffeeCool = 20; boostT = 15;
    onCoffee();
    sound.chime();
    say('Hot coffee', 'Full health, and faster for 15 seconds');
  }

  /* ---------- departure boards ---------- */
  const SV = 24, AC = 14, BR = 12 * 0.85, DWELL = 7;
  const leg = (D) => {
    const da = SV * SV / (2 * AC), db = SV * SV / (2 * BR);
    if (D > da + db) return D / SV + SV / (2 * AC) + SV / (2 * BR);
    const vp = Math.sqrt(2 * D * AC * BR / (AC + BR)); return vp / AC + vp / BR;
  };
  // when the 301 next stops at each station, and where it goes from there
  function etas() {
    const out = stops.map(() => null);
    let t, at, dir;
    if (tr.mode === 'dwell') { at = tr.at; dir = tr.dir; out[at] = { t: 0, dir }; t = Math.max(0, tr.timer); }
    else { at = tr.next; dir = Math.sign(tr.target - tr.s) || tr.dir; t = leg(Math.abs(tr.target - tr.s)) * (tr.carrying ? 0.5 : 1); out[at] = { t, dir }; t += DWELL; }
    for (let n = 0; n < 12; n++) {
      let next = at + dir;
      if (next < 0 || next >= stops.length) { dir = -dir; next = at + dir; if (!out[at] || out[at].t === 0) out[at] = out[at] || { t, dir }; }
      t += leg(Math.abs(stops[next] - stops[at]));
      if (!out[next]) out[next] = { t, dir };
      t += DWELL; at = next;
    }
    return out;
  }
  const boards = world.stationGroups.map((g, i) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 160;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sb = new THREE.Group();
    const frame = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.85, 0.25), m(0x22272B)));
    sb.add(frame);
    for (const z of [0.13, -0.13]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: tex }));
      face.position.z = z; if (z < 0) face.rotation.y = Math.PI; sb.add(face);
    }
    const post = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8), m(0x22272B))); post.position.y = -2.1; sb.add(post);
    sb.position.set(-12.5, 1.1 + 4.2, -5.2); sb.scale.setScalar(1.45);
    g.add(sb);
    return { c, ctx: c.getContext('2d'), tex, i, last: '' };
  });
  function drawBoard(b, e) {
    const { ctx } = b, W = 320, H = 160;
    let when = 'Due', dest = '';
    if (e) {
      const leaving = (b.i + e.dir < 0 || b.i + e.dir >= stops.length) ? -e.dir : e.dir;
      dest = stations[leaving > 0 ? stops.length - 1 : 0].short;
      if (e.t <= 0) when = 'Now';
      else if (e.t >= 20) { const s = Math.round(e.t); when = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    }
    const key = when + dest;
    if (key === b.last) return;
    b.last = key;
    ctx.fillStyle = '#0B0F12'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#E4002B'; ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = '#fff'; ctx.font = "800 22px Overpass, system-ui, sans-serif"; ctx.textBaseline = 'middle';
    ctx.fillText('ION 301 departures', 12, 18);
    ctx.fillStyle = '#FFB000'; ctx.font = "700 26px Overpass, system-ui, sans-serif";
    ctx.fillText(dest ? `to ${dest}` : 'Service', 12, 72);
    ctx.font = "800 46px Overpass, system-ui, sans-serif"; ctx.textAlign = 'right';
    ctx.fillText(when, W - 12, 118);
    ctx.textAlign = 'left'; ctx.font = "600 18px Overpass, system-ui, sans-serif"; ctx.fillStyle = '#9AA6AF';
    ctx.fillText(when === 'Now' ? 'Boarding' : 'Next tram', 12, 128);
    b.tex.needsUpdate = true;
  }
  let boardT = 0;

  return {
    throwBall, trick, drink, say,
    // test hooks
    _hockey: { pk, gk, match, startMatch, endMatch, get goals() { return goals; }, get best() { return hockeyBest; }, NET, GS },
    get speedMul() { return boostT > 0 ? 1.45 : 1; },
    jump() { if (player.jump()) sound.tone(300, 0.12, 'sine', 0.06); },
    spin() { player.spin(); },
    // what you can do at the coffee stand
    prompt() {
      if (R && !match.on && onRink()) return { key: 'hockey', title: 'Pond hockey', actions: [{ label: 'Start a 60 s match', run: startMatch }] };
      if (kioskFront.distanceTo(player.pos) > 3.4) return null;
      if (coffeeCool > 0) return { key: 'coffee-wait' + Math.ceil(coffeeCool), title: `Fresh pot in ${Math.ceil(coffeeCool)} s`, actions: [] };
      return { key: 'coffee', title: 'Coffee stand', actions: [{ label: 'Grab a coffee', run: drink }] };
    },
    update(t, dt) {
      coffeeCool -= dt; boostT -= dt;
      hockey(dt);
      snowballs(dt);
      steam.forEach((s, i) => {
        const k = (t * 0.5 + i / steam.length) % 1;
        s.position.set(Math.sin(t + i) * 0.2, 4.4 + k * 1.6, 0);
        s.scale.setScalar(0.6 + k * 1.2); s.material.opacity = 0.5 * (1 - k);
      });
      boardT -= dt;
      if (boardT <= 0) { boardT = 0.5; const e = etas(); boards.forEach((b) => drawBoard(b, e[b.i])); }
    },
  };
}
