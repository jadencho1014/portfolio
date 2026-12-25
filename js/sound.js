// All sound is made in the browser; nothing plays until the visitor turns it on.
let ctx, rumble, rumbleGain, rumbleFilter, windGain, windFilter, on = false;

function boot() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  rumble = ctx.createBufferSource(); rumble.buffer = buf; rumble.loop = true;
  rumbleFilter = ctx.createBiquadFilter(); rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 200;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  rumble.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
  rumble.start();
  // wind: the same noise, high and breathy, swelling in a storm
  const wsrc = ctx.createBufferSource(); wsrc.buffer = buf; wsrc.loop = true; wsrc.playbackRate.value = 3.2;
  windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 600; windFilter.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  wsrc.connect(windFilter).connect(windGain).connect(ctx.destination);
  wsrc.start();
}

export const sound = {
  get on() { return on; },
  async toggle() {
    try {
      boot();
      on = !on;
      if (on) await ctx.resume(); else { rumbleGain.gain.value = 0; windGain.gain.value = 0; }
    } catch { on = false; }
    return on;
  },
  speed(v) {
    if (!on || !ctx) return;
    const k = Math.min(1, Math.abs(v) / 26);
    rumbleGain.gain.setTargetAtTime(k * 0.22, ctx.currentTime, 0.15);
    rumbleFilter.frequency.setTargetAtTime(140 + k * 520, ctx.currentTime, 0.2);
  },
  wind(k) {
    if (!on || !ctx) return;
    const t = ctx.currentTime, gust = 0.65 + 0.35 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    windGain.gain.setTargetAtTime(k * 0.5 * gust, t, 0.3);
    windFilter.frequency.setTargetAtTime(450 + gust * 500, t, 0.3);
  },
  tone(freq, dur = 0.12, type = 'sine', vol = 0.12, when = 0) {
    if (!on || !ctx) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  },
  chime() { this.tone(659.3, 0.7, 'triangle', 0.16); this.tone(523.3, 0.9, 'triangle', 0.16, 0.42); },
  bell(vol = 1) { if (vol < 0.05) return; this.tone(1568, 0.5, 'sine', 0.1 * vol); this.tone(1568, 0.6, 'sine', 0.1 * vol, 0.22); },
  step() {
    if (!on || !ctx) return;
    const t = ctx.currentTime, len = Math.floor(ctx.sampleRate * 0.07), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = b; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 500; f.Q.value = 0.8; g.gain.value = 0.16;
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  },
  good() { this.tone(880, 0.12, 'square', 0.05); this.tone(1320, 0.14, 'square', 0.05, 0.07); },
  honk() { this.tone(340, 0.16, 'sawtooth', 0.07); this.tone(300, 0.22, 'sawtooth', 0.07, 0.17); },
  bad() { this.tone(180, 0.25, 'sawtooth', 0.06); },
};
