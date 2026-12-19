// Terrain de la carte : UNE grille (pas = MAP.cell) sert au mesh, au collider heightfield Rapier
// et à la carte des sols. Relief = bruit + bords relevés, puis cour aplanie, voies aplanies, boue.
import * as THREE from 'three';
import { fbm, valueNoise, smoothstep } from './noise.js';
import { Ways } from './paths.js';
import { SURFACES, SURFACE_KEYS } from '../physics/surfaces.js';

const SURF = Object.fromEntries(SURFACE_KEYS.map((k, i) => [k, i]));
// Points de contrôle du collider (loin du centre, pour détecter une grille transposée).
const CHECK_POINTS = [[120, -300], [-250, 150], [300, 300], [-330, -330], [200, 60], [-90, -170]];
const MAX_ERROR = 0.3; // m

const inRect = ([x0, x1, z0, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

export class Terrain {
  constructor(map, physics) {
    this.map = map;
    this.physics = physics;
    this.n = Math.round(map.size / map.cell); // cellules par côté
    this.v = this.n + 1;                        // sommets par côté
    this.half = map.size / 2;
    this.transposed = false;
    this.colliderStatus = 'non vérifié';
    this.ways = new Ways(map.ways, (x, z) => this.#base(x, z));
    this.#buildGrids();
    this.mesh = this.#buildMesh();
    this.#buildCollider();
  }

  // Hauteur du sol en (x, z) : interpolation bilinéaire de la grille.
  heightAt(x, z) {
    const c = this.map.cell;
    const gx = Math.min(Math.max((x + this.half) / c, 0), this.n);
    const gz = Math.min(Math.max((z + this.half) / c, 0), this.n);
    const j = Math.min(Math.floor(gx), this.n - 1);
    const i = Math.min(Math.floor(gz), this.n - 1);
    const tx = gx - j;
    const tz = gz - i;
    const H = this.heights;
    const v = this.v;
    const k = i * v + j;
    const h0 = H[k] + (H[k + 1] - H[k]) * tx;
    const h1 = H[k + v] + (H[k + v + 1] - H[k + v]) * tx;
    return h0 + (h1 - h0) * tz;
  }

  // Type de sol (clé de SURFACES) au point le plus proche de la grille.
  surfaceAt(x, z) {
    return SURFACE_KEYS[this.surfaces[this.#cell(x, z)]];
  }

  // Faux sur les routes, chemins, boue et cour : sert à placer cultures et vignes.
  isFree(x, z) {
    return this.blocked[this.#cell(x, z)] === 0;
  }

  // Vérifie par rayons que le collider suit heightAt. L'ordre des hauteurs attendu par Rapier
  // (lignes/colonnes) n'est pas confirmé : si l'écart est grand, on essaie la grille transposée.
  // À appeler une fois, avant de créer des corps dynamiques (fait des pas de simulation à vide).
  validateCollider() {
    this.physics.step();
    let err = this.#colliderError();
    if (err !== null && err > MAX_ERROR) {
      this.transposed = true;
      this.#buildCollider();
      this.physics.step();
      const err2 = this.#colliderError();
      if (err2 !== null && err2 < err) {
        err = err2;
      } else {
        this.transposed = false;
        this.#buildCollider();
        this.physics.step();
      }
    }
    this.colliderStatus = err === null
      ? 'non vérifié (rayon sans résultat)'
      : `écart ${err.toFixed(2)} m${this.transposed ? ', grille transposée' : ''}`;
    if (err === null || err > MAX_ERROR) console.warn(`[terrain] collider à vérifier : ${this.colliderStatus}`);
    else console.info(`[terrain] collider OK : ${this.colliderStatus}`);
  }

  #cell(x, z) {
    const c = this.map.cell;
    const j = Math.min(Math.max(Math.round((x + this.half) / c), 0), this.n);
    const i = Math.min(Math.max(Math.round((z + this.half) / c), 0), this.n);
    return i * this.v + j;
  }

  // Relief naturel : collines + petites bosses + bords de carte relevés.
  #base(x, z) {
    const m = this.map;
    let h = fbm(x, z, m.relief, m.seed);
    h += m.bumps.amp * valueNoise(x / m.bumps.wavelength, z / m.bumps.wavelength, m.seed + 999);
    h += m.border.height * smoothstep(m.border.start, this.half, Math.max(Math.abs(x), Math.abs(z)));
    return h;
  }

  // Grilles (i = ligne le long de Z, j = colonne le long de X, index i * v + j).
  #buildGrids() {
    const { v, map } = this;
    this.heights = new Float32Array(v * v);
    this.surfaces = new Uint8Array(v * v);
    this.blocked = new Uint8Array(v * v);
    const flatHeights = map.flats.map((f) => this.#base(f.x, f.z));
    for (let i = 0; i < v; i++) {
      const z = i * map.cell - this.half;
      for (let j = 0; j < v; j++) {
        const x = j * map.cell - this.half;
        let h = this.#base(x, z);
        let surf = SURF.grass;
        let blocked = 0;
        for (const f of map.fields) if (inRect(f.rect, x, z)) surf = SURF.field;
        for (const f of map.vineyards) if (inRect(f.rect, x, z)) surf = SURF.dirt;
        map.flats.forEach((f, n) => {
          const d = Math.hypot(x - f.x, z - f.z);
          h += (flatHeights[n] - h) * (1 - smoothstep(f.radius, f.radius + f.falloff, d));
          if (d < f.radius) { surf = SURF[f.surface]; blocked = 1; }
        });
        const q = this.ways.nearest(x, z);
        if (q) {
          const w = q.way;
          h += (q.height - h) * (1 - smoothstep(w.half + 1, w.half + 1 + w.falloff, q.dist));
          if (q.dist < w.half + 0.3) surf = w.kind === 'road' ? SURF.asphalt : SURF.dirt;
          if (q.dist < w.half + 1.5) blocked = 1;
        }
        for (const m of map.mud) {
          const d = Math.hypot(x - m.x, z - m.z);
          if (d < m.radius) {
            h -= m.depth * (1 - smoothstep(m.radius * 0.5, m.radius, d));
            surf = SURF.mud;
            blocked = 1;
          }
        }
        const k = i * v + j;
        this.heights[k] = h;
        this.surfaces[k] = surf;
        this.blocked[k] = blocked;
      }
    }
  }

  #buildMesh() {
    const { v, n, map } = this;
    const pos = new Float32Array(v * v * 3);
    const col = new Float32Array(v * v * 3);
    const color = new THREE.Color();
    for (let i = 0; i < v; i++) {
      for (let j = 0; j < v; j++) {
        const k = i * v + j;
        const x = j * map.cell - this.half;
        const z = i * map.cell - this.half;
        pos[k * 3] = x;
        pos[k * 3 + 1] = this.heights[k];
        pos[k * 3 + 2] = z;
        color.setHex(SURFACES[SURFACE_KEYS[this.surfaces[k]]].color);
        color.multiplyScalar(0.85 + 0.3 * (0.5 + 0.5 * valueNoise(x / 7, z / 7, map.seed + 5)));
        col[k * 3] = color.r;
        col[k * 3 + 1] = color.g;
        col[k * 3 + 2] = color.b;
      }
    }
    const index = new Uint32Array(n * n * 6);
    let p = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a = i * v + j;
        const b = a + 1;
        const c = a + v;
        const d = c + 1;
        index[p++] = a; index[p++] = c; index[p++] = b;
        index[p++] = b; index[p++] = c; index[p++] = d;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    mesh.receiveShadow = true;
    return mesh;
  }

  // Hypothèse par défaut (parry) : matrice colonne-majeure, lignes = Z, colonnes = X.
  #buildCollider() {
    if (this.body) this.physics.removeBody(this.body);
    const { v, heights: H } = this;
    const data = new Float32Array(v * v);
    for (let i = 0; i < v; i++) {
      for (let j = 0; j < v; j++) data[this.transposed ? i * v + j : i + j * v] = H[i * v + j];
    }
    const size = this.map.size;
    const { body, collider } = this.physics.addHeightfield(this.n, this.n, data, { x: size, y: 1, z: size });
    this.body = body;
    this.physics.setSurfaceMap(collider, (x, z) => this.surfaceAt(x, z));
  }

  // Écart moyen (m) entre le collider (rayon vertical) et heightAt, ou null si aucun rayon n'a touché.
  #colliderError() {
    let sum = 0;
    let count = 0;
    for (const [x, z] of CHECK_POINTS) {
      const d = this.physics.castDown(x, this.heightAt(x, z) + 50, z, 200);
      if (d === null) continue;
      sum += Math.abs(50 - d);
      count++;
    }
    return count ? sum / count : null;
  }
}
