import * as THREE from 'three';
import { ROAD_W, NS, WATER_Y } from '../config.js';
import { G } from '../state.js';
import { renderer, scene, camera } from '../core/renderer.js';
import { HD } from '../core/assets.js';
import { makeTex, windU } from '../core/textures.js';
import { R, rnd, UP, _m, _q, _p, _s, _c } from '../utils.js';
import { terrainH, trackDist, isClear, addObstacle, side } from './track.js';

// =====================================================================
//  FORÊT RÉALISTE
//  - Arbres détaillés : tronc texturé + branches en "cartes" alpha (aiguilles / feuilles)
//    + un coeur opaque pour la densité. Normales "sphériques" pour un éclairage doux.
//  - LOD 0 (près) : vrais arbres, découpés en blocs de CFG.cell mètres (frustum culling).
//  - LOD 1 (loin) : impostors = image de l'arbre vue sous 8 angles, rendue AU CHARGEMENT
//    (couleur + normales), affichée sur un panneau qui fait face à la caméra.
//  - Passage de l'un à l'autre par un fondu tramé (pas de "pop").
//  Pour remplacer un arbre par un modèle glTF : il suffit qu'il fournisse les mêmes
//  2 géométries (trunk / fol) que pineTree() / broadTree() ; le reste (LOD, impostor) suit.
// =====================================================================

// ⚙ réglages
const CFG = {
  lod:   { basse: 50, moyenne: 65, haute: 85, ultra: 110 },   // distance vrais arbres -> impostors (m)
  impPx: { basse: 256, moyenne: 320, haute: 448, ultra: 576 }, // hauteur d'une vue d'impostor (pixels)
  band: 10,    // largeur du fondu entre les 2 LOD (m)
  cell: 64,    // taille des blocs de vrais arbres (m)
  frames: 8,   // nombre d'angles de vue des impostors
  tint: 1.9    // compense la texture (plus claire) pour garder les couleurs des circuits
};

const LODU = { d: { value: 85 }, band: { value: 10 } };
const SNOWU = { value: 0 };
const F = { cells: [] };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const AX = V(1, 0, 0), AY = V(0, 1, 0);
const rr = (a, b) => a + Math.random() * (b - a); // aléatoire "cosmétique" (textures)

