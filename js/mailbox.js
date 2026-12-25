// A red street mailbox at the Waterloo station. Walk up, press E, write to Jaden.
import * as THREE from 'three';

const EMAIL = 'j9cho@uwaterloo.ca';
const SUBJECT = 'Hello from your portfolio';
const RED = 0xC8202F, DARK = 0x1E2327, SNOW = 0xF5F8FA;

function mat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...extra }); }
function part(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}

function mailboxMesh() {
  const g = new THREE.Group();
  const red = mat(RED), dark = mat(DARK), snow = mat(SNOW, { roughness: 0.95 }), white = mat(0xffffff);
  // legs and foot plate
  part(new THREE.BoxGeometry(1.25, 0.12, 0.95), dark, g, 0, 0.06, 0);
  for (const x of [-0.42, 0.42]) part(new THREE.BoxGeometry(0.14, 0.5, 0.14), dark, g, x, 0.37, 0);
  // body: a chunky box with a half-round top
  part(new THREE.BoxGeometry(1.2, 1.15, 0.9), red, g, 0, 1.2, 0);
  part(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), red, g, 0, 1.775, 0);
  // snow cap on the dome
  part(new THREE.CylinderGeometry(0.64, 0.64, 0.94, 12, 1, false, Math.PI * 0.18, Math.PI * 0.64).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), snow, g, 0, 1.79, 0);
  // slot plate and slot, on the +z face
  part(new THREE.BoxGeometry(0.86, 0.26, 0.05), dark, g, 0, 1.55, 0.46);
  part(new THREE.BoxGeometry(0.66, 0.06, 0.06), mat(0x05080A), g, 0, 1.55, 0.49);
  // white band and a little letter badge
  part(new THREE.BoxGeometry(1.22, 0.1, 0.92), white, g, 0, 0.95, 0);
  part(new THREE.BoxGeometry(0.4, 0.26, 0.04), white, g, 0, 1.22, 0.47);
  part(new THREE.BoxGeometry(0.3, 0.025, 0.02), red, g, 0, 1.28, 0.495);
  // a little drift of snow at the foot
  const drift = part(new THREE.SphereGeometry(0.6, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), snow, g, -0.55, 0, -0.35);
  drift.scale.set(1, 0.35, 0.8);
  return g;
}

function injectCSS() {
  if (document.getElementById('mailCSS')) return;
  const s = document.createElement('style'); s.id = 'mailCSS';
  s.textContent = `
.mail-back{position:fixed;inset:0;z-index:40;background:rgba(15,22,30,.45);display:flex;align-items:center;justify-content:center;padding:16px}
.mail-back[hidden]{display:none}
.mail-card{width:min(460px,100%);max-height:calc(100% - 32px);overflow:auto;background:var(--card,#fff);color:var(--ink,#1E2327);border-radius:14px;box-shadow:0 20px 60px rgba(15,22,30,.28);font-family:var(--font,'Overpass',system-ui,sans-serif)}
.mail-head{display:flex;align-items:center;gap:12px;background:#1E2327;color:#fff;padding:14px 16px 14px 18px;border-radius:14px 14px 0 0;box-shadow:inset 0 -5px 0 #D62839}
.mail-head h2{margin:0;font-size:22px;font-weight:900;flex:1;line-height:1.1}
.mail-head .mail-x{min-height:36px;min-width:36px;padding:0;border-radius:999px;background:transparent;color:#fff;border:1.5px solid #3A4650;font-size:20px;line-height:1;cursor:pointer}
.mail-head .mail-x:hover{border-color:#fff}
.mail-form{padding:16px 18px 18px;display:grid;gap:12px}
.mail-form p.mail-note{margin:0;font-size:14px;color:var(--soft,#59636B)}
.mail-form label{display:grid;gap:4px;font-weight:700;font-size:14px}
.mail-form label small{font-weight:600;color:var(--soft,#59636B)}
.mail-form input,.mail-form textarea{font:16px/1.4 var(--font,'Overpass',system-ui,sans-serif);color:var(--ink,#1E2327);background:var(--card,#fff);border:1.5px solid var(--rule,#DDE3E7);border-radius:8px;padding:9px 11px;width:100%;box-sizing:border-box}
.mail-form textarea{min-height:120px;resize:vertical}
.mail-form input:focus,.mail-form textarea:focus{outline:3px solid #D62839;outline-offset:1px;border-color:#D62839}
.mail-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mail-acts button{min-height:44px;padding:0 18px;border-radius:999px;font-weight:700;font-size:15px;cursor:pointer}
.mail-acts .mail-send{background:#D62839;color:#fff;border:1.5px solid #D62839}
.mail-acts .mail-send:hover{background:#B61F2F;border-color:#B61F2F}
.mail-err{margin:0;color:var(--line-ink,#B61F2F);font-size:14px;font-weight:700;min-height:1em}
`;
  document.head.append(s);
}

