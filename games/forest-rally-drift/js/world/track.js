import * as THREE from 'three';
import { ROAD_W, NS, WATER_Y, TG, CELL } from '../config.js';
import { G } from '../state.js';
import { smooth, gkey } from '../utils.js';

// =====================================================================
//  DONNÉES DU CIRCUIT (construites une fois par partie)
// =====================================================================
export const W = { pts: [], tans: [], avgSp: 1, sun: null, sky: null, water: null, specMeshes: [] };
export const trackGrid = new Map();
export const obsGrid = new Map();
export const jumps = [], zones = [], clearPts = [], spectators = [], pads = [], tvCams = [];
export const SUN_OFF = new THREE.Vector3();

// --- relief ---
export function terrainH(x, z) {
  const T = G.T;
  let h = T.hills * (5 * Math.sin(x * 0.011) * Math.cos(z * 0.009) + 2.5 * Math.sin(x * 0.023 + z * 0.017 + 1.3) + 1.1 * Math.cos(x * 0.041 - z * 0.037));
  const d = Math.hypot(x, z);
  if (T.lake) {
    const L = T.lake;
    const shore = 1 - smooth(L * 1.1, L * 1.6, d);
    h = h * (1 - shore) + (Math.abs(h) * 0.5 + 0.6) * shore; // rives au-dessus de l'eau
    const w = 1 - smooth(L * 0.75, L * 1.05, d);
    h = h * (1 - w) - 6 * w; // cuvette du lac
  }
  if (d > 470) h += (d - 470) * (d - 470) * 0.0025;
  return h;
}
// distance au centre de la piste (grille spatiale)
export function trackDist(x, z) {
  const pts = W.pts, cx = Math.floor(x / TG), cz = Math.floor(z / TG); let best = 1e12;
  for (let ix = cx - 2; ix <= cx + 2; ix++) for (let iz = cz - 2; iz <= cz + 2; iz++) {
    const l = trackGrid.get(gkey(ix, iz)); if (!l) continue;
    for (const i of l) { const dx = pts[i].x - x, dz = pts[i].z - z, d = dx * dx + dz * dz; if (d < best) best = d; }
  }
  return best < 1e12 ? Math.sqrt(best) : 99;
}
export function rampH(x, z) {
  for (const J of jumps) {
    const dx = x - J.p.x, dz = z - J.p.z;
    const s = dx * J.t.x + dz * J.t.z; if (s <= 0 || s >= J.L) continue;
    const l = dx * J.n.x + dz * J.n.z; if (Math.abs(l) > J.W / 2) continue;
    return J.H * (s / J.L) ** 2;
  }
  return 0;
}
export function groundAt(x, z) {
  return terrainH(x, z) + 0.12 * (1 - smooth(ROAD_W / 2 - 0.5, ROAD_W / 2 + 0.5, trackDist(x, z))) + rampH(x, z);
}
export function nearestGlobal(x, z) {
  const pts = W.pts; let best = 1e12, bi = 0;
  for (let i = 0; i < NS; i++) { const dx = pts[i].x - x, dz = pts[i].z - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  return [bi, Math.sqrt(best)];
}
export function nearestLocal(x, z, from) {
  const pts = W.pts; let best = 1e12, bi = from;
  for (let k = -45; k <= 45; k++) {
    const i = (from + k + NS) % NS, dx = pts[i].x - x, dz = pts[i].z - z, d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = i; }
  }
  const d = Math.sqrt(best);
  return d > 35 ? nearestGlobal(x, z) : [bi, d];
}
export function turnAt(i, k) {
  const tans = W.tans, a = tans[(i - k + NS) % NS], b = tans[(i + k) % NS];
  return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z);
}
export const inZone = i => zones.some(z => ((i - z.a + NS) % NS) <= ((z.b - z.a + NS) % NS));
export const isClear = (x, z) => { for (const c of clearPts) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz < c.r * c.r) return false; } return true; };
// soft = petit objet (piquet, barrière, poteau) : on glisse dessus sans "crash"
export function addObstacle(x, z, r, h, soft = false) {
  const k = gkey(Math.floor(x / CELL), Math.floor(z / CELL));
  if (!obsGrid.has(k)) obsGrid.set(k, []);
  obsGrid.get(k).push({ x, z, r, y: terrainH(x, z), h, soft });
}
// point à gauche (s = -1) ou à droite (s = 1) de la piste, à "off" mètres du centre
export const side = (i, s, off) => { const p = W.pts[i], t = W.tans[i]; return [p.x - t.z * s * off, p.z + t.x * s * off]; };