// =====================================================================
//  TEXTURES PROCÉDURALES DU FEUILLAGE
//  Bande du bas (v < 0.12) = zone opaque utilisée par le coeur des arbres.
// =====================================================================
function needleTex() {
  const t = makeTex(512, 512, (ctx, w, h) => {
    ctx.lineCap = 'round';
    const needle = (x, y, a, l) => {
      ctx.strokeStyle = `hsl(${rr(80, 110)},${rr(10, 28)}%,${rr(52, 92)}%)`;
      ctx.lineWidth = rr(1.2, 2.2);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    };
    const strip = h * 0.88;
    ctx.fillStyle = 'hsl(95,16%,42%)'; ctx.fillRect(0, strip, w, h - strip);
    for (let i = 0; i < 1400; i++) needle(rr(0, w), rr(strip, h), rr(0, 6.28), rr(5, 10));
    const cy = h * 0.44;
    // rameaux secondaires couverts d'aiguilles
    for (let x = w * 0.03; x < w * 0.95; x += w * 0.04) {
      const k = x / w;
      for (const sg of [-1, 1]) {
        const ang = sg * rr(0.6, 0.95), L = h * 0.4 * (1 - k * 0.65) * rr(0.75, 1.05);
        const x0 = x, y0 = cy + rr(-3, 3), x1 = x0 + Math.cos(ang) * L, y1 = y0 + Math.sin(ang) * L;
        ctx.strokeStyle = 'hsl(30,25%,35%)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        const n = Math.max(4, Math.floor(L / 3.2));
        for (let j = 0; j < n; j++) {
          const p = j / n, px = x0 + (x1 - x0) * p, py = y0 + (y1 - y0) * p, l = rr(7, 12) * (1 - p * 0.45);
          needle(px, py, ang - rr(0.5, 0.9), l);
          needle(px, py, ang + rr(0.5, 0.9), l);
        }
      }
    }
    // tige principale
    ctx.strokeStyle = 'hsl(28,30%,30%)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w * 0.96, cy); ctx.stroke();
    for (let x = 0; x < w * 0.97; x += 3) { needle(x, cy, rr(-2.6, -0.5), rr(7, 12)); needle(x, cy, rr(0.5, 2.6), rr(7, 12)); }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function leafTex() {
  const t = makeTex(512, 512, (ctx, w, h) => {
    const leaf = (x, y, a, l) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = `hsl(${rr(70, 100)},${rr(8, 24)}%,${rr(50, 90)}%)`;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(l * 0.5, -l * 0.32, l, 0); ctx.quadraticCurveTo(l * 0.5, l * 0.32, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(60,70,40,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(l * 0.9, 0); ctx.stroke();
      ctx.restore();
    };
    const strip = h * 0.88;
    ctx.fillStyle = 'hsl(85,14%,40%)'; ctx.fillRect(0, strip, w, h - strip);
    for (let i = 0; i < 260; i++) leaf(rr(0, w), rr(strip, h), rr(0, 6.28), rr(10, 18));
    const cx = w / 2, cy = h * 0.44, rad = h * 0.4;
    ctx.strokeStyle = 'hsl(28,25%,32%)'; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = rr(0, 6.28), l = rad * rr(0.5, 0.85); ctx.lineWidth = rr(2, 4);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const a = rr(0, 6.28), r = Math.sqrt(Math.random()) * rad * 0.88;
      leaf(cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + rr(-0.7, 0.7), rr(22, 38) * (1 - r / rad * 0.3));
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// écorce de secours (si pas de texture Poly Haven) : gris-brun, teintée par la couleur d'instance
const barkTex = () => makeTex(128, 256, (ctx, w, h) => {
  ctx.fillStyle = 'hsl(28,18%,62%)'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { ctx.fillStyle = `hsla(25,20%,${rr(25, 50)}%,0.5)`; ctx.fillRect(rr(0, w), rr(0, h), rr(1, 4), rr(20, 90)); }
  for (let i = 0; i < 60; i++) { ctx.fillStyle = 'rgba(40,25,15,0.4)'; ctx.fillRect(rr(0, w), rr(0, h), rr(4, 14), 1.5); }
});
// écorce de bouleau : blanche avec lenticelles noires
const birchTex = () => makeTex(128, 256, (ctx, w, h) => {
  ctx.fillStyle = '#eeebe3'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(150,145,135,${rr(0.2, 0.4)})`; ctx.fillRect(rr(0, w), rr(0, h), rr(10, 40), rr(4, 12)); }
  for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(30,25,20,${rr(0.5, 0.9)})`; ctx.fillRect(rr(0, w), rr(0, h), rr(6, 30), rr(1.5, 4)); }
});

// =====================================================================
//  CONSTRUCTION DES GÉOMÉTRIES (triangles indépendants)
//  Attributs : position, normal (normales "douces" du feuillage), uv, aUp (orientation réelle
//  de la face, utilisée pour poser la neige sur le DESSUS des branches).
// =====================================================================
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _g = new THREE.Vector3();
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.up = []; }
  vert(p, n, uv, up) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(uv[0], uv[1]); this.up.push(up); }
  // quadrilatère P0..P3 (dans l'ordre du contour). Face avant orientée vers "out" (ou vers le haut)
  quad(P, UV, N, out) {
    _a.subVectors(P[1], P[0]); _b.subVectors(P[2], P[0]); _g.crossVectors(_a, _b).normalize();
    const flip = out ? _g.dot(out) < 0 : _g.y < 0;
    if (flip) _g.negate();
    const up = _g.y;
    for (const i of (flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3])) this.vert(P[i], N[i], UV[i], up);
  }
  // ajoute une géométrie Three.js (déjà placée)
  mesh(geo, uvFn, upK) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const uv = uvFn ? uvFn(U.getX(i), U.getY(i)) : [U.getX(i), U.getY(i)];
      this.u.push(uv[0], uv[1]);
      this.up.push(N.getY(i) * upK);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aUp', new THREE.Float32BufferAttribute(this.up, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// petite branche cylindrique de A vers B
function limb(b, A, B, r0, r1) {
  const d = new THREE.Vector3().subVectors(B, A), len = d.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true).translate(0, len / 2, 0);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AY, d.normalize()));
  geo.translate(A.x, A.y, A.z);
  b.mesh(geo, (u, v) => [u, v * len / 2.5], 0);
}

