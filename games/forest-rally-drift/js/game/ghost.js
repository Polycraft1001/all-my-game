import { G, S } from '../state.js';
import { cloneCar } from '../car/car.js';
import { NET } from '../net/multiplayer.js';

// =====================================================================
//  FANTÔME DU RECORD (mode contre-la-montre)
//  Position enregistrée toutes les 0,1 s : x, y, z, cap (4 nombres)
// =====================================================================
export const GH = { rec: [], best: null, mesh: null };

export function buildBestGhost() {
  if (NET.on || G.MODE !== 'libre') return;
  try { const s = localStorage.getItem('frd_ghost_' + G.T.id); if (s) GH.best = JSON.parse(s); } catch (e) { GH.best = null; }
  GH.mesh = cloneCar(0x9fe3ff, 'RECORD', 'rgba(10,40,60,.6)', '#bff0ff', true).g;
}

// enregistre ma position pendant le tour en cours
export function recordGhost() {
  if (!GH.mesh) return;
  if (G.lapTime >= GH.rec.length / 4 * 0.1) GH.rec.push(+S.x.toFixed(2), +S.y.toFixed(2), +S.z.toFixed(2), +S.h.toFixed(3));
}

// fin de tour : si c'est un record, le tour devient le nouveau fantôme
export function endLapGhost(isRecord) {
  if (GH.mesh && isRecord) {
    GH.best = GH.rec;
    try { localStorage.setItem('frd_ghost_' + G.T.id, JSON.stringify(GH.rec)); } catch (e) { /* stockage plein */ }
  }
  GH.rec = [];
}

export function updateBestGhost() {
  const m = GH.mesh;
  if (!m) return;
  const r = GH.best, k = G.lapTime / 0.1, i = Math.floor(k), f = k - i;
  if (!r || G.state !== 'race' || (i + 1) * 4 + 3 >= r.length) { m.visible = false; return; }
  const a = i * 4, b = a + 4;
  let dh = r[b + 3] - r[a + 3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  m.position.set(r[a] + (r[b] - r[a]) * f, r[a + 1] + (r[b + 1] - r[a + 1]) * f, r[a + 2] + (r[b + 2] - r[a + 2]) * f);
  m.rotation.set(0, r[a + 3] + dh * f, 0, 'YXZ');
  m.visible = (m.position.x - S.x) ** 2 + (m.position.z - S.z) ** 2 > 9;
}
