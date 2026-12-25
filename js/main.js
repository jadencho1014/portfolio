import * as THREE from 'three';
import { stations } from './content.js';
import { buildWorld, frameAt, curve, LENGTH } from './world.js';
import { buildTram } from './tram.js';
import { buildPlayer } from './player.js';
import { makeUI } from './ui.js';
import { sound } from './sound.js';
import { openGame, closeGame, gameOpen } from './games.js';
import { buildFun } from './fun.js';
import { addLogoBoards } from './logos.js';
import { buildMailbox } from './mailbox.js';
import { buildCollect } from './collect.js';
import { buildSnow } from './snow.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const canvas = document.getElementById('world');
const $ = (id) => document.getElementById(id);

// Wait (briefly) for the sign font so the 3D signs use it
try { await Promise.race([document.fonts.load("800 40px 'Overpass'"), new Promise((r) => setTimeout(r, 2500))]); } catch {}

/* ---------- renderer, scene, light ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 2400);

const hemi = new THREE.HemisphereLight(0xE4EEF7, 0xA9B9C6, 1.7);
const sun = new THREE.DirectionalLight(0xFFF8EE, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 400 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.4;
scene.add(hemi, sun, sun.target);

const world = buildWorld(scene);
const tram = buildTram(scene);
const player = buildPlayer(scene, world);
addLogoBoards(world);

/* ---------- day and night follow the viewer's theme ---------- */

const root = document.documentElement;
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const isNight = () => { const t = root.dataset.theme; return t === 'dark' || (t !== 'light' && darkMQ.matches); };
try { const saved = localStorage.getItem('jc-time'); if (saved === 'light' || saved === 'dark') root.dataset.theme = saved; } catch {}
const SKY = [new THREE.Color(0xDCE6EC), new THREE.Color(0x0F1B27)];
const HEMI = [new THREE.Color(0xE4EEF7), new THREE.Color(0x5A7290)], HEMIG = [new THREE.Color(0xA9B9C6), new THREE.Color(0x1B2632)];
const SUN = [new THREE.Color(0xFFF8EE), new THREE.Color(0x9DB4D8)];
const L = THREE.MathUtils.lerp;
let nightK = isNight() ? 1 : 0, nightWant = nightK;
let stormWant = 0;
try { stormWant = localStorage.getItem('jc-weather') === 'storm' ? 1 : 0; } catch {}
let stormK = stormWant;
const GREY = [new THREE.Color(0xB9C3CB), new THREE.Color(0x26313B)], _g = new THREE.Color();
scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 220, 760);
function paintTime() {
  const k = nightK * nightK * (3 - 2 * nightK);
  scene.background.lerpColors(SKY[0], SKY[1], k); scene.fog.color.copy(scene.background);
  scene.fog.near = L(220, 160, k); scene.fog.far = L(760, 520, k);
  hemi.color.lerpColors(HEMI[0], HEMI[1], k); hemi.groundColor.lerpColors(HEMIG[0], HEMIG[1], k);
  hemi.intensity = L(1.7, 0.9, k);
  sun.color.lerpColors(SUN[0], SUN[1], k); sun.intensity = L(2.4, 0.55, k);
  // a snowstorm greys the sky, pulls the fog in close and dims the sun
  const s = stormK * stormK * (3 - 2 * stormK);
  _g.lerpColors(GREY[0], GREY[1], k); scene.background.lerp(_g, s * 0.75); scene.fog.color.copy(scene.background);
  scene.fog.near = L(scene.fog.near, 14, s); scene.fog.far = L(scene.fog.far, 140, s);
  hemi.intensity *= L(1, 0.85, s); sun.intensity *= L(1, 0.4, s);
  world.setNight(k); tram.setNight(k); world.setStorm(s);
}
const toward = (v, want, rate) => (calm ? want : want > v ? Math.min(want, v + rate) : Math.max(want, v - rate));
function stepTime(dt) {
  if (nightK === nightWant && stormK === stormWant) return;
  nightK = toward(nightK, nightWant, dt / 1.4); stormK = toward(stormK, stormWant, dt / 2.2);
  paintTime();
}
const wxBtn = document.getElementById('wxBtn');
function applyWeather() { wxBtn.setAttribute('aria-pressed', String(!!stormWant)); wxBtn.textContent = stormWant ? 'Snowstorm' : 'Clear'; }
wxBtn.addEventListener('click', () => {
  stormWant = stormWant ? 0 : 1; applyWeather();
  try { localStorage.setItem('jc-weather', stormWant ? 'storm' : 'clear'); } catch {}
});
applyWeather();
let themeT = 0;
function applyTime() {
  const night = isNight();
  const tb = document.getElementById('timeBtn');
  if (tb) { tb.setAttribute('aria-pressed', String(night)); tb.querySelector('span').textContent = night ? 'Night' : 'Day'; }
  nightWant = night ? 1 : 0;
  document.querySelector('meta[name=theme-color]').content = night ? '#10161B' : '#F5F7F8';
}
paintTime();
new MutationObserver(applyTime).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
darkMQ.addEventListener('change', applyTime);
document.getElementById('timeBtn').addEventListener('click', () => {
  const next = isNight() ? 'light' : 'dark';
  root.classList.add('theming'); clearTimeout(themeT); themeT = setTimeout(() => root.classList.remove('theming'), 1500);
  root.dataset.theme = next;
  try { localStorage.setItem('jc-time', next); } catch {}
});
applyTime();

