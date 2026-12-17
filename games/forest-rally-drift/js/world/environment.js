import * as THREE from 'three';
import { ROAD_W, WATER_Y } from '../config.js';
import { G } from '../state.js';
import { scene, renderer, setViewDistance } from '../core/renderer.js';
import { HD } from '../core/assets.js';
import { W, SUN_OFF, jumps, terrainH, side, addObstacle } from './track.js';

// =====================================================================
//  LUMIÈRE + CIEL
// =====================================================================
export function buildAtmosphere() {
  const T = G.T, Q = G.Q;
  scene.background = new THREE.Color(T.fog);
  scene.fog = new THREE.Fog(T.fog, T.fogNear, T.fogFar);
  renderer.toneMappingExposure = T.exposure;
  scene.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2] * (HD.hdri ? 0.45 : 1)));
  const sun = new THREE.DirectionalLight(T.sunCol, T.sunInt);
  sun.castShadow = Q.shadow > 0;
  sun.shadow.mapSize.set(Q.shadow || 512, Q.shadow || 512);
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 520 });
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);
  W.sun = sun;
  SUN_OFF.set(...T.sunDir).normalize().multiplyScalar(230);

  // OPTIM : la caméra ne voit pas plus loin que le brouillard (+ 20 m de marge).
  // Le ciel est une sphère qui suit la caméra : on la réduit pour qu'elle reste dans ce champ.
  const far = T.fogFar + 20;
  setViewDistance(far);

  const g = new THREE.SphereGeometry(1500, 32, 16);
  const sky = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_OFF.clone().normalize() }, time: { value: 0 }, fogCol: { value: scene.fog.color }, zen: { value: new THREE.Vector3(...T.zen) }, night: { value: T.night ? 1 : 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 sunDir; uniform float time, night; uniform vec3 fogCol; uniform vec3 zen; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(fogCol, zen, pow(h, 0.5));
        float s = max(dot(d, sunDir), 0.0);
        float day = 1.0 - night;
        col += vec3(1.0, 0.7, 0.4) * pow(s, 6.0) * 0.45 * day;
        col += vec3(1.0, 0.92, 0.75) * pow(s, 1200.0) * 12.0 * day;
        if (night > 0.5) {
          // étoiles scintillantes + voie lactée + lune
          vec3 sp = d * 420.0; vec3 id = floor(sp);
          float hs = hash(id.xy + vec2(id.z * 13.17, id.z * 7.31));
          float st = step(0.9965, hs) * (1.0 - smoothstep(0.0, 0.42, length(fract(sp) - 0.5)));
          st *= 0.6 + 0.4 * sin(time * 3.0 + hs * 400.0);
          float mw = exp(-pow(dot(d, normalize(vec3(0.3, 0.5, -0.8))) * 3.2, 2.0)) * fbm(d.xz * 6.0 + d.y * 3.0);
          col += (vec3(st * 2.2) + vec3(0.12, 0.13, 0.2) * mw * 0.7) * smoothstep(0.02, 0.25, d.y);
          col += vec3(0.85, 0.9, 1.0) * smoothstep(0.99955, 0.99975, s) * 3.0;
          col += vec3(0.4, 0.5, 0.8) * pow(s, 80.0) * 0.35;
        }
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 1.3 + vec2(time * 0.012, time * 0.004);
          float c = smoothstep(0.48, 0.82, fbm(uv));
          vec3 cc = mix(vec3(0.85), vec3(1.2, 0.95, 0.75), pow(s, 3.0));
          cc *= (0.75 + 0.35 * fbm(uv * 2.0 + 3.0)) * mix(1.0, 0.07, night);
          col = mix(col, cc, c * smoothstep(0.0, 0.2, d.y) * 0.9);
        }
        col = mix(fogCol, col, smoothstep(-0.02, 0.1, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`
  }));
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  sky.scale.setScalar(far * 0.9 / 1500);
  scene.add(sky);
  W.sky = sky;

  const pmrem = new THREE.PMREMGenerator(renderer);
  if (HD.hdri) {
    // éclairage d'ambiance et reflets tirés d'une vraie photo HDR à 360°
    scene.environment = pmrem.fromEquirectangular(HD.hdri).texture;
    HD.hdri.dispose();
  } else {
    const envScene = new THREE.Scene(); envScene.add(sky.clone());
    scene.environment = pmrem.fromScene(envScene, 0.04, 1, 3000).texture;
  }
  pmrem.dispose();
}

// réglage final des matériaux : intensité des reflets selon jour/nuit et HDRI
export function tuneMaterials() {
  const T = G.T, k = HD.hdri ? (T.night ? 0.9 : 0.55) : (T.night ? 0.25 : 1);
  scene.traverse(o => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) if (m.isMeshStandardMaterial) m.envMapIntensity = (m.userData.envK || 1) * k;
  });
}

// =====================================================================
//  LAC (shader d'eau / glace)
// =====================================================================
export function buildWater() {
  const T = G.T;
  if (!T.lake) return;
  const g = new THREE.CircleGeometry(T.lake * 1.1, 96); g.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      time: { value: 0 }, ice: { value: T.ice ? 1 : 0 }, sunDir: { value: SUN_OFF.clone().normalize() }, zen: { value: new THREE.Vector3(...T.zen) },
      fogCol: { value: scene.fog.color }, fogNear: { value: T.fogNear }, fogFar: { value: T.fogFar }, sunK: { value: T.night ? 0.35 : 1 }
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float time, ice, fogNear, fogFar, sunK; uniform vec3 sunDir, zen, fogCol; varying vec3 vW;
      vec2 wave(vec2 p, vec2 d, float f, float s, float a){ return d * cos(dot(d, p) * f + time * s) * a * f; }
      void main(){
        vec2 p = vW.xz;
        vec2 g = wave(p, normalize(vec2(1.0, 0.3)), 0.35, 1.6, 0.08) + wave(p, normalize(vec2(-0.4, 1.0)), 0.6, 2.1, 0.05)
               + wave(p, normalize(vec2(0.7, -0.8)), 1.3, 3.0, 0.025) + wave(p, normalize(vec2(-1.0, -0.2)), 2.7, 4.2, 0.012);
        g *= 1.0 - ice * 0.92;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vW);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 r = reflect(-v, n);
        vec3 skyC = mix(fogCol, zen, clamp(r.y * 1.5, 0.0, 1.0));
        vec3 deep = mix(vec3(0.01, 0.05, 0.06), vec3(0.5, 0.64, 0.78), ice);
        vec3 col = mix(deep, skyC, clamp(fres + ice * 0.25, 0.0, 1.0));
        col += vec3(1.0, 0.9, 0.7) * pow(max(dot(r, sunDir), 0.0), mix(300.0, 40.0, ice)) * mix(5.0, 1.0, ice) * sunK;
        col = mix(col, fogCol, smoothstep(fogNear, fogFar, length(cameraPosition - vW)));
        gl_FragColor = vec4(col, mix(0.9, 0.97, ice));
      }`
  }));
  water.position.y = WATER_Y;
  scene.add(water);
  W.water = water;
}

// =====================================================================
//  LAMPADAIRES (nuit) au départ et aux tremplins
// =====================================================================
export function buildNightLamps() {
  const T = G.T, Q = G.Q;
  if (!T.night) return;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffc070, emissiveIntensity: 10 });
  const spots = [[0, 1], [0, -1], [10, 1]];
  for (const J of jumps) spots.push([J.i, J.i % 2 ? 1 : -1]);
  let real = 0;
  for (const [i, s] of spots) {
    const [x, z] = side(i, s, ROAD_W / 2 + 3.5), y = terrainH(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 8), poleMat); pole.position.set(x, y + 3.5, z); pole.castShadow = true; scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), bulbMat); bulb.position.set(x, y + 7.1, z); scene.add(bulb);
    if (Q.lamps && real < 5) { const L = new THREE.PointLight(0xffc27a, 90, 55, 1.7); L.position.set(x, y + 6.6, z); scene.add(L); real++; }
    addObstacle(x, z, 0.3, 7);
  }
}
