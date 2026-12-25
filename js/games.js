import { games } from './content.js';
import { sound } from './sound.js';

const $ = (id) => document.getElementById(id);
let stop = null, lastFocus = null;

export function openGame(id, { onPlayed }) {
  closeGame();
  lastFocus = document.activeElement;
  $('gameTitle').textContent = games[id].title;
  $('game').hidden = false;
  const body = $('gameBody');
  const intro = () => {
    body.innerHTML = `<p>${games[id].blurb}</p>${id === 'election'
      ? '<p>The newest log wins: a higher term beats a lower one, and if the terms tie, the higher entry number wins. A node that is cut off from the others cannot collect votes.</p>'
      : '<p>Click a map region to keep it in the cache. The cache holds four; adding a fifth drops the one used least recently. Every miss goes to the database, and if its load fills up, the Lambda times out. Last 30 seconds.</p>'}
      <div class="g-btns"><button class="main" type="button" id="gStart">Start</button></div>`;
    $('gStart').focus();
    $('gStart').onclick = () => { stop = (id === 'election' ? election : cache)(body, () => onPlayed(id), intro); };
  };
  intro();
}

export function closeGame() {
  stop?.(); stop = null;
  if (!$('game').hidden) { $('game').hidden = true; lastFocus?.focus?.({ preventScroll: true }); }
}
export const gameOpen = () => !$('game').hidden;

function finish(body, html, again) {
  body.insertAdjacentHTML('beforeend', `<div class="g-result">${html}</div>
    <div class="g-btns"><button class="main" type="button" id="gAgain">Play again</button><button type="button" id="gDone">Back to the station</button></div>`);
  $('gAgain').onclick = again; $('gDone').onclick = closeGame; $('gAgain').focus();
}

/* ---------- Leader election ---------- */