/* ---------- the ION's timetable ---------- */

// the tram stops with its middle at the middle of each platform
const stops = stations.map((st) => st.u * LENGTH);
const T_MIN = stops[0], T_MAX = stops[stops.length - 1];
const SERVICE_V = 24, EXPRESS_V = 64, ACC = 14, BRAKE = 12;
const tr = { s: stops[0], v: 0, dir: 1, mode: 'dwell', timer: 6, at: 0, next: 0, target: stops[0], carrying: false, dest: null };

function driveTram(dt) {
  if (tr.mode === 'dwell') {
    tr.v = 0;
    if (!tr.carrying && !riding) tr.timer -= dt;
    if (tr.timer <= 0) {
      let next = tr.at + tr.dir;
      if (next < 0 || next >= stops.length) { tr.dir *= -1; next = tr.at + tr.dir; }
      tr.target = stops[next]; tr.mode = 'run'; tr.next = next;
      sound.bell(tramVolume());
    }
    return;
  }
  const d = tr.target - tr.s;
  const top = tr.carrying ? EXPRESS_V : SERVICE_V;
  let want = Math.sign(d) * Math.min(top, Math.sqrt(2 * BRAKE * 0.85 * Math.abs(d)));
  // stop for anyone standing on the rails ahead
  if (!tr.carrying && !riding && personAhead(Math.sign(d))) want = 0;
  tr.v += THREE.MathUtils.clamp(want - tr.v, -BRAKE * 1.8 * dt, ACC * (tr.carrying ? 2 : 1) * dt);
  tr.s = THREE.MathUtils.clamp(tr.s + tr.v * dt, T_MIN, T_MAX);
  if (Math.abs(d) < 0.15 && Math.abs(tr.v) < 0.6) {
    tr.s = tr.target; tr.v = 0; tr.mode = 'dwell'; tr.timer = 7;
    tr.at = tr.next;
    if (tr.carrying) arriveWithPlayer(tr.at);
  }
}
const _f = {};
let bellCooldown = 0;
function personAhead(dir) {
  if (!dir) return false;
  for (let k = 0; k <= 5; k++) {
    frameAt(tr.s + dir * (tram.LENGTH / 2 + 1 + k * 4), _f);
    if (Math.hypot(_f.p.x - player.pos.x, _f.p.z - player.pos.z) < 2.6) {
      if (bellCooldown <= 0) { sound.bell(tramVolume()); bellCooldown = 3; }
      return true;
    }
  }
  return false;
}
function tramVolume() {
  frameAt(tr.s, _f);
  return Math.max(0, 1 - Math.hypot(_f.p.x - player.pos.x, _f.p.z - player.pos.z) / 140);
}

/* ---------- you ---------- */

let riding = false;
let autoWalk = null;            // { to: Vector3, open: station index or null, stuck: seconds }
let pendingOpen = null;
let hp = 100, sinceHurt = 99, dead = false, safeT = 4, backT = 0;   // the geese
const keys = new Set();

