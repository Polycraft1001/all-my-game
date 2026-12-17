import { NS } from '../config.js';
import { G, S } from '../state.js';
import { $, clamp } from '../utils.js';
import { W, jumps, turnAt } from '../world/track.js';
import { showMsg } from '../ui/hud.js';

// =====================================================================
//  COPILOTE : notes de rallye calculées à partir de la courbure du circuit
// =====================================================================
const notes = [];
const gradeOf = a => a > 2.0 ? 0 : a > 1.4 ? 1 : a > 1.0 ? 2 : a > 0.72 ? 3 : a > 0.5 ? 4 : a > 0.36 ? 5 : 6;

export function buildNotes() {
  const avgSp = W.avgSp, c = new Float32Array(NS);
  for (let i = 0; i < NS; i++) c[i] = turnAt(i, 10);
  let s0 = 0; for (let k = 0; k < NS; k++) if (Math.abs(c[k]) < 0.15) { s0 = k; break; }
  let inC = false, st = 0, peak = 0, sign = 0;
  for (let k = 1; k <= NS; k++) {
    const i = (s0 + k) % NS, v = c[i];
    if (!inC) { if (Math.abs(v) > 0.3) { inC = true; st = i; peak = Math.abs(v); sign = Math.sign(v); } }
    else {
      peak = Math.max(peak, Math.abs(v));
      if (Math.abs(v) < 0.22 || Math.sign(v) !== sign) {
        inC = false;
        const len = ((i - st + NS) % NS) * avgSp;
        notes.push({ i: st, dir: sign < 0 ? 'Gauche' : 'Droite', grade: gradeOf(peak), long: len > 70, t: -99 });
        if (Math.abs(v) > 0.3) { inC = true; st = i; peak = Math.abs(v); sign = Math.sign(v); }
      }
    }
  }
  for (const J of jumps) notes.push({ i: (J.i - 6 + NS) % NS, jump: true, t: -99 });
  notes.sort((a, b) => a.i - b.i);
}

function noteText(n) {
  if (n.jump) return 'Saut !';
  if (n.grade === 0) return 'Épingle ' + n.dir.toLowerCase();
  return n.dir + ' ' + n.grade + (n.long ? ' longue' : '');
}
const noteIcon = n => n.jump ? '⤴' : n.dir === 'Gauche' ? (n.grade === 0 ? '↶' : '◀') : (n.grade === 0 ? '↷' : '▶');

let frVoice = null;
export function say(text) {
  if (!G.copilot || G.muted || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR'; u.rate = 1.25; u.pitch = 0.9; u.volume = 0.9;
    if (!frVoice) frVoice = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang)) || null;
    if (frVoice) u.voice = frVoice;
    speechSynthesis.speak(u);
  } catch (e) { /* synthèse vocale indisponible */ }
}

export function toggleCopilot() {
  G.copilot = !G.copilot; localStorage.setItem('frd_cop', G.copilot ? '1' : '0');
  showMsg(G.copilot ? 'COPILOTE ACTIVÉ' : 'COPILOTE COUPÉ', 1, '#9fe3ff');
  if (!G.copilot && window.speechSynthesis) speechSynthesis.cancel();
}

export function updateNotes(dt, speed) {
  if (G.noteT > 0) { G.noteT -= dt; if (G.noteT <= 0) $('note').style.opacity = 0; }
  if (!G.copilot || G.state !== 'race' || !notes.length) return;
  const avgSp = W.avgSp, lead = clamp(speed * 2.3, 45, 110);
  for (let k = 0; k < notes.length; k++) {
    const n = notes[k], ahead = ((n.i - S.idx + NS) % NS) * avgSp;
    if (ahead <= 0 || ahead > lead || G.elapsed - n.t < 20) continue;
    n.t = G.elapsed;
    let txt = noteText(n), ico = noteIcon(n);
    const m = notes[(k + 1) % notes.length], gap = ((m.i - n.i + NS) % NS) * avgSp;
    if (m !== n && gap < 40) { m.t = G.elapsed; txt += ', puis ' + noteText(m).toLowerCase(); ico += ' ' + noteIcon(m); }
    $('noteIco').textContent = ico; $('noteTxt').textContent = txt.toUpperCase();
    $('note').style.opacity = 1; G.noteT = 2.2;
    say(txt);
    break;
  }
}
