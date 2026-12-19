// Son moteur SYNTHÉTISÉ (Web Audio, aucun fichier) : provisoire, en attendant des samples sous licence.
// 4 cylindres 4 temps → 2 explosions par tour : fréquence d'allumage = tr/min / 60 × 2.
// Les navigateurs bloquent l'audio avant une action de l'utilisateur : démarrage au premier appui.
const VOLUME = 0.6; // volume général 0..1

export class EngineSound {
  constructor() {
    this.ctx = null;
    this.nodes = null;
    this.enabled = true;
    const unlock = () => this.#start();
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('pointerdown', unlock, { once: true });
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.ctx && this.enabled) this.ctx.resume();
  }

  // À chaque frame. rpm (tr/min), load 0..1 (pied sur l'accélérateur, embrayé), limiter (coupure rupteur).
  update({ rpm, load, limiter }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this.nodes;
    const f = (rpm / 60) * 2 * (1 + (Math.random() - 0.5) * 0.012); // léger tremblement = moteur « vivant »
    for (const { osc, mult } of n.oscs) osc.frequency.setTargetAtTime(f * mult, t, 0.015);
    n.filter.frequency.setTargetAtTime(220 + rpm * 0.3 + load * 1400, t, 0.03); // en charge = plus rauque
    n.noiseFilter.frequency.setTargetAtTime(500 + rpm * 0.4, t, 0.05);
    n.noiseGain.gain.setTargetAtTime(0.03 + 0.12 * load * Math.min(1, rpm / 6000), t, 0.05);
    const vol = this.enabled ? (limiter ? 0.04 : 0.16 + 0.2 * load) * VOLUME : 0;
    n.master.gain.setTargetAtTime(vol, t, limiter ? 0.004 : 0.04); // rupteur : coupures sèches
  }

  #start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter(); // passe-bas : ouvre avec le régime et la charge
    filter.type = 'lowpass';
    filter.Q.value = 1.5;
    filter.connect(master);

    const shaper = ctx.createWaveShaper(); // saturation : grain d'échappement
    shaper.curve = saturationCurve(2.5);
    shaper.oversample = '2x';
    shaper.connect(filter);

    const oscs = [
      { type: 'sawtooth', mult: 1, gain: 0.45 }, // allumage
      { type: 'square', mult: 0.5, gain: 0.3 },  // demi-fréquence : rondeur, irrégularités
      { type: 'sawtooth', mult: 2, gain: 0.12 }, // harmonique aiguë
    ].map(({ type, mult, gain }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = 27 * mult;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(shaper);
      osc.start();
      return { osc, mult };
    });

    // Souffle d'admission : bruit blanc filtré.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.Q.value = 0.8;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(noiseFilter).connect(noiseGain).connect(master);
    noise.start();

    this.ctx = ctx;
    this.nodes = { master, filter, oscs, noiseFilter, noiseGain };
  }
}

function saturationCurve(k) {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}