function election(body, played, again) {
  const ROUNDS = 5, NAMES = 'ABCDE';
  const times = [];
  let round = 0, t0 = 0, penalty = 0, state, dead = false;
  body.innerHTML = `<div class="g-top"><span id="eRound"></span><span id="eTime">0 ms</span></div>
    <svg class="g-stage" id="eStage" viewBox="0 0 580 400" role="group" aria-label="Five nodes in a cluster"></svg>
    <p class="g-msg" id="eMsg" aria-live="polite"></p>`;
  const svg = $('eStage'), msg = $('eMsg');
  const pos = [...Array(5)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [290 + Math.cos(a) * 150, 205 + Math.sin(a) * 150]; });

  function deal() {
    const term = 3 + round;
    const leader = Math.floor(Math.random() * 5);
    let nodes;
    do {
      nodes = pos.map((_, i) => ({ i, term: Math.random() < 0.55 ? term : term - 1, entry: 30 + Math.floor(Math.random() * 16), cut: false }));
      nodes[leader].dead = true;
      const live = nodes.filter((n) => !n.dead);
      if (round >= 2) {
        // cut off the node with the best log, so the obvious answer is wrong
        const best = [...live].sort(cmp)[0];
        if (round !== 3) best.cut = true; else live[Math.floor(Math.random() * live.length)].cut = true;
      }
      const ok = live.filter((n) => !n.cut).sort(cmp);
      state = { nodes, answer: ok[0].i, tie: cmp(ok[0], ok[1]) === 0 };
    } while (state.tie);
    draw();
    t0 = performance.now(); penalty = 0;
    $('eRound').textContent = `Election ${round + 1} of ${ROUNDS}`;
    msg.className = 'g-msg'; msg.textContent = `Node ${NAMES[leader]} crashed. Who should lead?`;
  }
  const cmp = (a, b) => (b.term - a.term) || (b.entry - a.entry);

  function draw() {
    const cut = state.nodes.find((n) => n.cut);
    let h = '';
    for (const a of state.nodes) for (const b of state.nodes) {
      if (a.i >= b.i || a.dead || b.dead || a.cut || b.cut) continue;
      h += `<line x1="${pos[a.i][0]}" y1="${pos[a.i][1]}" x2="${pos[b.i][0]}" y2="${pos[b.i][1]}" stroke="currentColor" stroke-opacity=".18" stroke-width="2"/>`;
    }
    if (cut) {
      const [x, y] = pos[cut.i], dx = 290 - x, dy = 205 - y, L = Math.hypot(dx, dy), mx = x + dx / L * 78, my = y + dy / L * 78, nx = -dy / L * 60, ny = dx / L * 60;
      h += `<line x1="${mx - nx}" y1="${my - ny}" x2="${mx + nx}" y2="${my + ny}" stroke="#D62839" stroke-width="4" stroke-dasharray="8 7"/>`;
    }
    for (const n of state.nodes) {
      const [x, y] = pos[n.i];
      const label = n.dead ? `Node ${NAMES[n.i]}, crashed` : `Node ${NAMES[n.i]}, term ${n.term}, entry ${n.entry}${n.cut ? ', cut off' : ''}`;
      h += `<g class="node" data-i="${n.i}" ${n.dead ? '' : 'tabindex="0" role="button"'} aria-label="${label}" opacity="${n.dead ? 0.45 : n.cut ? 0.7 : 1}">
        <circle class="ring" cx="${x}" cy="${y}" r="48" fill="var(--card)" stroke="currentColor" stroke-width="3" ${n.cut ? 'stroke-dasharray="7 6"' : ''}/>
        <text x="${x}" y="${y - 58}" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor">${NAMES[n.i]}${n.cut ? ' (cut off)' : ''}</text>
        ${n.dead
          ? `<path d="M${x - 18} ${y - 18}l36 36M${x + 18} ${y - 18}l-36 36" stroke="#D62839" stroke-width="6" stroke-linecap="round"/>`
          : `<text x="${x}" y="${y - 2}" text-anchor="middle" font-size="19" font-weight="800" fill="currentColor">term ${n.term}</text>
             <text x="${x}" y="${y + 20}" text-anchor="middle" font-size="15" font-weight="600" fill="currentColor" opacity=".7">entry ${n.entry}</text>`}
      </g>`;
    }
    svg.innerHTML = h;
  }

  function pick(i) {
    if (dead || i == null) return;
    const n = state.nodes[i];
    if (n.dead) return;
    if (i === state.answer) {
      const ms = Math.round(performance.now() - t0 + penalty);
      times.push(ms); sound.good();
      round++;
      if (round === ROUNDS) return end();
      msg.className = 'g-msg good'; msg.textContent = `Node ${NAMES[i]} leads, in ${ms} ms.`;
      dead = true; setTimeout(() => { dead = false; deal(); }, 700);
    } else {
      penalty += 400; sound.bad();
      msg.className = 'g-msg bad';
      msg.textContent = n.cut ? `Node ${NAMES[i]} is cut off and can't reach a majority. +400 ms.`
        : `Node ${NAMES[i]}'s log is behind another node's, so they won't vote for it. +400 ms.`;
    }
  }
  function end() {
    dead = true;
    const sorted = [...times].sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
    played();
    finish(body, `<b>${med.toLocaleString()} ms</b><p>Your median time to a new leader, over five elections. My Raft store does it in about 275 ms, but it has had more practice.</p>`, again);
  }
  svg.addEventListener('click', (e) => pick(e.target.closest('.node')?.dataset.i != null ? +e.target.closest('.node').dataset.i : null));
  svg.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.node')) { e.preventDefault(); pick(+e.target.closest('.node').dataset.i); } });
  const tick = setInterval(() => { if (!dead) $('eTime').textContent = `${Math.round(performance.now() - t0 + penalty)} ms`; }, 50);
  deal();
  return () => { dead = true; clearInterval(tick); };
}

/* ---------- Cache it ---------- */

