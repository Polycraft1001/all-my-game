import * as THREE from 'three';

// =====================================================================
//  UTILITAIRES partagés
// =====================================================================
export const $ = id => document.getElementById(id);

export function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// générateur aléatoire : déterministe pendant la construction du circuit (même forêt à chaque partie)
export const rng = { fn: Math.random };
export const R = () => rng.fn();
export const rnd = (a, b) => a + R() * (b - a);

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const gkey = (ix, iz) => ix * 100003 + iz;
export const clamp = THREE.MathUtils.clamp;
export const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };

// objets temporaires réutilisés (évite de créer des objets à chaque image)
export const UP = new THREE.Vector3(0, 1, 0);
export const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
