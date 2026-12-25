import { person, skills, stations, games } from './content.js';
import { LOGOS, LOGO_NAMES } from './logos.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function linksHTML(kind) {
  const out = person.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`);
  if (person.resume) out.push(`<a href="${esc(person.resume)}" target="_blank" rel="noopener">Resume (PDF)</a>`);
  out.push(`<button type="button" data-copy="${esc(person.email)}">Copy email</button>`);
  const mail = kind === 'contact' ? `<p class="mail">${esc(person.email)}</p>` : '';
  return `${mail}<div class="acts">${out.join('')}</div>`;
}

// The story for one station. `inList` drops the ride and game buttons.
export function stationHTML(st, { inList = false } = {}) {
  const i = stations.indexOf(st);
  const next = stations[i + 1];
  const parts = [];
  parts.push(`<p class="meta">${esc(st.when)}. ${esc(st.where)}.</p>`);
  parts.push(`<h3>${esc(st.title)}</h3>`);
  parts.push(`<p class="lede">${esc(st.lede)}</p>`);
  if (st.stat) {
    parts.push(`<div class="stat"><b>${esc(st.stat.value)}</b><span>${esc(st.stat.label)}</span>${st.stat.note ? `<small>${esc(st.stat.note)}</small>` : ''}</div>`);
  }
  for (const sec of st.sections) {
    let h = '<div class="part">';
    if (sec.heading) h += `<h4>${esc(sec.heading)}</h4>`;
    if (sec.skills) h += `<dl class="skills">${skills.map((k) => `<div><dt>${esc(k.group)}</dt><dd>${esc(k.items)}</dd></div>`).join('')}</dl>`;
    if (sec.points) h += `<ul>${sec.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
    if (sec.tech) h += `<ul class="tech" aria-label="Built with">${sec.tech.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    if (sec.game && !inList) h += `<div class="acts"><button class="play" type="button" data-game="${sec.game}">Play ${esc(games[sec.game].title)}</button></div>`;
    h += '</div>';
    parts.push(h);
  }
  if (st.links) parts.push(linksHTML(st.links));
  if (!inList) {
    const acts = [];
    if (st.game) acts.push(`<button class="play" type="button" data-game="${st.game}">Play ${esc(games[st.game].title)}</button>`);
    if (next) acts.push(`<button class="ride" type="button" data-ride="${i + 1}">Ride to ${esc(next.short)}</button>`);
    if (acts.length) parts.push(`<div class="acts">${acts.join('')}</div>`);
  }
  return parts.join('');
}

// The station's logo in a white chip on the panel's sign, beside the title.
function panelLogo(st) {
  if (!document.getElementById('logoCSS')) {
    const css = document.createElement('style'); css.id = 'logoCSS';
    css.textContent = '.panel-logo{flex:none;height:44px;max-width:132px;padding:5px 8px;box-sizing:border-box;background:#fff;border-radius:6px;object-fit:contain;display:block}.panel-logo[hidden]{display:none}'
      + '@media (max-width:520px){.panel-logo{height:36px;max-width:96px;padding:4px 6px}}';
    document.head.append(css);
  }
  let img = document.getElementById('panelLogo');
  const url = LOGOS[st.id];
  if (!url) { if (img) img.hidden = true; return; }
  if (!img) {
    img = document.createElement('img');
    img.id = 'panelLogo'; img.className = 'panel-logo'; img.decoding = 'async';
    const title = $('panelTitle');
    title.after(img);
  }
  img.src = url; img.alt = `${LOGO_NAMES[st.id] || st.sign} logo`; img.hidden = false;
}

export function makeUI({ onRide, onGame, onPanelClose }) {
  const strip = $('strip');
  const stops = stations.map((st, i) => `<button class="stop" type="button" data-ride="${i}" style="left:${(st.u * 100).toFixed(2)}%"${st.id === 'next' ? ' data-end' : ''}><span>${esc(st.short)}${st.city ? `<small>${esc(st.city)}</small>` : ''}</span></button>`).join('');
  strip.innerHTML = `<div class="strip-in"><div class="strip-line"></div>${stops}<div class="tram" id="tram" title="The ION"></div><div class="you" id="you" title="You"></div></div>`;
  const tram = $('tram'), you = $('you');
  let promptKey = null;
  const stopEls = [...strip.querySelectorAll('.stop')];

  // List view: the whole line as a readable timetable
  $('listBody').innerHTML = stations.map((st) => `
    <article class="row">
      <span class="bullet" aria-hidden="true"></span>
      <div>
        <h3>${esc(st.sign)}</h3>
        <div class="panel-copy">${stationHTML(st, { inList: true })}</div>
      </div>
    </article>`).join('');

  let lastFocus = null;
  const panel = $('panel');
  const ui = {
    panelOpen: false,
    listOpen: false,
    openStation(i) {
      const st = stations[i];
      $('panelTitle').textContent = st.sign;
      panelLogo(st);
      $('panelBody').innerHTML = stationHTML(st);
      $('panelBody').scrollTop = 0;
      lastFocus = document.activeElement;
      panel.hidden = false; ui.panelOpen = true;
      $('panelClose').focus({ preventScroll: true });
    },
    closePanel() {
      if (!ui.panelOpen) return;
      panel.hidden = true; ui.panelOpen = false;
      onPanelClose?.();
      lastFocus?.focus?.({ preventScroll: true });
    },
    openList() { $('list').hidden = false; ui.listOpen = true; $('listClose').focus(); },
    closeList() { $('list').hidden = true; ui.listOpen = false; $('listBtn').focus(); },
    setTram(s01, dir) {
      tram.style.left = `${(s01 * 100).toFixed(2)}%`;
      tram.classList.toggle('rev', dir < 0);
    },
    setStops(here, visited) {
      stopEls.forEach((el, i) => {
        el.classList.toggle('here', i === here);
        el.classList.toggle('seen', visited.has(i));
      });
    },
    keepVisible() {
      const r = (you.hidden ? tram : you).getBoundingClientRect(), sr = strip.getBoundingClientRect();
      if (r.left < sr.left + 40 || r.right > sr.right - 40) strip.scrollLeft += r.left - (sr.left + sr.width / 2);
    },
    // the card above the line map: what you can do right where you stand
    prompt(p) {
      const card = $('prompt');
      if (!p) { if (!card.hidden) { card.hidden = true; promptKey = null; } return; }
      if (p.key === promptKey) return;
      promptKey = p.key;
      $('promptTitle').textContent = p.title;
      const box = $('promptActs');
      box.replaceChildren(...p.actions.map((a, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = a.label;
        if (a.ghost) b.className = 'ghost'; else if (p.actions.length === 1 || i === 0) b.className = 'go';
        b.addEventListener('click', () => a.run());
        return b;
      }));
      if (p.actions.length === 1 && !matchMedia('(pointer: coarse)').matches) box.insertAdjacentHTML('beforeend', '<kbd>E</kbd>');
      card.classList.toggle('many', p.actions.length > 2);
      card.hidden = false;
    },
    setYou(u) {
      you.hidden = u == null;
      if (u != null) you.style.left = `${(u * 100).toFixed(2)}%`;
    },
    tally(visited, played) {
      $('tally').innerHTML = `Visited ${visited} of ${stations.length}<br>Played ${played} of ${Object.keys(games).length}`;
    },
  };

  // One click handler for every ride, game and copy button on the page
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ride != null) { ui.closePanel(); ui.listOpen && ui.closeList(); onRide(+b.dataset.ride); }
    else if (b.dataset.game) onGame(b.dataset.game);
    else if (b.dataset.copy) {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Email copied'; }
      catch { b.textContent = b.dataset.copy; }
      setTimeout(() => { b.textContent = 'Copy email'; }, 2400);
    }
  });
  $('panelClose').addEventListener('click', () => ui.closePanel());
  $('listBtn').addEventListener('click', () => ui.openList());
  $('listClose').addEventListener('click', () => ui.closeList());
  return ui;
}