// branche de sapin : carte pliée en toit (Λ), qui retombe vers l'extérieur
function pineBranch(fol, a, y, len, droop, wid) {
  const dx = Math.sin(a), dz = Math.cos(a), sx = Math.cos(a), sz = -Math.sin(a);
  const st = V(dx * 0.15, y, dz * 0.15);
  const reach = 0.15 + len * Math.cos(droop);
  const tip = V(dx * reach, y - len * Math.sin(droop), dz * reach);
  const hw = wid / 2, f = -hw * 0.45;
  const nB = V(dx * 0.35, 0.8, dz * 0.35).normalize(), nT = V(dx, 0.55, dz).normalize();
  for (const s of [1, -1]) {
    const eT = tip.clone().add(V(sx * hw * s, f, sz * hw * s));
    const eB = st.clone().add(V(sx * hw * 0.45 * s, f * 0.45, sz * hw * 0.45 * s));
    const vE = s > 0 ? 1.0 : 0.12, vEB = 0.56 + (vE - 0.56) * 0.45;
    fol.quad([st, tip, eT, eB], [[0, 0.56], [1, 0.56], [1, vE], [0, vEB]], [nB, nT, nT, nB]);
  }
}

// SAPIN (épicéa) : étages de branches de plus en plus courts vers la cime
function pineTree(H) {
  const trunk = new GeoBuilder(), fol = new GeoBuilder();
  trunk.mesh(new THREE.CylinderGeometry(0.05, 0.32, H, 7, 1, true).translate(0, H / 2, 0), (u, v) => [u * 2, v * H / 2.5], 0);
  const y0 = rnd(1.7, 2.4), tiers = Math.round(rnd(9, 11)), maxR = rnd(2.5, 2.9);
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const y = y0 + (H - 1.4 - y0) * k;
    const r = 0.45 + (maxR - 0.45) * Math.pow(1 - k, 1.1);
    const n = Math.round(4 + 2.5 * (1 - k)), off = R() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = off + i * 6.2832 / n + rnd(-0.3, 0.3), len = r * rnd(0.85, 1.1);
      pineBranch(fol, a, y + rnd(-0.25, 0.25), len, 0.18 + 0.3 * (1 - k) + rnd(-0.06, 0.06), Math.max(0.75, len * 0.7));
    }
  }
  // cime : 2 cartes verticales croisées
  for (const a of [0, Math.PI / 2]) {
    const sx = Math.cos(a), sz = -Math.sin(a), yb = H - 2.0, yt = H + 0.25, n = V(0, 1, 0);
    const P = [V(-sx * 0.55, yb, -sz * 0.55), V(sx * 0.55, yb, sz * 0.55), V(sx * 0.06, yt, sz * 0.06), V(-sx * 0.06, yt, -sz * 0.06)];
    fol.quad(P, [[0, 0.12], [0, 1], [1, 0.6], [1, 0.52]], [n, n, n, n], V(Math.sin(a), 0, Math.cos(a)));
  }
  // coeur opaque (on ne voit plus le ciel à travers l'arbre)
  const ch = H - 1.0 - y0;
  fol.mesh(new THREE.ConeGeometry(maxR * 0.5, ch, 8, 1, true).translate(0, y0 + ch / 2 - 0.2, 0), (u, v) => [u, 0.02 + v * 0.08], 1);
  return { trunk: trunk.build(), fol: fol.build() };
}

