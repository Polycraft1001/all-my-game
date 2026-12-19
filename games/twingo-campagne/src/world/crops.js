// Champs de blé et de maïs : touffes en croix (2 quads) instanciées, une InstancedMesh par champ.
// Texture dessinée en canvas, balancement au vent dans le vertex shader (vagues qui traversent le champ).
// Pas de collision : on roule dedans. Écrasement / destruction prévus en phase 4.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './noise.js';
import { wheatTexture, maizeTexture } from './textures.js';

// [estim] blé ~0,8-1 m de haut ; maïs ~2-2,5 m, rangs espacés de ~75-80 cm.
// step = espacement des touffes (m), jitter = décalage aléatoire (fraction du pas), sway = amplitude du vent (m).
const CROPS = {
  wheat: { height: 0.95, width: 1.3, step: { x: 1.0, z: 1.0 }, jitter: 0.4, sway: 0.15, texture: wheatTexture },
  maize: { height: 2.3, width: 1.2, step: { x: 0.8, z: 1.2 }, jitter: 0.12, sway: 0.22, texture: maizeTexture },
};
const UP = new THREE.Vector3(0, 1, 0);

export class Crops {
  constructor(fields, terrain, seed) {
    this.group = new THREE.Group();
    this.uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
    this.count = 0;
    const cache = {};
    fields.forEach((f, n) => {
      const def = CROPS[f.crop];
      cache[f.crop] ??= { geo: crossGeometry(def.width, def.height), mat: cropMaterial(def, this.uniforms) };
      const mesh = plant(f, def, terrain, rng(seed + n * 7919), cache[f.crop]);
      if (mesh) {
        this.group.add(mesh);
        this.count += mesh.count;
      }
    });
  }

  // time en secondes. uWind (0..∞) règle la force du vent.
  update(time) {
    this.uniforms.uTime.value = time;
  }
}

function plant(field, def, terrain, r, { geo, mat }) {
  const [x0, x1, z0, z1] = field.rect;
  const spots = [];
  for (let z = z0 + def.step.z / 2; z < z1; z += def.step.z) {
    for (let x = x0 + def.step.x / 2; x < x1; x += def.step.x) {
      const px = x + (r() - 0.5) * 2 * def.jitter * def.step.x;
      const pz = z + (r() - 0.5) * 2 * def.jitter * def.step.z;
      const a = r();
      const b = r();
      if (terrain.surfaceAt(px, pz) === 'field') spots.push(px, pz, a, b);
    }
  }
  const count = spots.length / 4;
  if (count === 0) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let k = 0; k < count; k++) {
    const px = spots[k * 4];
    const pz = spots[k * 4 + 1];
    const a = spots[k * 4 + 2];
    const b = spots[k * 4 + 3];
    p.set(px, terrain.heightAt(px, pz) - 0.05, pz);
    q.setFromAxisAngle(UP, (a - 0.5) * 0.6); // orientation presque fixe → vent cohérent
    const sc = 0.85 + b * 0.3;
    s.set(sc, sc * (0.9 + a * 0.2), sc);
    mesh.setMatrixAt(k, m.compose(p, q, s));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere(); // pour que le frustum culling ne garde que les champs visibles
  mesh.receiveShadow = true;
  return mesh;
}

// Deux quads croisés, pied à y = 0. Normales vers le haut : éclairés comme le sol, pas de face sombre.
function crossGeometry(w, h) {
  const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  const geo = mergeGeometries([a, b]);
  const normals = geo.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  return geo;
}

function cropMaterial(def, uniforms) {
  const mat = new THREE.MeshLambertMaterial({
    map: def.texture(), alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide,
  });
  const height = def.height.toFixed(2);
  const sway = def.sway.toFixed(2);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec2 root = vec2(0.0);
      #ifdef USE_INSTANCING
        root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #endif
      float bend = pow(clamp(position.y / ${height}, 0.0, 1.0), 2.0) * uWind * ${sway};
      float gust = sin(uTime * 1.2 - root.x * 0.04 - root.y * 0.02) * 0.7 + 0.3;
      float flutter = sin(uTime * 3.7 + root.x * 1.3 + root.y * 0.9);
      transformed.x += bend * (gust + 0.3 * flutter);
      transformed.z += bend * 0.3 * flutter;`
    );
  };
  mat.customProgramCacheKey = () => `crop-${height}-${sway}`;
  return mat;
}
