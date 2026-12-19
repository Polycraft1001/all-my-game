// Caméras : poursuite (suit le cap avec retard, recule avec la vitesse) et capot.
// Lissage exponentiel indépendant du nombre d'images par seconde.
// « Sensation de vitesse » (purement visuelle, ne touche pas à la physique) :
// - FOV qui s'élargit avec la vitesse ;
// - la caméra recule quand on accélère et se rapproche quand on freine ;
// - légères vibrations qui augmentent avec la vitesse.
// La caméra de poursuite reste au-dessus du relief (option groundAt(x, z) → hauteur du sol).
import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _shake = new THREE.Vector3();

const DEFAULTS = {
  distance: 4.6,         // m derrière la voiture à l'arrêt
  distancePerSpeed: 0.03, // m de recul en plus par m/s
  height: 1.55,          // m au-dessus de la voiture (plus bas = plus de sensation de vitesse)
  lookHeight: 0.9,       // point visé au-dessus du centre de la voiture
  posStiffness: 6,       // plus grand = caméra plus « collée »
  yawStiffness: 4,       // vitesse à laquelle la caméra se replace derrière
  groundClearance: 0.6,  // m minimum entre la caméra et le sol sous elle
  groundAt: null,        // (x, z) => hauteur du sol (m). null = sol plat à y = 0
  hoodOffset: new THREE.Vector3(0, 0.55, -1.15), // repère châssis

  // Sensation de vitesse
  fovBoost: 16,          // degrés ajoutés au FOV de base à fovSpeed
  fovSpeed: 40,          // m/s (≈ 145 km/h) où le boost est complet
  fovStiffness: 3,       // vitesse de variation du FOV
  accelPull: 0.15,       // m de recul par m/s² d'accélération (négatif au freinage)
  accelMaxPull: 1.0,     // m, limite du recul / rapprochement
  accelStiffness: 5,     // lissage de l'accélération mesurée
  shake: 0.03,           // m, amplitude max des vibrations (poursuite)
  shakeHood: 0.01,       // m, amplitude max des vibrations (capot)
};

export class CameraRig {
  constructor(camera, options = {}) {
    this.camera = camera;
    this.o = { ...DEFAULTS, ...options };
    this.mode = 'chase';
    this.yaw = 0;
    this.snap = true;          // place la caméra directement au premier update
    this.baseFov = camera.fov;
    this.basePos = new THREE.Vector3(); // position lissée, sans vibrations
    this.prevSpeed = 0;
    this.accel = 0;            // m/s², variation lissée de |vitesse|
    this.time = 0;
  }

  toggle() {
    this.mode = this.mode === 'chase' ? 'hood' : 'chase';
    this.snap = true;
  }

  // Hauteur minimale autorisée pour la caméra en (x, z).
  #floor(x, z) {
    const g = this.o.groundAt ? this.o.groundAt(x, z) : 0;
    return (Number.isFinite(g) ? g : 0) + this.o.groundClearance;
  }

  // target : Object3D de la voiture (déjà interpolé). speed : m/s.
  update(dt, target, speed) {
    const cam = this.camera;
    const o = this.o;
    const sp = Math.abs(speed);
    this.time += dt;

    // Accélération mesurée (lissée, car la vitesse ne change qu'aux pas physiques).
    if (this.snap) this.accel = 0;
    else if (dt > 1e-4) {
      const a = (sp - this.prevSpeed) / dt;
      this.accel += (a - this.accel) * (1 - Math.exp(-o.accelStiffness * dt));
    }
    this.prevSpeed = sp;

    // FOV dynamique : progression en carré, discret à basse vitesse, net à haute vitesse.
    const k = Math.min(sp / o.fovSpeed, 1);
    const fovTarget = this.baseFov + o.fovBoost * k * k;
    cam.fov = this.snap ? fovTarget : cam.fov + (fovTarget - cam.fov) * (1 - Math.exp(-o.fovStiffness * dt));
    cam.updateProjectionMatrix();

    // Vibrations : somme de sinus (doux, pas de bruit aléatoire saccadé).
    const t = this.time;
    _shake.set(
      Math.sin(t * 23.1) * 0.6 + Math.sin(t * 37.7 + 0.5) * 0.4,
      Math.sin(t * 29.3 + 1.3) * 0.6 + Math.sin(t * 41.9 + 0.7) * 0.4,
      0
    ).multiplyScalar(k * k);

    if (this.mode === 'hood') {
      cam.position.copy(o.hoodOffset).applyQuaternion(target.quaternion).add(target.position);
      cam.quaternion.copy(target.quaternion); // la caméra regarde -Z, comme l'avant de la voiture
      cam.position.addScaledVector(_shake.applyQuaternion(target.quaternion), o.shakeHood);
      this.snap = false;
      return;
    }

    // On ne suit que le cap (yaw) : la caméra ne se retourne pas quand la voiture fait un tonneau.
    _fwd.set(0, 0, -1).applyQuaternion(target.quaternion);
    const yawTarget = Math.atan2(-_fwd.x, -_fwd.z);
    if (this.snap) this.yaw = yawTarget;
    else this.yaw += wrapAngle(yawTarget - this.yaw) * (1 - Math.exp(-o.yawStiffness * dt));

    const pull = THREE.MathUtils.clamp(this.accel * o.accelPull, -o.accelMaxPull, o.accelMaxPull);
    const dist = o.distance + sp * o.distancePerSpeed + pull;
    _desired.set(Math.sin(this.yaw) * dist, o.height, Math.cos(this.yaw) * dist).add(target.position);
    // Plancher relatif au relief (avant : y >= 0,4 m absolu → caméra très haut dans les creux).
    _desired.y = Math.max(_desired.y, this.#floor(_desired.x, _desired.z));

    if (this.snap) this.basePos.copy(_desired);
    else this.basePos.lerp(_desired, 1 - Math.exp(-o.posStiffness * dt));
    // Le lissage peut couper une bosse : on revérifie le sol sous la position finale.
    this.basePos.y = Math.max(this.basePos.y, this.#floor(this.basePos.x, this.basePos.z));
    this.snap = false;

    cam.position.copy(this.basePos).addScaledVector(_shake, o.shake);
    _look.copy(target.position);
    _look.y += o.lookHeight;
    cam.lookAt(_look);
  }
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