function buildDialog(say) {
  injectCSS();
  const back = document.createElement('div');
  back.className = 'mail-back'; back.hidden = true;
  back.innerHTML = `
<div class="mail-card" role="dialog" aria-modal="true" aria-labelledby="mailTitle" aria-describedby="mailNote">
  <div class="mail-head"><h2 id="mailTitle">Write to Jaden</h2><button type="button" class="mail-x" aria-label="Close">&times;</button></div>
  <form class="mail-form" novalidate>
    <p class="mail-note" id="mailNote">This opens your own mail app with the letter ready to send to ${EMAIL}.</p>
    <label>Your name<input name="name" autocomplete="name" required></label>
    <label>Your email <small>(optional)</small><input name="email" type="email" autocomplete="email"></label>
    <label>Message<textarea name="msg" required></textarea></label>
    <p class="mail-err" role="alert"></p>
    <div class="mail-acts"><button type="submit" class="mail-send">Send</button><button type="button" class="mail-copy">Copy email address</button></div>
  </form>
</div>`;
  document.body.append(back);
  const card = back.querySelector('.mail-card'), form = back.querySelector('form');
  const err = back.querySelector('.mail-err'), copyBtn = back.querySelector('.mail-copy');
  let returnTo = null;

  const focusables = () => [...card.querySelectorAll('button, input, textarea')].filter((el) => !el.disabled);
  function open() {
    if (!back.hidden) return;
    returnTo = document.activeElement;
    err.textContent = '';
    back.hidden = false;
    form.elements.name.focus();
  }
  function close() {
    if (back.hidden) return;
    back.hidden = true;
    const to = returnTo && document.contains(returnTo) ? returnTo : document.getElementById('world');
    to?.focus?.({ preventScroll: true });
    returnTo = null;
  }
  back.addEventListener('keydown', (e) => {
    e.stopPropagation();   // keep the world's key handler out of it
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const f = focusables(), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  back.addEventListener('keyup', (e) => e.stopPropagation());
  back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
  back.querySelector('.mail-x').addEventListener('click', close);
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(EMAIL); copyBtn.textContent = 'Copied'; }
    catch { copyBtn.textContent = EMAIL; }
    setTimeout(() => { copyBtn.textContent = 'Copy email address'; }, 1800);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim(), from = form.elements.email.value.trim(), msg = form.elements.msg.value.trim();
    if (!msg) { err.textContent = 'Write a message first.'; form.elements.msg.focus(); return; }
    if (!name) { err.textContent = 'Add your name so Jaden knows who wrote.'; form.elements.name.focus(); return; }
    const body = `${msg}\n\n— ${name}${from ? ` (${from})` : ''}`;
    const href = `mailto:${EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
    close();
    form.reset();
    location.href = href;
    say('Letter sent', 'Your mail app should open now');
  });
  return { open, close, get isOpen() { return !back.hidden; } };
}

export function buildMailbox(ctx) {
  const { world, player, sound, say } = ctx;
  const g = world.stationGroups[0];
  const box = mailboxMesh();
  box.position.set(-6, 0, -16.5); box.scale.setScalar(1.15);
  // slot (+z) faces the platform
  g.add(box);
  g.updateWorldMatrix(true, true);
  const at = new THREE.Vector3().setFromMatrixPosition(box.matrixWorld);
  world.circles.push({ x: at.x, z: at.z, r: 0.95 });

  let dialog = null;
  const near = () => Math.hypot(player.pos.x - at.x, player.pos.z - at.z) < 3.4;
  const prompt = {
    key: 'mailbox', title: 'Mailbox',
    actions: [{ label: 'Write to Jaden', run: () => { dialog ||= buildDialog(say); sound?.chime?.(); dialog.open(); } }],
  };

  return {
    update() {},
    prompt() { return near() && !dialog?.isOpen ? prompt : null; },
    key() { return false; },
  };
}