let saved = {};
try { saved = JSON.parse(localStorage.getItem('jc-line') || '{}'); } catch {}
const visited = new Set(saved.visited || []);
const played = new Set(saved.played || []);
function persist() { try { localStorage.setItem('jc-line', JSON.stringify({ visited: [...visited], played: [...played] })); } catch {} }

// start on the Waterloo platform, beside the waiting tram
function toStart() {
  const g = world.stationGroups[0];
  const start = new THREE.Vector3(14.5, 0, -4.8).applyMatrix4(g.matrixWorld);
  player.teleport(start.x, start.z, g.rotation.y - Math.PI / 2);
}
toStart();
window.claude?.hot?.snapshot?.(() => ({ x: player.pos.x, z: player.pos.z, visited: [...visited], played: [...played] }));
window.claude?.hot?.ready?.((d) => {
  if (d?.x != null) player.teleport(d.x, d.z);
  d?.visited?.forEach((i) => visited.add(i));
  d?.played?.forEach((i) => played.add(i));
  refresh();
});

const fun = buildFun({ scene, world, player, tr, stops, onCoffee: () => { hp = 100; sinceHurt = 99; } });

// extra things to do; each gives update(t, dt), prompt() and key(k)
const ctx = { scene, world, player, sound, say: fun.say, stations, keys };
const extras = [buildMailbox(ctx), buildCollect(ctx), buildSnow(ctx)];

const ui = makeUI({
  onRide: (i) => goTo(i, true),
  onGame: (id) => openGame(id, { onPlayed: (g) => { played.add(g); persist(); refresh(); } }),
});
function refresh() { ui.tally(visited.size, played.size); ui.setStops(riding ? (tr.carrying ? tr.dest : tr.at) : nearestStation(), visited); }

function openStation(i) {
  if (!visited.has(i)) { visited.add(i); persist(); }
  autoWalk = null;
  ui.openStation(i);
  refresh();
}
function nearestStation() {
  let best = 0, bd = Infinity;
  world.doors.forEach((d, i) => { const k = d.distanceTo(player.pos); if (k < bd) { bd = k; best = i; } });
  return best;
}

