// Modèle 3D procédural de la Twingo 1 (1993-2007), construit en code : aucun fichier, aucune licence à gérer.
// Repère châssis : avant = -Z, droite = +X, haut = +Y ; origine = centre du bas de caisse physique.
// Les profils sont dessinés de côté en (s, y) avec s = -z (s > 0 vers l'avant), puis extrudés en largeur.
// Cotes [fiche] : longueur 3,43 m, largeur 1,63 m, hauteur 1,42 m. Formes et détails [estim, d'après photos].
// Pas de logo Renault (règle du projet).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const BEVEL = 0.05;        // arrondi des arêtes de la caisse (m)
const BODY_WIDTH = 1.60;   // caisse, hors rétroviseurs
const GLASS_WIDTH = 1.46;  // pavillon, plus étroit (rentrée de caisse)
const SILL = -0.27;        // bas de caisse
const ARCH_R = 0.37;       // passages de roue (rayon visible ≈ ARCH_R - BEVEL)

// Pavillon « monospace » : pare-brise très incliné dans le prolongement du capot, hayon presque vertical.
const CABIN = [[0.98, 0.36], [0.14, 0.84], [-0.30, 0.86], [-1.00, 0.855], [-1.30, 0.83], [-1.56, 0.50], [-1.62, 0.36]];
const WINDSCREEN = [CABIN[0], CABIN[1]];
const REAR_WINDOW = [CABIN[4], CABIN[5]];
// Vitres latérales (dans le profil du pavillon, en retrait de ~5 cm) : porte + custode.
const DOOR_WINDOW = [[0.76, 0.42], [0.12, 0.79], [-0.52, 0.80], [-0.52, 0.42]];
const QUARTER_WINDOW = [[-0.64, 0.42], [-0.64, 0.80], [-1.22, 0.78], [-1.46, 0.48], [-1.50, 0.42]];

function materials(color, envMap) {
  return {
    paint: new THREE.MeshPhysicalMaterial({
      color, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMap,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x1a2530, roughness: 0.04, metalness: 0.85, envMap, side: THREE.DoubleSide,
    }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.8, envMap }),
    black: new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({
      color: 0xdfe6ea, roughness: 0.05, metalness: 0.5, emissive: 0xfff1d0, emissiveIntensity: 0.3, envMap,
    }),
    tail: new THREE.MeshStandardMaterial({
      color: 0x6e0a0a, roughness: 0.15, emissive: 0xff2010, emissiveIntensity: 0.3, envMap,
    }),
    orange: new THREE.MeshStandardMaterial({ color: 0xd9730d, roughness: 0.2, emissive: 0x552200, envMap }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }),
    plateBand: new THREE.MeshStandardMaterial({ color: 0x1d3f9a, roughness: 0.5 }),
  };
}

// Passage de roue : arc par le haut, de l'arrière vers l'avant, entre deux points du bas de caisse.
function arch(c, y0, n = 14) {
  const a = Math.asin(THREE.MathUtils.clamp((SILL - y0) / ARCH_R, -1, 1));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const ang = Math.PI - a + (2 * a - Math.PI) * (i / n);
    pts.push([c + ARCH_R * Math.cos(ang), y0 + ARCH_R * Math.sin(ang)]);
  }
  return pts;
}

// Bas de caisse : nez court et arrondi, capot plongeant, ceinture haute, arrière vertical.
function lowerProfile(hz, off, axleY) {
  return [
    [-1.67, SILL],
    ...arch(-hz - off, axleY), ...arch(hz - off, axleY),
    [1.66, SILL], [1.715, -0.12], [1.71, 0.05], [1.67, 0.13], [1.30, 0.25], [1.0, 0.34], [0.95, 0.36],
    [-1.60, 0.36], [-1.69, 0.20], [-1.715, -0.10], [-1.70, -0.20],
  ];
}

// Profil (s, y) extrudé sur toute la largeur, arêtes arrondies. Largeur totale = width.
function extrude(profile, width) {
  const shape = new THREE.Shape(profile.map(([s, y]) => new THREE.Vector2(s, y)));
  const depth = width - 2 * BEVEL;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 4,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2); // s → -z, épaisseur → x
  return geo;
}

// Vitre latérale plate posée sur le flanc du pavillon (x = côté).
function sideGlass(poly, x) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([s, y]) => new THREE.Vector2(s, y))));
  geo.rotateY(Math.PI / 2);
  geo.translate(x, 0, 0);
  return geo;
}

// Repère le long d'un segment du profil : point à `along` m de a, décalé de `out` m vers l'extérieur.
function onSegment([a, b], along, out) {
  const ds = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(ds, dy);
  const us = ds / len;
  const uy = dy / len;
  return { s: a[0] + us * along + uy * out, y: a[1] + uy * along - us * out, len, angle: Math.atan2(dy, -ds) };
}