// FEUILLU / BOULEAU : tronc + branches + houppier en cartes de feuilles
function broadTree(birch) {
  const trunk = new GeoBuilder(), fol = new GeoBuilder();
  const TH = birch ? rnd(8.5, 9.5) : rnd(5.5, 6.2);
  trunk.mesh(new THREE.CylinderGeometry(birch ? 0.08 : 0.12, birch ? 0.2 : 0.3, TH, 7, 1, true).translate(0, TH / 2, 0), (u, v) => [u * 2, v * TH / 2.5], 0);
  const C = V(0, birch ? 6.8 : 6.0, 0), RX = birch ? 2.2 : 3.0, RY = birch ? 3.1 : 2.5;
  const NB = birch ? 4 : 5;
  for (let i = 0; i < NB; i++) {
    const a = i * 6.2832 / NB + rnd(-0.4, 0.4), y = (birch ? 4.2 : 3.2) + i * 0.45;
    limb(trunk, V(0, y, 0), V(Math.sin(a) * RX * 0.7, C.y + rnd(-0.4, 0.9), Math.cos(a) * RX * 0.7), 0.1, 0.035);
  }
  // coeur opaque
  fol.mesh(new THREE.IcosahedronGeometry(1, 1).scale(RX * 0.62, RY * 0.62, RX * 0.62).translate(C.x, C.y, C.z), (u, v) => [u, 0.02 + v * 0.08], 1);
  // cartes de feuilles réparties sur l'ellipsoïde du houppier
  const NC = birch ? 44 : 52;
  for (let i = 0; i < NC; i++) {
    const d = V(rnd(-1, 1), rnd(-0.55, 1), rnd(-1, 1)).normalize();
    const pos = V(d.x * RX, d.y * RY, d.z * RX).multiplyScalar(rnd(0.5, 0.95)).add(C);
    const nrm = d.clone().add(V(rnd(-0.5, 0.5), rnd(-0.3, 0.5), rnd(-0.5, 0.5))).normalize();
    const t1 = new THREE.Vector3().crossVectors(nrm, Math.abs(nrm.y) > 0.9 ? AX : AY).normalize();
    const t2 = new THREE.Vector3().crossVectors(nrm, t1);
    const rot = R() * 6.28, c = Math.cos(rot), s = Math.sin(rot), hs = birch ? rnd(0.75, 1.0) : rnd(0.95, 1.3);
    const e1 = t1.clone().multiplyScalar(c).addScaledVector(t2, s).multiplyScalar(hs);
    const e2 = t2.clone().multiplyScalar(c).addScaledVector(t1, -s).multiplyScalar(hs);
    const P = [pos.clone().sub(e1).sub(e2), pos.clone().add(e1).sub(e2), pos.clone().add(e1).add(e2), pos.clone().sub(e1).add(e2)];
    const N = P.map(p => V((p.x - C.x) / RX, (p.y - C.y) / RY + 0.2, (p.z - C.z) / RX).normalize());
    fol.quad(P, [[0, 0.12], [1, 0.12], [1, 1], [0, 1]], N, d);
  }
  return { trunk: trunk.build(), fol: fol.build() };
}