// Go to a station: walk if it's close, otherwise ride the ION
function goTo(i, open) {
  if (dead) return;
  hideHint();
  if (riding) { pendingOpen = open ? i : null; rideTo(i); return; }
  const near = nearestStation();
  if (near === i || world.doors[i].distanceTo(player.pos) < 60) { autoWalk = { to: world.doors[i].clone(), open: open ? i : null, stuck: 0 }; return; }
  // the tram comes to you: cut to your nearest platform, already on board
  fade(() => {
    tr.s = stops[near]; tr.v = 0; tr.mode = 'dwell'; tr.at = near; tr.next = near; tr.timer = 7;
    board();
    pendingOpen = open ? i : null;
    rideTo(i);
    camSnap = true;
  });
}
/* ---------- the guided tour: ride the whole line, a stop at a time ---------- */
let tour = null;
const tourCap = document.createElement('div');
tourCap.className = 'tour-cap'; tourCap.hidden = true; tourCap.setAttribute('aria-live', 'polite');
document.body.appendChild(tourCap);
const tourBtn = document.createElement('button');
tourBtn.type = 'button'; tourBtn.id = 'tourBtn'; tourBtn.textContent = 'Take the tour';
$('listBtn').before(tourBtn);
tourBtn.addEventListener('click', () => { tourBtn.blur(); if (tour) endTour(false); else startTour(); });
function startTour() {
  if (dead) return;
  hideHint(); ui.closePanel?.();
  tour = { i: 0, wait: 0 };
  tourBtn.textContent = 'End tour'; tourBtn.setAttribute('aria-pressed', 'true');
  const begin = () => { if (!riding) { tr.s = stops[0]; tr.v = 0; tr.mode = 'dwell'; tr.at = 0; tr.next = 0; tr.timer = 7; board(); camSnap = true; } rideTo(0); };
  if (riding) begin(); else fade(begin);
}
function tourStop(i) {
  tr.carrying = false; tr.mode = 'dwell'; tr.at = i; tr.timer = 7; tr.v = 0;
  tour.i = i; tour.wait = 7;
  const st = stations[i];
  tourCap.innerHTML = '';
  const h = document.createElement('b'); h.textContent = `${i + 1} of ${stations.length}: ${st.sign}`;
  const p = document.createElement('p'); p.textContent = st.lede || '';
  tourCap.append(h, p); tourCap.hidden = false;
  sound.chime();
  refresh();
}
function tourNext() {
  if (!tour) return;
  if (tour.i + 1 >= stations.length) { endTour(true); return; }
  tour.wait = 0; tourCap.hidden = true;
  rideTo(tour.i + 1);
}
function endTour(done) {
  if (!tour) return;
  const at = tr.mode === 'dwell' ? tr.at : tour.i;
  tour = null; tourCap.hidden = true;
  tourBtn.textContent = 'Take the tour'; tourBtn.setAttribute('aria-pressed', 'false');
  if (done) fun.say('End of the line', 'Walk around, or step inside any station');
  if (riding && tr.mode === 'dwell') arriveWithPlayer(at);
}
function tourInside() { const i = tour.i; endTour(false); autoWalk = { to: world.doors[i].clone(), open: i, stuck: 0 }; }
function board() {
  riding = true; autoWalk = null;
  player.visible = false;
  sound.chime();
  hideHint();
}
function rideTo(i) {
  if (i === tr.at && tr.mode === 'dwell') { arriveWithPlayer(i); return; }
  tr.carrying = true; tr.dest = i; tr.target = stops[i]; tr.next = i; tr.mode = 'run';
  tr.dir = Math.sign(stops[i] - tr.s) || tr.dir;
  sound.bell(1);
}
function arriveWithPlayer(i) {
  if (tour) { tourStop(i); return; }
  tr.carrying = false; riding = false; tr.timer = 7; tr.at = i;
  const g = world.stationGroups[i];
  const off = new THREE.Vector3(4, 0, -4.6).applyMatrix4(g.matrixWorld);
  player.teleport(off.x, off.z, g.rotation.y - Math.PI / 2);
  player.visible = true;
  sound.chime();
  autoWalk = { to: world.doors[i].clone(), open: pendingOpen === i ? i : null, stuck: 0 };
  pendingOpen = null;
  refresh();
}
// the geese: bites cost health; run out and you wake up back at the start
const hpEl = $('hp'), hpFill = $('hpFill'), hurtEl = $('hurt');
let hpShown = -1;
function showHp(hunting) {
  const v = Math.max(0, Math.round(hp)), show = hunting > 0 || v < 100;
  if (hpEl.hidden === show) hpEl.hidden = !show;
  if (v !== hpShown) {
    hpShown = v;
    hpFill.style.width = v + '%';
    hpEl.setAttribute('aria-valuenow', v);
    hpEl.classList.toggle('low', v <= 30);
  }
}
function bitten(n, knock) {
  hp -= 15 * n; sinceHurt = 0;
  player.knock(knock.x * 9, knock.z * 9);
  sound.bad();
  hurtEl.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => hurtEl.classList.remove('on')));
  if (hp <= 0) die();
}
function die() {
  dead = true; autoWalk = null; keys.clear();
  player.topple(true);
  setTimeout(() => fade(() => {
    toStart();
    player.topple(false);
    world.geese.calm();
    hp = 100; dead = false; safeT = 5; backT = 4;
    camSnap = true;
    sound.chime();
    refresh();
  }), 1400);
}

function fade(mid) {
  const el = $('fade');
  if (calm) { mid(); return; }
  el.classList.add('on');
  setTimeout(() => { mid(); requestAnimationFrame(() => el.classList.remove('on')); }, 380);
}

/* ---------- what you can do right here ---------- */