// =====================================================================
//  CONSTRUCTION DU TRACÉ + tremplins + pads de boost
// =====================================================================
export function buildTrack() {
  const T = G.T, ctrl = [];
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, r = T.shape(a); ctrl.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const pts = curve.getSpacedPoints(NS); pts.pop();
  const tans = pts.map((p, i) => { const a = pts[(i - 1 + NS) % NS], b = pts[(i + 1) % NS]; return new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(); });
  W.pts = pts; W.tans = tans; W.avgSp = curve.getLength() / NS;
  const avgSp = W.avgSp;
  pts.forEach((p, i) => { const k = gkey(Math.floor(p.x / TG), Math.floor(p.z / TG)); if (!trackGrid.has(k)) trackGrid.set(k, []); trackGrid.get(k).push(i); });

  // tremplins : on cherche une portion droite près de la position voulue
  for (const f of T.jumps) {
    const base = Math.floor(f * NS); let bi = base, best = 1e9;
    for (let k = -80; k <= 80; k++) {
      const i = (base + k + NS) % NS;
      const c = Math.abs(turnAt(i, 15)) + Math.abs(turnAt((i + 20) % NS, 15));
      if (c < best) { best = c; bi = i; }
    }
    const t = tans[bi].clone();
    const J = { i: bi, p: pts[bi].clone(), t, n: new THREE.Vector3(-t.z, 0, t.x), L: 12 * T.js, H: 2.3 * T.js, W: ROAD_W - 1 };
    jumps.push(J);
    zones.push({ a: (bi - 30 + NS) % NS, b: (bi + Math.round((J.L + 50) / avgSp)) % NS });
  }
  zones.push({ a: NS - 25, b: 25 });

  // pads de boost : un avant chaque tremplin (pour voler plus loin) + répartis tout au long du circuit
  const nearJump = i => jumps.some(J => { const d = (i - J.i + NS) % NS; return d < Math.round((J.L + 12) / avgSp) || d > NS - 12; });
  const cand = [];
  for (const J of jumps) cand.push([(J.i - Math.round(45 / avgSp) + NS) % NS, 0]);
  const NB = 9, lat = [-3.2, 3.2, 0];
  for (let k = 0; k < NB; k++) cand.push([Math.floor((k + 0.5) / NB * NS), lat[k % 3]]);
  for (const [i, o] of cand) {
    if (i < 30 || i > NS - 20 || nearJump(i)) continue;
    if (pads.some(P => { const d = Math.abs(P.i - i); return Math.min(d, NS - d) < 40; })) continue;
    const t = tans[i], n = new THREE.Vector3(-t.z, 0, t.x);
    pads.push({ i, p: new THREE.Vector3(pts[i].x + n.x * o, 0, pts[i].z + n.z * o), t: t.clone(), n, hl: 3.5, hw: 2.6, cool: 0 });
  }
}

// caméras TV posées le long du circuit (côté extérieur des virages)
export function buildTVCams() {
  const T = G.T, step = Math.max(40, Math.round(110 / W.avgSp));
  for (let i = 0; i < NS; i += step) {
    const s = turnAt(i, 10) < 0 ? 1 : -1;
    const [x, z] = side(i, s, ROAD_W / 2 + 10);
    if (trackDist(x, z) < ROAD_W / 2 + 6) continue;
    tvCams.push({ i, x, z, y: Math.max(terrainH(x, z), T.lake ? WATER_Y : -99) + 4.5 });
    clearPts.push({ x, z, r: 6 });
  }
}
