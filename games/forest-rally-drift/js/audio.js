import { G, S } from './state.js';

// =====================================================================
//  AUDIO (Web Audio, 100 % synthétisé : aucun fichier à télécharger)
// =====================================================================
let audio = null;

export function initAudio() {
  if (audio) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
  const o2 = ctx.createOscillator(); o2.type = 'square';
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
  const eg = ctx.createGain(); eg.gain.value = 0.08;
  o1.connect(filt); o2.connect(filt); filt.connect(eg); eg.connect(master);
  // sifflement du turbo
  const o3 = ctx.createOscillator(); o3.type = 'sine';
  const tg = ctx.createGain(); tg.gain.value = 0;
  o3.connect(tg); tg.connect(master);
  // bruit (glisse des pneus)
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.5;
  const sg = ctx.createGain(); sg.gain.value = 0;
  noise.connect(bp); bp.connect(sg); sg.connect(master);
  o1.start(); o2.start(); o3.start(); noise.start();
  audio = { ctx, master, o1, o2, o3, tg, filt, eg, sg, noiseBuf: buf };
}

export function resumeAudio() { if (audio && audio.ctx.state === 'suspended') audio.ctx.resume(); }

export function updateAudio(rpm, thr, slip) {
  if (!audio) return;
  const t = audio.ctx.currentTime, f = 55 + rpm * 150;
  audio.o1.frequency.setTargetAtTime(f, t, 0.05);
  audio.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  audio.filt.frequency.setTargetAtTime(500 + rpm * 1400 + thr * 500, t, 0.05);
  audio.eg.gain.setTargetAtTime(0.05 + thr * 0.05, t, 0.1);
  audio.o3.frequency.setTargetAtTime(1800 + rpm * 2600, t, 0.08);
  audio.tg.gain.setTargetAtTime(thr * rpm * 0.012 + (S.boost > 0 ? 0.01 : 0), t, 0.15);
  audio.sg.gain.setTargetAtTime(slip, t, 0.08);
  audio.master.gain.setTargetAtTime(G.muted ? 0 : 0.5, t, 0.05);
}

export function thud(force) {
  if (!audio) return;
  const t = audio.ctx.currentTime, o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
  g.gain.setValueAtTime(G.muted ? 0.0001 : Math.max(0.0001, Math.min(0.6, force / 25)), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.3);
}

// "whoosh" quand on prend un boost
export function boostSfx() {
  if (!audio || G.muted) return;
  const t = audio.ctx.currentTime, o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.35);
  g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.5);
}

// bip des feux de départ
export function beep(f, dur) {
  if (!audio || G.muted) return;
  const t = audio.ctx.currentTime, o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = 'square'; o.frequency.value = f;
  g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + dur);
}

// soufflet de turbo + pétarades à l'échappement
export function popSfx() {
  if (!audio || G.muted) return;
  const ctx = audio.ctx, t0 = ctx.currentTime;
  const n = ctx.createBufferSource(); n.buffer = audio.noiseBuf;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(3500, t0); hp.frequency.exponentialRampToValueAtTime(1200, t0 + 0.4);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
  n.connect(hp); hp.connect(g); g.connect(audio.master); n.start(t0, Math.random()); n.stop(t0 + 0.5);
  const k = 2 + Math.floor(Math.random() * 3);
  let t = t0 + 0.05;
  for (let i = 0; i < k; i++) {
    t += 0.04 + Math.random() * 0.08;
    const s = ctx.createBufferSource(); s.buffer = audio.noiseBuf; s.playbackRate.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const gg = ctx.createGain(); gg.gain.setValueAtTime(0.55, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    s.connect(lp); lp.connect(gg); gg.connect(audio.master); s.start(t, Math.random()); s.stop(t + 0.07);
  }
}