// =====================================================================
//  SHADERS : vent, fondu LOD tramé, neige sur le dessus des branches, normales douces
// =====================================================================
const VERT_COMMON = `#include <common>
uniform float uTime, uLodD, uLodBand;
varying float vLodF;
#ifdef SNOW
  attribute float aUp;
  varying float vUp;
#endif`;
const VERT_BEGIN = `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 frdIp = instanceMatrix[3].xyz;
#else
  vec3 frdIp = vec3(0.0);
#endif
#ifdef SNOW
  vUp = aUp;
#endif
#ifdef WIND
  float frdSw = max(position.y - 2.0, 0.0) * 0.028;
  transformed.x += sin(uTime * 1.3 + frdIp.x * 0.07 + frdIp.z * 0.05) * frdSw;
  transformed.z += cos(uTime * 1.05 + frdIp.z * 0.07 - frdIp.x * 0.03) * frdSw * 0.7;
#endif
  vLodF = 0.0;
#ifdef LODFADE
  vLodF = clamp((distance(cameraPosition.xz, frdIp.xz) - (uLodD - uLodBand)) / uLodBand, 0.0, 1.0);
  if (vLodF >= 1.0) transformed = vec3(0.0);
#endif`;
const FRAG_COMMON = `#include <common>
varying float vLodF;
#ifdef SNOW
  varying float vUp;
  uniform float uSnow;
#endif
float frdIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const FRAG_CLIP = `#include <clipping_planes_fragment>
#ifdef LODFADE
  if (frdIGN(gl_FragCoord.xy) < vLodF) discard;
#endif`;
const FRAG_COLOR = `#include <color_fragment>
#ifdef SNOW
  float frdUp = gl_FrontFacing ? vUp : -vUp;
  float frdSnow = smoothstep(0.25, 0.7, frdUp) * uSnow;
  #ifdef USE_MAP
    float frdLum = texture2D(map, vMapUv).g;
  #else
    float frdLum = 1.0;
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.97) * (0.55 + 0.45 * frdLum), frdSnow);
#endif`;
const FRAG_NORMAL = `#include <normal_fragment_maps>
#ifdef FOLIAGE_N
  normal = normalize(vNormal);
#endif`;

function patchTree(mat, o) {
  const d = mat.defines = Object.assign({}, mat.defines);
  if (o.wind) d.WIND = '';
  if (o.lod) d.LODFADE = '';
  if (o.snow) d.SNOW = '';
  if (o.fn) d.FOLIAGE_N = '';
  mat.customProgramCacheKey = () => 'frdTree_' + o.key;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = windU; sh.uniforms.uLodD = LODU.d; sh.uniforms.uLodBand = LODU.band; sh.uniforms.uSnow = SNOWU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_COMMON).replace('#include <begin_vertex>', VERT_BEGIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_COMMON).replace('#include <clipping_planes_fragment>', FRAG_CLIP)
      .replace('#include <color_fragment>', FRAG_COLOR).replace('#include <normal_fragment_maps>', FRAG_NORMAL);
  };
  return mat;
}
const treeMat = (params, o) => patchTree(new THREE.MeshStandardMaterial(params), o);