function cache(body, played, again) {
  const N = 4, SLOTS = 4, DUR = 30;
  const tiles = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) tiles.push({ x, y, name: 'ABCD'[y] + (x + 1), heat: 0, cached: false, used: 0 });
  body.innerHTML = `<div class="g-top"><span id="cTime">0.0 of ${DUR} s</span><span id="cHit">Hit rate 0%</span><span id="cSlots">Cache 0 of ${SLOTS}</span></div>
    <div class="tiles" id="cTiles">${tiles.map((t, i) => `<button class="tile" type="button" data-t="${i}" aria-pressed="false"><i class="heat"></i><span><b>${t.name}</b></span><span class="tag"></span></button>`).join('')}</div>
    <p style="margin:12px 0 0;font-weight:700">Database load</p>
    <div class="meter" id="cMeter"><i></i></div>
    <p class="g-msg" id="cMsg" aria-live="polite">Requests are starting. Watch where they land.</p>`;
  const els = [...body.querySelectorAll('.tile')], meter = $('cMeter'), msg = $('cMsg');
  let load = 0, hits = 0, total = 0, t = 0, acc = 0, hx = 1.5, hy = 1.5, vx = 0.6, vy = 0.4, over = false, last = performance.now(), raf;

  function setCached(i, on) {
    tiles[i].cached = on;
    els[i].classList.toggle('cached', on);
    els[i].setAttribute('aria-pressed', on);
    $('cSlots').textContent = `Cache ${tiles.filter((q) => q.cached).length} of ${SLOTS}`;
  }
  $('cTiles').addEventListener('click', (e) => {
    const b = e.target.closest('.tile'); if (!b || over) return;
    const i = +b.dataset.t;
    if (tiles[i].cached) { setCached(i, false); return; }
    const inCache = tiles.filter((q) => q.cached);
    if (inCache.length >= SLOTS) {
      const lru = inCache.sort((a, b) => a.used - b.used)[0];
      setCached(tiles.indexOf(lru), false);
      msg.className = 'g-msg'; msg.textContent = `Dropped ${lru.name}, the least recently used.`;
    }
    tiles[i].used = t;
    setCached(i, true);
  });

  function request() {
    // pick a tile, weighted toward the moving hot spot
    const w = tiles.map((q) => Math.exp(-((q.x - hx) ** 2 + (q.y - hy) ** 2) / 1.1) + 0.035);
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while ((r -= w[i]) > 0) i++;
    const q = tiles[i]; total++;
    q.heat = Math.min(1, q.heat + 0.3);
    els[i].classList.remove('hit', 'miss'); void els[i].offsetWidth;
    if (q.cached) { hits++; q.used = t; els[i].classList.add('hit'); }
    else { load += 9; els[i].classList.add('miss'); }
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (over) return;
    t += dt;
    const rate = t < 4 ? 3 : 4.5 + (t / DUR) * 4.5;
    acc += dt * rate;
    while (acc >= 1) { acc -= 1; request(); }
    hx += vx * dt; hy += vy * dt;
    if (hx < 0 || hx > N - 1) vx *= -1;
    if (hy < 0 || hy > N - 1) vy *= -1;
    if (Math.random() < dt * 0.25) { vx = (Math.random() - 0.5) * 1.6; vy = (Math.random() - 0.5) * 1.6; }
    load = Math.max(0, load - dt * 26);
    tiles.forEach((q, i) => { q.heat = Math.max(0, q.heat - dt * 0.35); els[i].firstChild.style.opacity = (q.heat * 0.8).toFixed(2); });
    meter.firstChild.style.width = `${Math.min(100, load)}%`;
    meter.className = 'meter' + (load > 75 ? ' hot' : load > 45 ? ' warn' : '');
    $('cTime').textContent = `${t.toFixed(1)} of ${DUR} s`;
    $('cHit').textContent = `Hit rate ${total ? Math.round(hits / total * 100) : 0}%`;
    if (load >= 100) return end(false);
    if (t >= DUR) return end(true);
    raf = requestAnimationFrame(frame);
  }
  function end(won) {
    over = true; played();
    const rate = total ? Math.round(hits / total * 100) : 0;
    won ? sound.good() : sound.bad();
    finish(body, won
      ? `<b>${rate}% hit rate</b><p>The database held for all 30 seconds. That is the job my Redis layer does for Magnet's Device Map, minus the clicking.</p>`
      : `<b>Timed out at ${t.toFixed(1)} s</b><p>Too many misses reached the database at once. Keep the regions where requests are landing in the cache.</p>`, again);
  }
  raf = requestAnimationFrame(frame);
  return () => { over = true; cancelAnimationFrame(raf); };
}