function tramHere() {
  if (riding || tr.mode !== 'dwell') return false;
  frameAt(tr.s, _f);
  const dx = player.pos.x - _f.p.x, dz = player.pos.z - _f.p.z;
  const along = Math.abs(dx * _f.t.x + dz * _f.t.z), side = Math.abs(dx * _f.r.x + dz * _f.r.z);
  return along < tram.LENGTH / 2 + 2 && side < 7;
}
function doorHere() {
  for (let i = 0; i < world.doors.length; i++) if (world.doors[i].distanceTo(player.pos) < 2.9) return i;
  return null;
}
let action = null;
function updatePrompt() {
  if (ui.panelOpen || gameOpen() || ui.listOpen) { ui.prompt(null); action = null; return; }
  if (dead) { action = null; ui.prompt({ key: 'dead', title: 'The geese got you', actions: [] }); return; }
  if (backT > 0) { action = null; ui.prompt({ key: 'back', title: 'Back at the start. Mind the geese.', actions: [] }); return; }
  if (riding && tour) {
    if (tr.mode === 'run') { action = null; ui.prompt({ key: 'tour-run' + tr.dest, title: `Next stop: ${stations[tr.dest].short}`, actions: [{ label: 'End tour', ghost: true, run: () => endTour(false) }] }); return; }
    action = tourNext;
    ui.prompt({ key: 'tour' + tour.i, title: tour.i + 1 < stations.length ? 'On tour' : 'Last stop', actions: [
      { label: tour.i + 1 < stations.length ? 'Next stop' : 'Finish tour', run: tourNext },
      { label: 'Step inside', run: tourInside },
      { label: 'End tour', ghost: true, run: () => endTour(false) }] });
    return;
  }
  if (riding) {
    action = null;
    if (tr.mode === 'run') { ui.prompt({ key: 'ride' + tr.dest, title: `On the 301 to ${stations[tr.dest].short}`, actions: [] }); return; }
    ui.prompt({
      key: 'pick' + tr.at, title: 'Ride the 301 to',
      actions: [...stations.map((st, i) => (i === tr.at ? null : { label: st.short, run: () => rideTo(i) })).filter(Boolean),
        { label: 'Get off', ghost: true, run: () => arriveWithPlayer(tr.at) }],
    });
    return;
  }
  const d = doorHere();
  if (d != null && !autoWalk) {
    action = () => openStation(d);
    ui.prompt({ key: 'door' + d, title: stations[d].sign, actions: [{ label: 'Step inside', run: action }] });
    return;
  }
  if (tramHere() && !autoWalk) {
    const n = tr.at + tr.dir, toward = stations[n >= 0 && n < stops.length ? n : tr.at - tr.dir].short;
    action = board;
    ui.prompt({ key: 'tram' + tr.at + toward, title: `The 301 is here, toward ${toward}`, actions: [{ label: 'Board', run: board }] });
    return;
  }
  for (const x of extras) {
    const xp = x.prompt?.();
    if (xp && !autoWalk) { action = xp.actions[0]?.run || null; ui.prompt(xp); return; }
  }
  const cp = fun.prompt();
  if (cp && !autoWalk) { action = cp.actions[0]?.run || null; ui.prompt(cp); return; }
  action = null; ui.prompt(null);
}

/* ---------- input ---------- */

let hintHidden = false;
function hideHint() { if (!hintHidden) { hintHidden = true; $('hint').classList.add('gone'); } }
$('hint').innerHTML = coarse
  ? 'Tap the snow to walk. Tap a stop below to ride the ION.'
  : 'Walk with <span class="k"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or </span>the arrow keys. <kbd>Space</kbd> jumps, <kbd>F</kbd> throws a snowball, <kbd>R</kbd> rolls one, <kbd>G</kbd> rides the toboggan. Click a station to go there.';

