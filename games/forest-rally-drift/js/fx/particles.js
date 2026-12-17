import * as THREE from 'three';
import { scene, camera, renderer } from '../core/renderer.js';
import { smokeTex } from '../core/textures.js';
import { G } from '../state.js';
import { rnd, _c } from '../utils.js';

// =====================================================================
//  SYSTÈME DE PARTICULES INSTANCIÉ
//  OPTIM : avant, 400 sprites de poussière = 400 matériaux = jusqu'à 400 draw calls.
//  Maintenant : 1 seul mesh instancié par système (1 draw call), billboard calculé
//  dans le shader, couleur / taille / opacité par particule.
// =====================================================================
class ParticleSystem {
  constructor(n, additive) {
    this.n = n;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('uv', base.attributes.uv);
    this.pos = new Float32Array(n * 3); // position
    this.col = new Float32Array(n * 3); // couleur
    this.dat = new Float32Array(n * 2); // taille, opacité (taille 0 = invisible)
    this.aPos = new THREE.InstancedBufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aDat = new THREE.InstancedBufferAttribute(this.dat, 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iCol', this.aCol); g.setAttribute('iDat', this.aDat);
    g.instanceCount = n;
    const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    uniforms.map = { value: smokeTex };
    const mat = new THREE.ShaderMaterial({
      uniforms, fog: true, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        attribute vec3 iPos; attribute vec3 iCol; attribute vec2 iDat;
        varying vec2 vUv; varying vec4 vC;
        #include <fog_pars_vertex>
        void main(){
          vUv = uv; vC = vec4(iCol, iDat.y);
          vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0);
          mvPosition.xy += position.xy * iDat.x;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec2 vUv; varying vec4 vC;
        #include <fog_pars_fragment>
        void main(){
          float a = texture2D(map, vUv).a * vC.a;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vC.rgb, a);
          #include <fog_fragment>
        }`
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  flush() { this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aDat.needsUpdate = true; }
}

// --- poussière / fumée / traînée de boost ---
const DN = 400, dust = new ParticleSystem(DN, false);
const dLife = new Float32Array(DN), dMax = new Float32Array(DN), dVel = new Float32Array(DN * 3), dSize = new Float32Array(DN), dBase = new Float32Array(DN);
let dCur = 0;
export function emitDust(x, y, z, strength, color) {
  const i = dCur; dCur = (dCur + 1) % DN;
  const k = i * 3;
  dust.pos[k] = x + rnd(-0.3, 0.3); dust.pos[k + 1] = y + 0.3; dust.pos[k + 2] = z + rnd(-0.3, 0.3);
  dVel[k] = rnd(-1.2, 1.2); dVel[k + 1] = rnd(0.6, 2.0); dVel[k + 2] = rnd(-1.2, 1.2);
  dLife[i] = dMax[i] = rnd(0.9, 1.8) * (0.6 + strength * 0.6);
  dSize[i] = rnd(1.2, 2.2); dBase[i] = 0.25 + 0.35 * strength;
  _c.set(color); dust.col[k] = _c.r; dust.col[k + 1] = _c.g; dust.col[k + 2] = _c.b;
}
export function updateParticles(dt) {
  const P = dust.pos, D = dust.dat;
  for (let i = 0; i < DN; i++) {
    if (dLife[i] <= 0) continue;
    dLife[i] -= dt;
    if (dLife[i] <= 0) { D[i * 2] = 0; D[i * 2 + 1] = 0; continue; }
    const k = 1 - dLife[i] / dMax[i], j = i * 3;
    P[j] += dVel[j] * dt; P[j + 1] += dVel[j + 1] * dt; P[j + 2] += dVel[j + 2] * dt;
    dVel[j + 1] *= 0.98;
    D[i * 2] = dSize[i] * (1 + k * 3.5);
    D[i * 2 + 1] = dBase[i] * (1 - k);
  }
  dust.flush();
}

// --- étincelles (chocs, frottements) : additives, elles brillent avec le bloom ---
const SN = 160, sparks = new ParticleSystem(SN, true);
const sLife = new Float32Array(SN), sVel = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { sparks.col[i * 3] = 3; sparks.col[i * 3 + 1] = 1.6; sparks.col[i * 3 + 2] = 0.5; }
let sCur = 0;
export function emitSparks(x, y, z, n, power = 10) {
  for (let q = 0; q < n; q++) {
    const i = sCur; sCur = (sCur + 1) % SN;
    const a = Math.random() * 6.283, v = (0.4 + Math.random()) * Math.min(14, 4 + power * 0.5), k = i * 3;
    sparks.pos[k] = x; sparks.pos[k + 1] = y; sparks.pos[k + 2] = z;
    sVel[k] = Math.cos(a) * v; sVel[k + 2] = Math.sin(a) * v; sVel[k + 1] = 2 + Math.random() * 6;
    sLife[i] = 0.3 + Math.random() * 0.5;
  }
}
export function updateSparks(dt) {
  const P = sparks.pos, D = sparks.dat;
  for (let i = 0; i < SN; i++) {
    if (sLife[i] <= 0) continue;
    sLife[i] -= dt;
    if (sLife[i] <= 0) { D[i * 2] = 0; D[i * 2 + 1] = 0; continue; }
    const j = i * 3;
    sVel[j + 1] -= 18 * dt;
    P[j] += sVel[j] * dt; P[j + 1] += sVel[j + 1] * dt; P[j + 2] += sVel[j + 2] * dt;
    D[i * 2] = 0.12 + sLife[i] * 0.35; D[i * 2 + 1] = 1;
  }
  sparks.flush();
}

// =====================================================================
//  TRACES DE PNEUS
//  OPTIM : on n'envoie à la carte graphique que la trace ajoutée (72 octets)
//  au lieu de tout le tampon (216 Ko) à chaque fois.
// =====================================================================
const SKID_MAX = 3000, skidArr = new Float32Array(SKID_MAX * 18), skidGeo = new THREE.BufferGeometry();
const skidAttr = new THREE.BufferAttribute(skidArr, 3).setUsage(THREE.DynamicDrawUsage);
skidGeo.setAttribute('position', skidAttr);
skidGeo.setDrawRange(0, 0);
const skidMesh = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x2b1f14, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }));
skidMesh.frustumCulled = false; scene.add(skidMesh);
let skidIdx = 0, skidCount = 0;
export const lastSkid = [null, null];
export function addSkid(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.17, nz = dx / l * 0.17;
  skidArr.set([a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz, b.x - nx, b.y, b.z - nz, b.x + nx, b.y, b.z + nz], skidIdx * 18);
  if (skidAttr.addUpdateRange) skidAttr.addUpdateRange(skidIdx * 18, 18);
  skidAttr.needsUpdate = true;
  skidIdx = (skidIdx + 1) % SKID_MAX; skidCount = Math.min(skidCount + 1, SKID_MAX);
  skidGeo.setDrawRange(0, skidCount * 6);
}

// =====================================================================
//  MÉTÉO (neige, feuilles, pollen, lucioles)
//  OPTIM : le mouvement est calculé dans le shader (sur la carte graphique) au lieu
//  de déplacer 3500 points en JavaScript à chaque image.
// =====================================================================
let weather = null;
export function buildWeather() {
  const T = G.T, type = T.weather;
  const N = Math.round((type === 'snow' ? 3500 : type === 'leaves' ? 800 : type === 'fireflies' ? 260 : 450) * Math.max(0.5, G.Q.grass));
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rnd(-50, 50); pos[i * 3 + 1] = rnd(0, 36); pos[i * 3 + 2] = rnd(-50, 50);
    if (type === 'leaves') _c.setHSL(rnd(0.0, 0.12), 0.85, rnd(0.35, 0.55)); else if (type === 'snow') _c.set(T.night ? 0x8090a8 : 0xffffff);
    else if (type === 'fireflies') _c.setRGB(2.2, 3, 0.6); else _c.setHSL(0.15, 0.6, 0.85);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    ph[i] = Math.random() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  Object.assign(uniforms, {
    map: { value: smokeTex }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uScale: { value: 500 },
    uSize: { value: type === 'snow' ? 0.22 : type === 'leaves' ? 0.4 : type === 'fireflies' ? 0.3 : 0.14 },
    uVy: { value: type === 'snow' ? -3.2 : type === 'leaves' ? -1.6 : 0 },
    uSway: { value: type === 'snow' ? 0.8 : type === 'leaves' ? 1.8 : 0.5 },
    uDrift: { value: type === 'leaves' ? 1.2 : 0 },
    uBob: { value: type === 'pollen' || type === 'fireflies' ? 0.4 : 0 },
    uOpacity: { value: type === 'pollen' ? 0.8 : 0.95 }
  });
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: type !== 'fireflies',
    blending: type === 'pollen' || type === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      uniform float uTime, uSize, uScale, uVy, uSway, uDrift, uBob; uniform vec3 uCam;
      attribute vec3 aCol; attribute float aPhase;
      varying vec3 vCol;
      #include <fog_pars_vertex>
      void main(){
        vCol = aCol;
        vec3 p = position;
        // mouvement intégré dans le temps (balancement + chute + dérive du vent)
        p.x += -cos(uTime * 0.9 + aPhase) * uSway / 0.9 + uDrift * uTime;
        p.y += uVy * uTime - cos(uTime * 0.7 + aPhase * 2.0) * uBob / 0.7;
        p.z += sin(uTime * 0.7 + aPhase) * uSway / 0.7;
        // boîte de 100 x 36 x 100 m qui suit la caméra (les flocons "bouclent")
        p.x = uCam.x + mod(p.x - uCam.x + 50.0, 100.0) - 50.0;
        p.z = uCam.z + mod(p.z - uCam.z + 50.0, 100.0) - 50.0;
        p.y = uCam.y - 8.0 + mod(p.y - uCam.y + 8.0, 36.0);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * uScale / max(-mvPosition.z, 0.1);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uOpacity; varying vec3 vCol;
      #include <fog_pars_fragment>
      void main(){
        float a = texture2D(map, gl_PointCoord).a * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol, a);
        #include <fog_fragment>
      }`
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false; scene.add(p);
  weather = { p, u: uniforms };
}
export function updateWeather(t) {
  if (!weather) return;
  weather.u.uTime.value = t;
  weather.u.uCam.value.copy(camera.position);
  weather.u.uScale.value = innerHeight * renderer.getPixelRatio() * 0.5;
}
