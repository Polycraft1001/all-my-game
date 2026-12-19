// Routes et chemins (MAP.ways) : ligne centrale en spline, profil en long lissé, index spatial
// (voie la plus proche d'un point) et rubans texturés posés sur le terrain.
import * as THREE from 'three';
import { smoothstep } from './noise.js';
import { roadTexture, pathTexture, ROAD_TILE, PATH_TILE } from './textures.js';

const STEP = 2;      // m entre deux points de la ligne centrale
const BUCKET = 32;   // m, côté d'une case de l'index spatial
const JUNCTION = 15; // m sur lesquels une voie rejoint la hauteur d'une voie déjà construite
const LIFT = 0.04;   // m, ruban au-dessus du terrain (évite le scintillement)
const key = (bx, bz) => (bx + 4096) * 8192 + (bz + 4096);

export class Ways {
  // defs = MAP.ways ; baseHeight(x, z) = relief naturel (avant aplanissement).
  constructor(defs, baseHeight) {
    this.buckets = new Map(); // case → [way, i, way, i, …] (segment i → i+1)
    this.result = { way: null, dist: 0, height: 0 };
    this.list = [];
    for (const def of defs) {
      const way = this.#sample(def, baseHeight);
      this.list.push(way);
      this.#index(way);
    }
  }

  // Voie la plus proche de (x, z) dans son rayon d'influence, ou null.
  // Attention : l'objet renvoyé est réutilisé à chaque appel.
  nearest(x, z) {
    const list = this.buckets.get(key(Math.floor(x / BUCKET), Math.floor(z / BUCKET)));
    if (!list) return null;
    const res = this.result;
    let best = Infinity;
    for (let n = 0; n < list.length; n += 2) {
      const w = list[n];
      const i = list[n + 1];
      const ax = w.x[i];
      const az = w.z[i];
      const dx = w.x[i + 1] - ax;
      const dz = w.z[i + 1] - az;
      const len2 = dx * dx + dz * dz;
      let t = len2 > 0 ? ((x - ax) * dx + (z - az) * dz) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      const edge = d - w.half; // distance au bord : la voie la plus large gagne aux croisements
      if (d < w.reach && edge < best) {
        best = edge;
        res.way = w;
        res.dist = d;
        res.height = w.h[i] + (w.h[i + 1] - w.h[i]) * t;
      }
    }
    return best < Infinity ? res : null;
  }

  // Un ruban par voie. heightAt = hauteur finale du terrain.
  buildMeshes(heightAt) {
    const offset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const materials = {
      road: new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.9, ...offset }),
      path: new THREE.MeshStandardMaterial({
        map: pathTexture(), roughness: 1, transparent: true, depthWrite: false, ...offset,
      }),
    };
    const group = new THREE.Group();
    for (const w of this.list) {
      // Un chemin s'arrête au bord de la route (pas de terre peinte sur l'asphalte).
      let i0 = 0;
      let i1 = w.x.length - 1;
      if (w.kind !== 'road') {
        while (i0 < i1 && this.#insideRoad(w, i0)) i0++;
        while (i1 > i0 && this.#insideRoad(w, i1)) i1--;
      }
      if (i1 - i0 < 1) continue;
      const tile = w.kind === 'road' ? ROAD_TILE : PATH_TILE;
      const mesh = new THREE.Mesh(ribbon(w, heightAt, tile, i0, i1), materials[w.kind]);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  #sample(def, baseHeight) {
    const curve = new THREE.CatmullRomCurve3(
      def.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'
    );
    const pts = curve.getSpacedPoints(Math.max(2, Math.ceil(curve.getLength() / STEP)));
    const x = pts.map((p) => p.x);
    const z = pts.map((p) => p.z);
    const k = Math.max(1, Math.round(def.smooth / STEP / 2));
    let h = movingAverage(movingAverage(pts.map((p) => baseHeight(p.x, p.z)), k), k);
    // Raccord : près d'une voie déjà construite, on rejoint sa hauteur.
    h = h.map((hi, i) => {
      const q = this.nearest(x[i], z[i]);
      if (!q) return hi;
      const w = 1 - smoothstep(q.way.half, q.way.half + JUNCTION, q.dist);
      return hi + (q.height - hi) * w;
    });
    const half = def.width / 2;
    return {
      kind: def.kind, half, falloff: def.falloff, x, z, h,
      reach: Math.max(half + 1 + def.falloff, half + JUNCTION),
    };
  }

  #index(w) {
    const r = w.reach;
    for (let i = 0; i < w.x.length - 1; i++) {
      const bx0 = Math.floor((Math.min(w.x[i], w.x[i + 1]) - r) / BUCKET);
      const bx1 = Math.floor((Math.max(w.x[i], w.x[i + 1]) + r) / BUCKET);
      const bz0 = Math.floor((Math.min(w.z[i], w.z[i + 1]) - r) / BUCKET);
      const bz1 = Math.floor((Math.max(w.z[i], w.z[i + 1]) + r) / BUCKET);
      for (let bx = bx0; bx <= bx1; bx++) {
        for (let bz = bz0; bz <= bz1; bz++) {
          const k = key(bx, bz);
          let list = this.buckets.get(k);
          if (!list) this.buckets.set(k, (list = []));
          list.push(w, i);
        }
      }
    }
  }

  #insideRoad(w, i) {
    return this.list.some((o) => o !== w && o.kind === 'road' && distTo(o, w.x[i], w.z[i]) < o.half + 0.5);
  }
}

function movingAverage(a, k) {
  return a.map((_, i) => {
    let s = 0;
    let n = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) {
      s += a[j];
      n++;
    }
    return s / n;
  });
}

// Distance de (x, z) à la ligne centrale d'une voie (parcours complet, pour quelques points seulement).
function distTo(w, x, z) {
  let best = Infinity;
  for (let i = 0; i < w.x.length - 1; i++) {
    const dx = w.x[i + 1] - w.x[i];
    const dz = w.z[i + 1] - w.z[i];
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.min(Math.max(((x - w.x[i]) * dx + (z - w.z[i]) * dz) / len2, 0), 1) : 0;
    best = Math.min(best, Math.hypot(x - w.x[i] - dx * t, z - w.z[i] - dz * t));
  }
  return best;
}

// Ruban de largeur 2 × half entre les points i0 et i1. u = travers, v = distance / tile.
function ribbon(w, heightAt, tile, i0, i1) {
  const n = i1 - i0 + 1;
  const pos = new Float32Array(n * 6);
  const uv = new Float32Array(n * 4);
  const index = [];
  let dist = 0;
  for (let k = 0; k < n; k++) {
    const i = i0 + k;
    const a = Math.max(i - 1, 0);
    const b = Math.min(i + 1, w.x.length - 1);
    let tx = w.x[b] - w.x[a];
    let tz = w.z[b] - w.z[a];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    if (k > 0) dist += Math.hypot(w.x[i] - w.x[i - 1], w.z[i] - w.z[i - 1]);
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const x = w.x[i] - tz * w.half * side;
      const z = w.z[i] + tx * w.half * side;
      pos.set([x, heightAt(x, z) + LIFT, z], (k * 2 + s) * 3);
      uv.set([s, dist / tile], (k * 2 + s) * 2);
    }
    if (k < n - 1) {
      const v = k * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