const MOVE = { arrowup: 'f', w: 'f', arrowdown: 'b', s: 'b', arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r' };
addEventListener('keydown', (e) => {
  if (dead) return;
  if (e.key === 'Escape' && tour && !ui.panelOpen && !gameOpen()) { endTour(false); return; }
  if (e.key === 'Escape') { if (gameOpen()) closeGame(); else if (ui.listOpen) ui.closeList(); else ui.closePanel(); return; }
  if (ui.listOpen || gameOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const inBody = e.target === document.body || e.target === canvas;
  if (MOVE[k] && inBody) { keys.add(MOVE[k]); autoWalk = null; e.preventDefault(); hideHint(); if (ui.panelOpen) ui.closePanel(); }
  else if (k === 'shift') keys.add('run');
  else if ((k === 'e' || k === 'enter') && inBody && action) { e.preventDefault(); action(); }
  else if (/^[1-6]$/.test(k) && inBody) goTo(+k - 1, true);
  else if (k === ' ' && inBody) { e.preventDefault(); if (!riding && !e.repeat) fun.jump(); }
  else if (k === 'q' && inBody) { if (!riding) fun.spin(); }
  else if (k === 'f' && inBody) { if (!riding) fun.throwBall(); }
  else if (inBody && !riding && extras.some((x) => x.key?.(k))) e.preventDefault();
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (MOVE[k]) keys.delete(MOVE[k]); if (k === 'shift') keys.delete('run'); });
addEventListener('blur', () => keys.clear());
// on touch screens, buttons stand in for the keys
if (coarse) {
  const moves = document.createElement('div'); moves.className = 'moves';
  for (const [label, run] of [['Jump', () => fun.jump()], ['Spin', () => fun.spin()], ['Throw', () => fun.throwBall()]]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.addEventListener('click', () => { if (!riding && !dead) run(); });
    moves.appendChild(b);
  }
  document.body.appendChild(moves);
}
$('sound').addEventListener('click', async (e) => {
  const on = await sound.toggle();
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Sound on' : 'Sound off';
});

// Camera: drag to look around, wheel or pinch to zoom; click to walk, ride or board
let az = 0.42, el = 0.62, dist = 44;
const pointers = new Map();
let dragMoved = 0, pinch0 = 0, dist0 = dist;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function pick(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.intersectObjects(tram.meshes, true).length) return { tram: true };
  const hit = ray.intersectObjects(world.hits, false)[0];
  if (hit) return { station: hit.object.userData.index };
  const g = new THREE.Vector3();
  return ray.ray.intersectPlane(groundPlane, g) ? { ground: g } : null;
}
canvas.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, [e.clientX, e.clientY]); dragMoved = 0;
  canvas.setPointerCapture(e.pointerId);
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dist0 = dist; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) {
    const h = pick(e.clientX, e.clientY);
    canvas.style.cursor = h?.station != null || (h?.tram && tramHere()) ? 'pointer' : 'crosshair';
    return;
  }
  const [px, py] = pointers.get(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    dist = THREE.MathUtils.clamp(dist0 * pinch0 / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), 22, 170);
    dragMoved = 99; return;
  }
  const dx = e.clientX - px, dy = e.clientY - py;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  if (dragMoved > 6) { az -= dx * 0.005; el = THREE.MathUtils.clamp(el + dy * 0.004, 0.25, 1.3); canvas.style.cursor = 'grabbing'; }
});
canvas.addEventListener('pointerup', (e) => {
  if (pointers.has(e.pointerId) && pointers.size === 1 && dragMoved < 6) {
    const h = pick(e.clientX, e.clientY);
    hideHint();
    if (ui.panelOpen) ui.closePanel();
    if (h?.tram && tramHere()) board();
    else if (h?.station != null) goTo(h.station, true);
    else if (h?.ground && !riding && !dead) { autoWalk = { to: h.ground.setY(0), open: null, stuck: 0 }; marker(h.ground); }
  }
  pointers.delete(e.pointerId);
  canvas.style.cursor = 'crosshair';
});
canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
canvas.addEventListener('wheel', (e) => { e.preventDefault(); dist = THREE.MathUtils.clamp(dist * (1 + e.deltaY * 0.001), 22, 170); }, { passive: false });

// a little ring where you clicked
const clickRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1E2327, transparent: true, opacity: 0, depthWrite: false }));
scene.add(clickRing);
let ringT = 1;
function marker(p) { clickRing.position.set(p.x, 0.06, p.z); ringT = 0; }

/* ---------- the loop ---------- */

const WALK = 9, RUN = 17;
const wish = new THREE.Vector3();
function steer(dt) {
  wish.set(0, 0, 0);
  if (riding || dead) return;
  const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), r = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
  if (f || r) {
    const fx = -Math.sin(az), fz = -Math.cos(az), rx = Math.cos(az), rz = -Math.sin(az);
    wish.set(fx * f + rx * r, 0, fz * f + rz * r).normalize().multiplyScalar((keys.has('run') ? RUN : WALK) * fun.speedMul);
  } else if (autoWalk) {
    const d = autoWalk.to.clone().sub(player.pos).setY(0), len = d.length();
    if (len < 0.8) {
      const open = autoWalk.open; autoWalk = null;
      if (open != null) openStation(open);
    } else {
      wish.copy(d.normalize().multiplyScalar((len > 12 ? RUN : Math.max(4, Math.min(RUN, len * 1.6))) * fun.speedMul));
      autoWalk.stuck = player.speed < 1 ? autoWalk.stuck + dt : 0;
      if (autoWalk.stuck > 1.2) autoWalk = null;
    }
  }
}

