// Ciel procédural (dôme qui suit la caméra) : dégradé horizon → zénith, soleil, halo, nuages animés.
// Couleurs en espace d'affichage (sRGB), comme le brouillard de Three.js : l'horizon a exactement la
// couleur du brouillard, donc le terrain lointain se fond dans le ciel sans couture.
// Fournit aussi `envMap` (reflets du ciel sur carrosserie et vitres) et `sunDirection` (vers le soleil).
import * as THREE from 'three';

const RADIUS = 900; // m, doit rester < CONFIG.render.viewDistance

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uCover;
uniform float uSpeed;
uniform float uLinear;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(up, 0.5));
  float s = max(dot(d, uSunDir), 0.0);
  float above = smoothstep(-0.02, 0.06, d.y);
  col += uSun * (0.25 * pow(s, 6.0) + 0.5 * pow(s, 80.0)) * above; // halo

  float c = 0.0;
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.12) * 1.5 + vec2(1.0, 0.4) * uTime * uSpeed;
    c = smoothstep(1.0 - uCover, 1.25 - uCover, fbm(uv)) * smoothstep(0.02, 0.3, d.y);
    vec3 cloud = mix(vec3(0.80, 0.82, 0.86), vec3(1.0, 0.99, 0.97), fbm(uv * 1.7 + 3.0));
    cloud += uSun * pow(s, 4.0) * 0.35;
    col = mix(col, cloud, c * 0.9);
  }
  col += uSun * smoothstep(0.9993, 0.9997, s) * above * (1.0 - c); // disque solaire
  col = min(col, vec3(1.0));
  if (uLinear > 0.5) col = pow(col, vec3(2.2)); // pour l'envMap (calculs d'éclairage en linéaire)
  gl_FragColor = vec4(col, 1.0);
}`;

export class SkyDome {
  constructor(renderer, params) {
    const el = THREE.MathUtils.degToRad(params.sunElevation);
    const az = THREE.MathUtils.degToRad(params.sunAzimuth);
    this.sunDirection = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));

    // Valeurs brutes du code hexadécimal (pas de conversion sRGB → linéaire) : le shader sort en sRGB.
    const raw = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
    this.uniforms = {
      uZenith: { value: raw(params.zenith) },
      uHorizon: { value: raw(params.horizon) },
      uSun: { value: raw(params.sun) },
      uSunDir: { value: this.sunDirection },
      uTime: { value: 0 },
      uCover: { value: params.cloudCover },
      uSpeed: { value: params.cloudSpeed },
      uLinear: { value: 0 },
    };
    const geo = new THREE.SphereGeometry(RADIUS, 32, 16);
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader,
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    });
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.renderOrder = -1; // dessiné en premier, tout le reste passe devant
    this.mesh.frustumCulled = false;
    this.envMap = this.#bakeEnvMap(renderer, geo, material);
  }

  // À chaque frame : le dôme suit la caméra, les nuages avancent.
  update(cameraPosition, time) {
    this.mesh.position.copy(cameraPosition);
    this.uniforms.uTime.value = time;
  }

  // Carte d'environnement préfiltrée (PMREM) calculée une fois au démarrage.
  #bakeEnvMap(renderer, geo, material) {
    const m = material.clone();
    m.uniforms.uLinear.value = 1;
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geo, m));
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(scene, 0.02, 0.1, RADIUS * 2).texture;
    pmrem.dispose();
    m.dispose();
    return env;
  }
}
