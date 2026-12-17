import { G, S, HUDV } from '../state.js';
import { $ } from '../utils.js';
import { W, jumps, pads } from '../world/track.js';
import { AI } from '../game/ai.js';
import { GH } from '../game/ghost.js';
import { NET } from '../net/multiplayer.js';

// =====================================================================
//  MESSAGES + FEUX DE DÉPART
// =====================================================================
export function showMsg(text, dur = 1.5, color = '#fff') {
  const m = $('msg'); m.textContent = text; m.style.color = color; m.style.opacity = 1; G.msgTimer = dur;
}
export function setLights(k) {
  const L = $('lights'); L.style.display = 'block';
  [...L.children].forEach((e, j) => { e.className = k === 'go' ? 'g' : j < k ? 'r' : ''; });
}

// =====================================================================
//  COMPTE-TOURS (canvas) avec jauge de nitro intégrée
// =====================================================================
const tacho = $('tacho'), tctx = tacho.getContext('2d');
export function drawTacho() {
  const c = tctx, cx = 115, cy = 115, R0 = 100, rpm = HUDV.rpm;
  c.clearRect(0, 0, 230, 230);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, A = v => a0 + (a1 - a0) * v;
  c.beginPath(); c.arc(cx, cy, R0 + 8, 0, 7); c.fillStyle = 'rgba(0,0,0,.42)'; c.fill();
  c.lineCap = 'butt'; c.lineWidth = 11;
  c.beginPath(); c.arc(cx, cy, R0 - 6, A(0), A(0.8)); c.strokeStyle = 'rgba(255,255,255,.13)'; c.stroke();
  c.beginPath(); c.arc(cx, cy, R0 - 6, A(0.8), A(1)); c.strokeStyle = 'rgba(255,50,30,.45)'; c.stroke();
  const shift = rpm > 0.93 && Math.floor(G.elapsed * 14) % 2 === 0;
  const gr = c.createLinearGradient(0, 230, 230, 0); gr.addColorStop(0, '#ffcf3a'); gr.addColorStop(1, '#ff3a1a');
  c.beginPath(); c.arc(cx, cy, R0 - 6, A(0), A(rpm)); c.strokeStyle = shift ? '#ffffff' : gr; c.shadowColor = '#ff7a2a'; c.shadowBlur = 14; c.stroke(); c.shadowBlur = 0;
  c.font = 'bold 13px Segoe UI, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 2;
  for (let k = 0; k <= 8; k++) {
    const a = A(k / 8), co = Math.cos(a), si = Math.sin(a);
    c.beginPath(); c.moveTo(cx + co * (R0 - 15), cy + si * (R0 - 15)); c.lineTo(cx + co * (R0 - 23), cy + si * (R0 - 23));
    c.strokeStyle = k >= 7 ? '#ff5a3a' : '#fff'; c.stroke();
    c.fillStyle = k >= 7 ? '#ff7a5a' : 'rgba(255,255,255,.85)'; c.fillText(k, cx + co * (R0 - 33), cy + si * (R0 - 33));
  }
  // aiguille
  const an = A(rpm);
  c.beginPath(); c.moveTo(cx + Math.cos(an) * 58, cy + Math.sin(an) * 58); c.lineTo(cx + Math.cos(an) * (R0 - 4), cy + Math.sin(an) * (R0 - 4));
  c.strokeStyle = '#ff5a2a'; c.lineWidth = 4; c.shadowColor = '#ff5a2a'; c.shadowBlur = 10; c.stroke(); c.shadowBlur = 0;
  // jauge de nitro dans l'ouverture du bas
  const n0 = Math.PI * 0.7, n1 = Math.PI * 0.3;
  c.lineWidth = 8;
  c.beginPath(); c.arc(cx, cy, R0 - 4, n0, n1, true); c.strokeStyle = 'rgba(90,209,255,.18)'; c.stroke();
  if (S.nitro > 0.002) {
    c.beginPath(); c.arc(cx, cy, R0 - 4, n0, n0 - (n0 - n1) * S.nitro, true);
    c.strokeStyle = S.nitroOn ? '#ffffff' : '#5ad1ff'; c.shadowColor = '#5ad1ff'; c.shadowBlur = S.nitroOn || S.nitro >= 0.999 ? 18 : 8; c.stroke(); c.shadowBlur = 0;
  }
}

// =====================================================================
//  MINI-CARTE (le fond est dessiné une seule fois)
// =====================================================================
const mm = $('minimap'), mctx = mm.getContext('2d'), mmBg = document.createElement('canvas');
mmBg.width = mmBg.height = 190;
let mmX = x => x, mmY = z => z;
export function buildMinimap() {
  const T = G.T, pts = W.pts;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const sc = 150 / Math.max(maxX - minX, maxZ - minZ);
  mmX = x => 95 + (x - (minX + maxX) / 2) * sc; mmY = z => 95 + (z - (minZ + maxZ) / 2) * sc;
  const c = mmBg.getContext('2d');
  if (T.lake) { c.fillStyle = T.ice ? 'rgba(200,225,245,.6)' : 'rgba(40,110,160,.7)'; c.beginPath(); c.arc(mmX(0), mmY(0), T.lake * 0.95 * sc, 0, 7); c.fill(); }
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 7; c.beginPath();
  pts.forEach((p, i) => i ? c.lineTo(mmX(p.x), mmY(p.z)) : c.moveTo(mmX(p.x), mmY(p.z))); c.closePath(); c.stroke();
  c.strokeStyle = '#d9b98a'; c.lineWidth = 4; c.stroke();
  c.fillStyle = '#fff'; c.fillRect(mmX(pts[0].x) - 4, mmY(pts[0].z) - 4, 8, 8);
  c.fillStyle = '#ffcf3a'; for (const J of jumps) { c.beginPath(); c.arc(mmX(J.p.x), mmY(J.p.z), 4.5, 0, 7); c.fill(); }
  c.fillStyle = '#5ad1ff'; for (const P of pads) { c.beginPath(); c.arc(mmX(P.p.x), mmY(P.p.z), 3, 0, 7); c.fill(); }
  mm.style.display = 'block';
}
export function drawMinimap() {
  mctx.clearRect(0, 0, 190, 190); mctx.drawImage(mmBg, 0, 0);
  if (NET.ghost && NET.ghost.visible) { // voiture de l'adversaire (bleue)
    mctx.save(); mctx.translate(mmX(NET.ghost.position.x), mmY(NET.ghost.position.z)); mctx.rotate(-NET.gh + Math.PI);
    mctx.fillStyle = '#3a8bff'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(5, 6); mctx.lineTo(-5, 6); mctx.closePath(); mctx.fill(); mctx.stroke();
    mctx.restore();
  }
  if (GH.mesh && GH.mesh.visible) { mctx.fillStyle = 'rgba(159,227,255,.8)'; mctx.beginPath(); mctx.arc(mmX(GH.mesh.position.x), mmY(GH.mesh.position.z), 4, 0, 7); mctx.fill(); }
  for (const a of AI) { mctx.fillStyle = a.css; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(mmX(a.x), mmY(a.z), 4.5, 0, 7); mctx.fill(); mctx.stroke(); }
  mctx.save(); mctx.translate(mmX(S.x), mmY(S.z)); mctx.rotate(-S.h + Math.PI);
  mctx.fillStyle = '#ff5a2a'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5;
  mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(5, 6); mctx.lineTo(-5, 6); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}