// where you are along the line, for the strip map
const lineSamples = Array.from({ length: 401 }, (_, i) => curve.getPointAt(i / 400));
function uOf(p) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < lineSamples.length; i++) { const q = lineSamples[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best / 400;
}

const camTarget = new THREE.Vector3(), camWant = new THREE.Vector3();
let camSnap = false;
let introT = calm ? 1 : 0;
const timer = new THREE.Timer(); timer.connect?.(document);
let first = true, frameNo = 0, lastHere = -1;

function frame() {
  timer.update();
  const dt = Math.min(0.05, timer.getDelta()), t = timer.getElapsed();
  bellCooldown -= dt;
  steer(dt);
  driveTram(dt);
  const heading = tr.mode === 'run' ? (Math.sign(tr.target - tr.s) || tr.dir) : tr.dir;
  tram.place(tr.s, heading);
  player.update(dt, wish, riding ? null : tram.sections, () => sound.step(), fun.trick);
  fun.update(t, dt);
  if (tour && tour.wait > 0 && tr.mode === 'dwell') { tour.wait -= dt; if (tour.wait <= 0) tourNext(); }
  for (const x of extras) x.update?.(t, dt, { riding, dead });
  sound.wind(stormK);
  stepTime(dt);

  safeT -= dt; backT -= dt; sinceHurt += dt;
  const geese = world.geese.update(t, dt, player.pos, !riding && !dead && safeT <= 0);
  if (geese.honk) sound.honk();
  if (geese.bites) bitten(geese.bites, geese.knock);
  if (!dead && sinceHurt > 3 && hp < 100) hp = Math.min(100, hp + dt * 14);
  showHp(dead ? 1 : geese.hunting);

  // follow you, or the tram while you ride it
  if (riding) { frameAt(tr.s, _f); camWant.set(_f.p.x, 2, _f.p.z); }
  else camWant.set(player.pos.x, 1.5, player.pos.z);
  camTarget.lerp(camWant, camSnap || calm ? 1 : 1 - Math.exp(-dt * 5)); camSnap = false;
  const k = introT < 1 ? (introT += dt / 3.2, 1 - (1 - Math.min(1, introT)) ** 3) : 1;
  const near = dist * (innerWidth < 720 ? 1.35 : 1) + (riding ? 30 + Math.abs(tr.v) * 0.5 : 0);
  const D = THREE.MathUtils.lerp(world.size * 1.25, near, k), E = THREE.MathUtils.lerp(1.15, el, k);
  const tgt = k < 1 ? world.center.clone().lerp(camTarget, k) : camTarget;
  camera.position.set(tgt.x + Math.sin(az) * Math.cos(E) * D, tgt.y + Math.sin(E) * D, tgt.z + Math.cos(az) * Math.cos(E) * D);
  camera.lookAt(tgt);

  sun.position.set(camTarget.x - 60, 110, camTarget.z + 70);
  sun.target.position.copy(camTarget);
  world.update(t, dt, camTarget, calm);
  if (ringT < 1) { ringT += dt * 1.6; clickRing.material.opacity = 0.8 * (1 - ringT); clickRing.scale.setScalar(1 + ringT); }

  updatePrompt();
  if (frameNo++ % 6 === 0) {
    ui.setTram(tr.s / LENGTH, heading);
    ui.setYou(riding ? null : uOf(player.pos));
    const here = riding ? -2 : nearestStation();
    if (here !== lastHere) { lastHere = here; refresh(); }
    if (player.speed > 1 || (riding && tr.mode === "run")) ui.keepVisible();
  }
  sound.speed(tr.v * (riding ? 1.4 : tramVolume()));

  renderer.render(scene, camera);
  if (first) { first = false; $('loading').hidden = true; }
  requestAnimationFrame(frame);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 720 ? 44 : 32;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
refresh();
canvas.style.cursor = 'crosshair';
requestAnimationFrame(frame);
