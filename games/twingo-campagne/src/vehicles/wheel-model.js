// Roue procédurale : pneu au profil arrondi (flancs), jante tôle, enjoliveurs avec fentes (on voit la roue tourner).
// Axe de la roue = X. Renvoie un Group à placer dans le groupe « spin » du véhicule.
import * as THREE from 'three';

const TYRE_MAT = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.92 });
const SLOT_MAT = new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.7 });

export function buildWheel(spec, { envMap = null } = {}) {
  const r = spec.wheelRadius;
  const w = spec.wheelWidth;
  const rim = r * 0.62; // jante 13 pouces ≈ 0,165 m de rayon
  const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea3, roughness: 0.4, metalness: 0.7, envMap });
  const group = new THREE.Group();

  // Pneu : profil (rayon, position le long de l'axe) tourné autour de l'axe.
  const profile = [[rim, -0.46], [r * 0.9, -0.5], [r * 0.98, -0.42], [r, -0.22], [r, 0.22], [r * 0.98, 0.42], [r * 0.9, 0.5], [rim, 0.46]]
    .map(([a, b]) => new THREE.Vector2(a, b * w));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(profile, 32).rotateZ(Math.PI / 2), TYRE_MAT);
  tyre.castShadow = true;
  tyre.receiveShadow = true;
  group.add(tyre);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rim, rim, w * 0.88, 24).rotateZ(Math.PI / 2), steel);
  group.add(disc);

  // Enjoliveur de chaque côté + 4 fentes + écrou central
  for (const side of [-1, 1]) {
    const x = side * (w * 0.44 + 0.009);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rim * 0.92, rim * 0.92, 0.018, 24).rotateZ(Math.PI / 2), steel);
    cap.position.x = x;
    group.add(cap);
    for (let k = 0; k < 4; k++) {
      const t = Math.PI / 4 + (k * Math.PI) / 2;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, rim * 0.38, 0.035), SLOT_MAT);
      slot.position.set(x + side * 0.009, Math.sin(t) * rim * 0.55, Math.cos(t) * rim * 0.55);
      slot.rotation.x = Math.PI / 2 - t;
      group.add(slot);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12).rotateZ(Math.PI / 2), SLOT_MAT);
    hub.position.x = x + side * 0.01;
    group.add(hub);
  }
  return group;
}
