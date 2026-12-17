import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { PH, HD_SETS, HD_COMMON, HD_NIGHT } from '../config.js';
import { G } from '../state.js';
import { $ } from '../utils.js';

// =====================================================================
//  ASSETS EN LIGNE (Poly Haven, CC0) : HDRI + textures PBR
//  HD est rempli par loadHD() ; un champ vide = on garde les textures du jeu.
// =====================================================================
export const HD = {};

const texLoader = new THREE.TextureLoader(); texLoader.setCrossOrigin('anonymous');
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
const loadTex = url => new Promise(res => texLoader.load(url, t => res(t), undefined, () => res(null)));
const loadHdr = url => new Promise(res => new RGBELoader().load(url, t => res(t), undefined, () => res(null)));

async function loadPBR(names, res, pbr, status) {
  for (const n of names) {
    const base = `${PH}Textures/jpg/${res}/${n}/${n}_`;
    const map = await withTimeout(loadTex(`${base}diff_${res}.jpg`), 12000);
    if (!map) continue;
    map.colorSpace = THREE.SRGBColorSpace;
    const set = { map, name: n };
    if (pbr) {
      const [nor, rough] = await Promise.all([withTimeout(loadTex(`${base}nor_gl_${res}.jpg`), 12000), withTimeout(loadTex(`${base}rough_${res}.jpg`), 12000)]);
      set.normalMap = nor; set.roughnessMap = rough;
    }
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (set[k]) { set[k].wrapS = set[k].wrapT = THREE.RepeatWrapping; set[k].anisotropy = G.Q.aniso; }
    status(n);
    return set;
  }
  return null;
}

export async function loadHD(trackId, night) {
  for (const k in HD) delete HD[k];
  const Q = G.Q;
  if (!Q.hd) return;
  const res = Q.hd === 2 ? '2k' : '1k';
  const set = HD_SETS[trackId], sub = $('loadSub');
  let done = 0; const total = Q.pbr ? 5 : 3;
  const status = n => { done++; sub.textContent = `Assets HD Poly Haven : ${done}/${total} (${n})`; };
  sub.style.display = 'block'; sub.textContent = 'Téléchargement des assets HD (Poly Haven)…';
  const hdriTask = (async () => {
    for (const n of (night ? HD_NIGHT : set.hdri)) {
      const t = await withTimeout(loadHdr(`${PH}HDRIs/hdr/${res}/${n}_${res}.hdr`), 15000);
      if (t) { t.mapping = THREE.EquirectangularReflectionMapping; status(n); return t; }
    }
    return null;
  })();
  const jobs = [hdriTask, loadPBR(set.ground, res, Q.pbr, status), loadPBR(set.road, res, Q.pbr, status)];
  if (Q.pbr) jobs.push(loadPBR(HD_COMMON.rock, '1k', true, status), loadPBR(HD_COMMON.bark, '1k', true, status));
  const [hdri, ground, road, rock, bark] = await withTimeout(Promise.all(jobs), 40000) || [];
  Object.assign(HD, { hdri, ground, road, rock, bark });
  const ok = Object.values(HD).filter(Boolean).length;
  sub.textContent = ok ? `${ok} asset(s) HD chargé(s) ✔` : 'Assets HD indisponibles (hors ligne ?) : textures du jeu utilisées.';
}
