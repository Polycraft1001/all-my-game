// Carte de campagne (phase 2) : assemble terrain, routes/chemins, champs et vignes à partir de MAP.
import { MAP } from './layout.js';
import { Terrain } from './terrain.js';
import { Crops } from './crops.js';
import { Vineyards } from './vineyard.js';

export class Countryside {
  constructor(scene, physics) {
    const t0 = performance.now();
    this.terrain = new Terrain(MAP, physics);
    this.terrain.validateCollider(); // avant tout autre corps : fait des pas de simulation à vide
    this.crops = new Crops(MAP.fields, this.terrain, MAP.seed);
    this.vineyards = new Vineyards(MAP.vineyards, this.terrain, MAP.seed + 1);
    const ways = this.terrain.ways.buildMeshes((x, z) => this.terrain.heightAt(x, z));
    scene.add(this.terrain.mesh, ways, this.crops.group, this.vineyards.group);
    this.#addBorderWalls(physics);
    this.buildMs = performance.now() - t0;
    this.instanceCount = this.crops.count + this.vineyards.count;
  }

  // Départ de la voiture : dans la cour, posée au-dessus du sol.
  get spawn() {
    const s = MAP.spawn;
    return { position: { x: s.x, y: this.terrain.heightAt(s.x, s.z) + 1.2, z: s.z }, yaw: s.yaw };
  }

  update(time) {
    this.crops.update(time);
  }

  // Murs invisibles au bord de la carte (les bords remontent déjà en collines).
  #addBorderWalls(physics) {
    const h = MAP.size / 2;
    const t = 1;
    physics.addFixedBox({ x: h + t, y: 60, z: t }, { x: 0, y: 40, z: -h - t }, 0.5);
    physics.addFixedBox({ x: h + t, y: 60, z: t }, { x: 0, y: 40, z: h + t }, 0.5);
    physics.addFixedBox({ x: t, y: 60, z: h + t }, { x: -h - t, y: 40, z: 0 }, 0.5);
    physics.addFixedBox({ x: t, y: 60, z: h + t }, { x: h + t, y: 40, z: 0 }, 0.5);
  }
}
