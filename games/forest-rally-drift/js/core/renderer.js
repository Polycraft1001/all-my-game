import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { G } from '../state.js';

// =====================================================================
//  RENDERER / SCÈNE / CAMÉRA / POST-PROCESSING
// =====================================================================
export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
// "far" est réduit à la distance du brouillard une fois le circuit chargé (voir setViewDistance)
export const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 2000);

export const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
export const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.6, 0.9);
composer.addPass(bloomPass);

// étalonnage + flou de vitesse radial + aberration chromatique + grain + vignette
// OPTIM : à l'arrêt (uSpeed = 0) une seule lecture de texture au lieu de 24
export const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSpeed: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSpeed, uNight, uTime; varying vec2 vUv;
    void main(){
      vec2 c = vUv - 0.5; float r = length(c);
      vec3 col;
      if (uSpeed < 0.001) {
        col = texture2D(tDiffuse, vUv).rgb;
      } else {
        float blur = uSpeed * 0.035 * smoothstep(0.12, 0.6, r);
        float ca = uSpeed * 0.003 + 0.0006;
        col = vec3(0.0); float tot = 0.0;
        for (int i = 0; i < 8; i++) {
          float k = float(i) / 7.0; float w = 1.0 - k * 0.5; vec2 off = c * blur * k;
          col.r += texture2D(tDiffuse, vUv - off + c * ca).r * w;
          col.g += texture2D(tDiffuse, vUv - off).g * w;
          col.b += texture2D(tDiffuse, vUv - off - c * ca).b * w;
          tot += w;
        }
        col /= tot;
      }
      col *= mix(vec3(1.04, 1.0, 0.94), vec3(0.9, 1.0, 1.12), uNight);
      col += (fract(sin(dot(vUv * 731.7 + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * mix(0.012, 0.03, uNight);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, 1.15);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.15);
      col *= 1.0 - smoothstep(0.4, 0.95, r) * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }`
});
composer.addPass(gradePass);
composer.addPass(new OutputPass());
export const smaaPass = new SMAAPass(innerWidth, innerHeight);
composer.addPass(smaaPass);

// --- résolution ---
// 100 % minimum. En Ultra (écran haute densité), la résolution descend toute seule vers 100 %
// si les FPS chutent, puis remonte quand ça va mieux.
let prMax = 1, goodRuns = 0;
export function setPR(p) {
  G.prCur = p;
  renderer.setPixelRatio(p); composer.setPixelRatio(p);
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
}
export function applyQuality() {
  const Q = G.Q;
  prMax = Math.max(1, Q.pr || devicePixelRatio || 1);
  renderer.shadowMap.enabled = Q.shadow > 0;
  renderer.shadowMap.type = Q.shadow >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  bloomPass.enabled = Q.bloom;
  smaaPass.enabled = Q.smaa;
  setPR(prMax);
}
// appelé toutes les 2 s avec les FPS mesurés
export function autoResolution(fps) {
  if (prMax <= 1) return;
  if (fps < 48 && G.prCur > 1) { setPR(Math.max(1, G.prCur - 0.25)); goodRuns = 0; }
  else if (fps >= 58 && G.prCur < prMax) { if (++goodRuns >= 3) { setPR(Math.min(prMax, G.prCur + 0.25)); goodRuns = 0; } }
  else goodRuns = 0;
}

// OPTIM : on ne calcule rien au-delà du brouillard (tout y est déjà de la couleur du ciel).
// Les blocs de forêt (splitInstanced) trop loin sont alors ignorés par le frustum culling.
export function setViewDistance(far) {
  camera.far = far;
  camera.updateProjectionMatrix();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