// Vitre posée sur une face inclinée (pare-brise, lunette arrière).
function segmentGlass(seg, halfW, out, trim) {
  const p0 = onSegment(seg, trim, out);
  const p1 = onSegment(seg, p0.len - trim, out);
  const v = [-halfW, p0.y, -p0.s, halfW, p0.y, -p0.s, halfW, p1.y, -p1.s, -halfW, p1.y, -p1.s];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);

// Renvoie { group, setBrake(on) } : group = toute la carrosserie (sans les roues).
export function buildTwingoBody(spec, { envMap = null } = {}) {
  const M = materials(spec.color, envMap);
  const group = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Caisse + pavillon
  const hz = spec.wheelbase / 2;
  const off = spec.wheelOffsetZ ?? 0;
  const axleY = spec.wheelY - spec.suspension.restLength * 0.67; // roue chargée, à l'arrêt [estim]
  add(extrude(lowerProfile(hz, off, axleY), BODY_WIDTH), M.paint);
  add(extrude(CABIN, GLASS_WIDTH), M.paint);

  // Vitrage
  const out = BEVEL + 0.004;
  add(segmentGlass(WINDSCREEN, GLASS_WIDTH / 2 - 0.07, out, 0.05), M.glass);
  add(segmentGlass(REAR_WINDOW, GLASS_WIDTH / 2 - 0.10, out, 0.04), M.glass);
  for (const side of [-1, 1]) {
    const x = side * (GLASS_WIDTH / 2 + 0.003);
    add(sideGlass(DOOR_WINDOW, x), M.glass);
    add(sideGlass(QUARTER_WINDOW, x), M.glass);
  }

  // Essuie-glaces au pied du pare-brise
  const wiper = onSegment(WINDSCREEN, 0.10, BEVEL + 0.015);
  for (const x of [-0.30, 0.22]) add(rbox(0.45, 0.012, 0.02, 0.005), M.black, x, wiper.y, -wiper.s, wiper.angle);

  // Optiques avant « yeux de grenouille » posés sur le capot, clignotants dans le bouclier
  for (const side of [-1, 1]) {
    const eye = add(new THREE.SphereGeometry(1, 24, 16), M.head, side * 0.52, 0.20, -1.53);
    eye.scale.set(0.17, 0.095, 0.12);
    add(rbox(0.12, 0.05, 0.03, 0.01), M.orange, side * 0.66, -0.12, -1.795);
  }

  // Boucliers gris (plastique brut), prise d'air « sourire », plaques
  add(rbox(1.64, 0.24, 0.16, 0.06), M.plastic, 0, -0.16, -1.71);
  add(rbox(1.64, 0.24, 0.16, 0.06), M.plastic, 0, -0.16, 1.71);
  add(rbox(0.56, 0.06, 0.03, 0.015), M.black, 0, 0.0, -1.765);
  for (const z of [-1.797, 1.797]) {
    add(new THREE.BoxGeometry(0.52, 0.11, 0.012), M.plate, 0, -0.16, z);
    for (const x of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.04, 0.11, 0.014), M.plateBand, x, -0.16, z);
  }

  // Feux arrière verticaux dans les coins
  for (const side of [-1, 1]) add(rbox(0.17, 0.32, 0.05), M.tail, side * 0.66, 0.16, 1.73);

  // Rétroviseurs, poignées, joints de portes
  for (const side of [-1, 1]) {
    add(rbox(0.16, 0.11, 0.07, 0.025), M.black, side * (GLASS_WIDTH / 2 + 0.12), 0.47, -0.72);
    add(new THREE.BoxGeometry(0.06, 0.03, 0.04), M.black, side * (GLASS_WIDTH / 2 + 0.05), 0.44, -0.72);
    const xs = side * (BODY_WIDTH / 2 + 0.002);
    add(new THREE.BoxGeometry(0.02, 0.03, 0.12), M.plastic, xs + side * 0.008, 0.28, 0.42);
    add(new THREE.BoxGeometry(0.006, 0.62, 0.006), M.black, xs, 0.05, 0.58);
    add(new THREE.BoxGeometry(0.006, 0.62, 0.006), M.black, xs, 0.05, -0.78);
  }

  // Pot d'échappement
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 12).rotateX(Math.PI / 2), M.black, 0.45, -0.30, 1.72);

  return {
    group,
    // Feux stop : s'allument au freinage.
    setBrake(on) {
      M.tail.emissiveIntensity = on ? 2.5 : 0.3;
    },
  };
}
