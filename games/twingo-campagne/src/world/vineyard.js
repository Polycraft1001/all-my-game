// Vignes : rangs de piquets, deux fils, ceps et feuillage, tous instanciés (1 draw call par type).
// Pas de collision pour l'instant : piquets destructibles prévus en phase 4.1.
import * as THREE from 'three';
import { rng } from './noise.js';

// [estim] rangs à 2,2 m, piquets tous les 6 m (1,5 m hors sol, 0,3 m enfoncés), fils à 0,6 et 1,05 m,
// 5 ceps entre deux piquets, haie de feuillage ~0,55 m d'épaisseur centrée à 1 m.
const VINE = {
  rowSpacing: 2.2, postSpacing: 6, plantsPerSpan: 5, margin: 2,
  postHeight: 1.5, postDepth: 0.3, wires: [0.6, 1.05], trunkHeight: 0.65,
  foliage: { y: 1.0, height: 0.8, width: 0.55 },
};
const UP = new THREE.Vector3(0, 1, 0);
const POST_MAT = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.95 });
const WIRE_MAT = new THREE.MeshStandardMaterial({ color: 0x7a7a7a, roughness: 0.5, metalness: 0.7 });
const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 });
const LEAF_MAT = new THREE.MeshLambertMaterial({ flatShading: true });

export class Vineyards {
  constructor(defs, terrain, seed) {
    this.terrain = terrain;
    this.r = rng(seed);
    this.posts = [];  // { p: Vector3, end }
    this.wires = [];  // [Vector3, Vector3]
    this.plants = []; // { x, y, z, yaw }
    defs.forEach((d) => this.#layout(d));
    this.group = new THREE.Group();
    this.count = 0;
    this.#buildMeshes();
  }

  #layout(def) {
    const [x0, x1, z0, z1] = def.rect;
    const alongZ = def.rows === 'z';
    const [a0, a1] = alongZ ? [x0, x1] : [z0, z1]; // axe transversal (entre les rangs)
    const [t0, t1] = alongZ ? [z0, z1] : [x0, x1]; // axe du rang
    const m = VINE.margin;
    for (let a = a0 + m; a <= a1 - m; a += VINE.rowSpacing) {
      // Un rang est coupé là où le sol n'est pas libre (chemin, boue) : segments continus.
      let run = [];
      const flush = () => {
        if (run.length >= 2) this.#row(run, alongZ);
        run = [];
      };
      for (let t = t0 + m; t <= t1 - m; t += VINE.postSpacing) {
        const [x, z] = alongZ ? [a, t] : [t, a];
        if (this.terrain.isFree(x, z)) run.push([x, z]);
        else flush();
      }
      flush();
    }
  }

  #row(run, alongZ) {
    const T = this.terrain;
    const pts = run.map(([x, z]) => new THREE.Vector3(x, T.heightAt(x, z), z));
    const yaw = alongZ ? 0 : Math.PI / 2;
    pts.forEach((p, i) => this.posts.push({ p, end: i === 0 || i === pts.length - 1 }));
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      for (const hw of VINE.wires) {
        this.wires.push([p1.clone().setY(p1.y + hw), p2.clone().setY(p2.y + hw)]);
      }
      for (let k = 0; k < VINE.plantsPerSpan; k++) {
        const t = (k + 0.5) / VINE.plantsPerSpan;
        const x = p1.x + (p2.x - p1.x) * t;
        const z = p1.z + (p2.z - p1.z) * t;
        this.plants.push({ x, y: T.heightAt(x, z), z, yaw });
      }
    }
  }

  #buildMeshes() {
    const r = this.r;
    const m = new THREE.Matrix4();
    const rot = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const color = new THREE.Color();
    const span = VINE.postSpacing / VINE.plantsPerSpan;

    const postGeo = new THREE.CylinderGeometry(0.035, 0.045, VINE.postHeight + VINE.postDepth, 6)
      .translate(0, (VINE.postHeight - VINE.postDepth) / 2, 0);
    this.#add(postGeo, POST_MAT, this.posts, true, (mesh, { p: pos, end }, i) => {
      const w = end ? 1.8 : 1;
      mesh.setMatrixAt(i, m.compose(pos, q.identity(), s.set(w, end ? 1.1 : 1, w)));
    });

    this.#add(new THREE.BoxGeometry(1, 1, 1), WIRE_MAT, this.wires, false, (mesh, [a, b], i) => {
      p.addVectors(a, b).multiplyScalar(0.5);
      q.setFromRotationMatrix(rot.lookAt(a, b, UP));
      mesh.setMatrixAt(i, m.compose(p, q, s.set(0.012, 0.012, a.distanceTo(b))));
    });

    const trunkGeo = new THREE.CylinderGeometry(0.035, 0.05, VINE.trunkHeight, 4, 1, true)
      .translate(0, VINE.trunkHeight / 2, 0);
    this.#add(trunkGeo, TRUNK_MAT, this.plants, false, (mesh, pl, i) => {
      q.setFromAxisAngle(UP, r() * Math.PI);
      mesh.setMatrixAt(i, m.compose(p.set(pl.x, pl.y, pl.z), q, s.set(1, 0.9 + r() * 0.2, 1)));
    });

    const f = VINE.foliage;
    this.#add(new THREE.IcosahedronGeometry(1, 0), LEAF_MAT, this.plants, true, (mesh, pl, i) => {
      q.setFromAxisAngle(UP, pl.yaw + (r() - 0.5) * 0.3);
      s.set((f.width / 2) * (0.8 + r() * 0.4), (f.height / 2) * (0.85 + r() * 0.3), span * 0.75 * (0.9 + r() * 0.3));
      mesh.setMatrixAt(i, m.compose(p.set(pl.x, pl.y + f.y, pl.z), q, s));
      mesh.setColorAt(i, color.setHSL(0.24 + r() * 0.05, 0.5, 0.26 + r() * 0.1, THREE.SRGBColorSpace));
    });
  }

  #add(geo, mat, items, castShadow, fill) {
    if (items.length === 0) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((item, i) => fill(mesh, item, i));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.count += items.length;
  }
}