// impostor : panneau tourné vers la caméra, vue choisie parmi les 8 selon l'angle,
// normales lues dans l'atlas puis tournées avec l'arbre -> éclairage correct de loin
function impostorMaterial(v) {
  const m = new THREE.MeshStandardMaterial({ map: v.rtC.texture, alphaTest: 0.4, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  m.defines = Object.assign({}, m.defines, { FRAMES: CFG.frames.toFixed(1) });
  m.customProgramCacheKey = () => 'frdImpostor';
  const nTex = v.rtN.texture;
  m.onBeforeCompile = sh => {
    sh.uniforms.uLodD = LODU.d; sh.uniforms.uLodBand = LODU.band; sh.uniforms.uImpN = { value: nTex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uLodD, uLodBand;
varying float vLodF;
varying float vYaw;`)
      .replace('#include <project_vertex>', `
  vec3 ipI = instanceMatrix[3].xyz;
  vec2 dI = cameraPosition.xz - ipI.xz;
  float distI = max(length(dI), 0.001);
  dI /= distI;
  float sxI = length(instanceMatrix[0].xyz), syI = length(instanceMatrix[1].xyz);
  float yawI = atan(-instanceMatrix[0].z, instanceMatrix[0].x);
  float frI = mod(floor((atan(dI.x, dI.y) - yawI) / 6.2831853 * FRAMES + 0.5), FRAMES);
  vMapUv = vec2((frI + uv.x) / FRAMES, uv.y);
  vYaw = yawI;
  vLodF = clamp((distI - (uLodD - uLodBand)) / uLodBand, 0.0, 1.0);
  vec3 wpI = ipI + vec3(dI.y, 0.0, -dI.x) * position.x * sxI + vec3(0.0, position.y * syI, 0.0);
  if (vLodF <= 0.0) wpI = ipI;
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(wpI, 1.0);
  gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uImpN;
varying float vLodF;
varying float vYaw;
float frdIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (frdIGN(gl_FragCoord.xy) > vLodF) discard;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 nL = texture2D(uImpN, vMapUv).xyz * 2.0 - 1.0;
    float cY = cos(vYaw), sY = sin(vYaw);
    vec3 nW = vec3(nL.x * cY + nL.z * sY, nL.y, -nL.x * sY + nL.z * cY);
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  }`);
  };
  return m;
}

// matériau de "photo" des normales (espace de l'arbre)
function normalBakeMat(map) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { map: { value: map }, useMap: { value: map ? 1 : 0 } },
    vertexShader: `varying vec3 vN; varying vec2 vUv;
      void main(){ vN = normal; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float useMap; varying vec3 vN; varying vec2 vUv;
      void main(){
        if (useMap > 0.5 && texture2D(map, vUv).a < 0.5) discard;
        gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0);
      }`
  });
}

// =====================================================================
//  IMPOSTORS : on photographie chaque modèle d'arbre sous 8 angles (couleur + normales)
// =====================================================================
const NBG = new THREE.Color(0.5, 0.5, 1.0);
function bakeImpostor(v, px) {
  const FR = CFG.frames;
  const box = new THREE.Box3().setFromBufferAttribute(v.fol.attributes.position);
  box.union(new THREE.Box3().setFromBufferAttribute(v.trunk.attributes.position));
  let rMax = 0;
  for (const g of [v.fol, v.trunk]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) rMax = Math.max(rMax, Math.hypot(p.getX(i), p.getZ(i))); }
  const y0 = Math.min(0, box.min.y) - 0.1, fhW = box.max.y + 0.2 - y0, fwW = rMax * 2 + 0.3, cy = y0 + fhW / 2;
  const fh = px, fw = Math.max(16, Math.round(px * fwW / fhW));
  const opts = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
  const rtC = new THREE.WebGLRenderTarget(fw * FR, fh, opts), rtN = new THREE.WebGLRenderTarget(fw * FR, fh, opts);
  const cam = new THREE.OrthographicCamera(-fwW / 2, fwW / 2, fhW / 2, -fhW / 2, 0.1, rMax * 2 + 80);
  const sc = new THREE.Scene(), mT = new THREE.Mesh(v.trunk), mF = new THREE.Mesh(v.fol);
  sc.add(mT, mF);
  const albT = new THREE.MeshBasicMaterial({ map: v.trunkMap, color: v.trunkCol });
  const albF = patchTree(new THREE.MeshBasicMaterial({ map: v.folTex, color: v.mid, alphaTest: 0.5, side: THREE.DoubleSide }), { snow: v.snow, key: 'bake' });
  const nT = normalBakeMat(null), nF = normalBakeMat(v.folTex);
  const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
  const prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
  const dist = rMax + 30;
  renderer.autoClear = false;
  try {
    for (const [rt, a, b, bg] of [[rtC, albT, albF, v.mid], [rtN, nT, nF, NBG]]) {
      mT.material = a; mF.material = b;
      rt.viewport.set(0, 0, fw * FR, fh); renderer.setRenderTarget(rt);
      renderer.setClearColor(bg, 0); renderer.clear(true, true, true);
      for (let k = 0; k < FR; k++) {
        const ph = k / FR * Math.PI * 2;
        cam.position.set(Math.sin(ph) * dist, cy, Math.cos(ph) * dist); cam.lookAt(0, cy, 0); cam.updateMatrixWorld();
        rt.viewport.set(k * fw, 0, fw, fh); renderer.setRenderTarget(rt);
        renderer.render(sc, cam);
      }
    }
  } finally {
    renderer.setRenderTarget(prevRT); renderer.autoClear = prevAuto; renderer.setClearColor(prevCol, prevA);
  }
  for (const m of [albT, albF, nT, nF]) m.dispose();
  v.rtC = rtC; v.rtN = rtN;
  v.impGeo = new THREE.PlaneGeometry(fwW, fhW).translate(0, cy, 0);
  v.impGeo.boundingSphere = new THREE.Sphere(V(0, cy, 0), Math.hypot(fwW, fhW) / 2);
  v.impMat = impostorMaterial(v);
}

// =====================================================================
//  CONSTRUCTION DE LA FORÊT
// =====================================================================
const midCol = (c, k) => new THREE.Color().setHSL((c[0] + c[1]) / 2, (c[2] + c[3]) / 2, (c[4] + c[5]) / 2).multiplyScalar(k);
const clampK = x => Math.min(1.4, Math.max(0.7, x));

export function buildForest() {
  const T = G.T, Q = G.Q, qk = CFG.lod[G.QK] ? G.QK : 'haute';
  LODU.d.value = CFG.lod[qk]; LODU.band.value = CFG.band; SNOWU.value = T.caps ? 1 : 0;
  F.cells = [];

  // --- textures et matériaux
  const nTex = needleTex(), lTex = leafTex();
  nTex.anisotropy = lTex.anisotropy = Q.aniso;
  const barkMap = HD.bark ? HD.bark.map : barkTex(), birchMap = birchTex();
  const trunkMat = treeMat({ map: barkMap, normalMap: HD.bark ? HD.bark.normalMap || null : null, roughnessMap: HD.bark ? HD.bark.roughnessMap || null : null, roughness: 1 }, { wind: 1, lod: 1, key: 'trunk' });
  const birchMat = treeMat({ map: birchMap, roughness: 0.9 }, { wind: 1, lod: 1, key: 'trunk' });
  const needleMat = treeMat({ map: nTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }, { wind: 1, lod: 1, fn: 1, snow: !!T.caps, key: 'fol' });
  const leafMat = treeMat({ map: lTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }, { wind: 1, lod: 1, fn: 1, key: 'fol' });
  const depth = tex => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const nDepth = depth(nTex), lDepth = depth(lTex);

  // --- 4 modèles d'arbres (2 sapins, 1 feuillu, 1 bouleau)
  const pc = T.pineCol, bc = T.broadCol, K = CFG.tint;
  const pineBase = { col: pc, folTex: nTex, folMat: needleMat, depthMat: nDepth, trunkMap: barkMap, trunkMat, trunkCol: new THREE.Color(HD.bark ? 0xb09a88 : 0x8a6a4e), mid: midCol(pc, K), snow: !!T.caps, r: 0.35 };
  const broadBase = { col: bc, folTex: lTex, folMat: leafMat, depthMat: lDepth, mid: midCol(bc, K), snow: false, r: 0.3 };
  const pineA = Object.assign(pineTree(12), pineBase, { trees: [] });
  const pineB = Object.assign(pineTree(13), pineBase, { trees: [] });
  const broad = Object.assign(broadTree(false), broadBase, { trunkMap: barkMap, trunkMat, trunkCol: new THREE.Color(HD.bark ? 0x9a8270 : 0x7a5a40), trees: [] });
  const birch = Object.assign(broadTree(true), broadBase, { trunkMap: birchMap, trunkMat: birchMat, trunkCol: new THREE.Color(0xffffff), trees: [] });
  const variants = [pineA, pineB, broad, birch];

  // --- placement (mêmes règles que l'ancienne forêt)
  const ok = (x, z) => Math.hypot(x, z) < 640 && trackDist(x, z) > ROAD_W / 2 + 7 && (!T.lake || terrainH(x, z) > WATER_Y + 0.8) && isClear(x, z);
  const bandPt = () => { const i = Math.floor(R() * NS), s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + 4 + Math.pow(R(), 1.6) * 75); return [x + rnd(-2, 2), z + rnd(-2, 2)]; };
  const anyPt = () => { const a = R() * 6.283, r = Math.sqrt(R()) * 640; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const place = (n, gen, pick) => {
    for (let k = 0; k < n; k++) {
      const [x, z] = gen();
      if (ok(x, z)) pick().trees.push({ x, z, y: terrainH(x, z) - 0.2, s: rnd(0.75, 1.5), rot: R() * 6.28, sy: rnd(0.9, 1.25) });
    }
  };
  const pickPine = () => (R() < 0.5 ? pineA : pineB), pickBroad = () => (R() < T.birch ? birch : broad);
  place(4200 * T.pine * Q.trees, bandPt, pickPine); place(3000 * T.pine * Q.trees, anyPt, pickPine);
  place(2600 * T.broad * Q.trees, bandPt, pickBroad); place(1500 * T.broad * Q.trees, anyPt, pickBroad);

  const setM = t => { _q.setFromAxisAngle(UP, t.rot); _m.compose(_p.set(t.x, t.y, t.z), _q, _s.set(t.s, t.s * t.sy, t.s)); };
  const cellMap = new Map();
  for (const v of variants) {
    if (!v.trees.length) continue;
    const c = v.col;
    for (const t of v.trees) {
      t.c = new THREE.Color().setHSL(rnd(c[0], c[1]), rnd(c[2], c[3]), rnd(c[4], c[5])).multiplyScalar(K);
      addObstacle(t.x, t.z, v.r * t.s, 20);
    }
    bakeImpostor(v, CFG.impPx[qk]);

    // LOD 1 : tous les impostors du modèle en 1 seul draw call
    const imp = new THREE.InstancedMesh(v.impGeo, v.impMat, v.trees.length);
    v.trees.forEach((t, i) => {
      setM(t); imp.setMatrixAt(i, _m);
      imp.setColorAt(i, _c.setRGB(clampK(t.c.r / Math.max(v.mid.r, 1e-3)), clampK(t.c.g / Math.max(v.mid.g, 1e-3)), clampK(t.c.b / Math.max(v.mid.b, 1e-3))));
    });
    imp.frustumCulled = false; imp.userData.noSplit = true;
    scene.add(imp);

    // LOD 0 : vrais arbres par blocs
    const groups = new Map();
    for (const t of v.trees) {
      const k = Math.floor(t.x / CFG.cell) + ',' + Math.floor(t.z / CFG.cell);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    for (const [k, list] of groups) {
      const tr = new THREE.InstancedMesh(v.trunk, v.trunkMat, list.length), fo = new THREE.InstancedMesh(v.fol, v.folMat, list.length);
      list.forEach((t, i) => { setM(t); tr.setMatrixAt(i, _m); fo.setMatrixAt(i, _m); tr.setColorAt(i, v.trunkCol); fo.setColorAt(i, t.c); });
      fo.customDepthMaterial = v.depthMat;
      if (!cellMap.has(k)) {
        const [ix, iz] = k.split(',').map(Number);
        cellMap.set(k, { x: (ix + 0.5) * CFG.cell, z: (iz + 0.5) * CFG.cell, meshes: [], vis: true });
      }
      for (const m of [tr, fo]) {
        m.castShadow = m.receiveShadow = true; m.userData.noSplit = true;
        m.computeBoundingSphere(); scene.add(m);
        cellMap.get(k).meshes.push(m);
      }
    }
  }
  F.cells = [...cellMap.values()];
}

// à appeler à chaque image : on n'envoie au GPU que les blocs de vrais arbres proches de la caméra
export function updateForest() {
  if (!F.cells.length) return;
  const cp = camera.position, r = LODU.d.value + CFG.cell * 0.75, r2 = r * r;
  for (const c of F.cells) {
    const v = (c.x - cp.x) ** 2 + (c.z - cp.z) ** 2 < r2;
    if (v !== c.vis) { c.vis = v; for (const m of c.meshes) m.visible = v; }
  }
}
