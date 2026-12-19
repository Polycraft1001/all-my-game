// Caméras : poursuite (suit le cap avec retard, recule avec la vitesse) et capot.
// Lissage exponentiel indépendant du nombre d'images par seconde.
import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();

const DEFAULTS = {
  distance: 5.5,         // m derrière la voiture à l'arrêt
  distancePerSpeed: 0.04, // m de recul en plus par m/s
  height: 2.0,    // m au-dessus de la voiture
  lookHeight: 1.0,       // point visé au-dessus du centre de la voiture
  posStiffness: 6,       // plus grand = caméra plus « collée »
  yawStiffness: 4,// vitesse à laquelle la caméra se replace derrière
  minY: 0.4,      // ne pas passer sous le sol (sol plat pour l'instant)
  hoodOffset: new THREE.Vector3(0, 0.55, -1.15), // repère châssis
};

export class CameraRig {
  constructor(camera, options = {}) {
    this.camera = camera;
    this.o = { ...DEFAULTS, ...options };
    this.mode = 'chase';
    this.yaw = 0;
    this.snap = true; // place la caméra directement au premier update
  }

  toggle() {
    this.mode = this.mode === 'chase' ? 'hood' : 'chase';
    this.snap = true;
  }

  // target : Object3D de la voiture (déjà interpolé). speed : m/s.
  update(dt, target, speed) {
    const cam = this.camera;
    const o = this.o;

    if (this.mode === 'hood') {
      cam.position.copy(o.hoodOffset).applyQuaternion(target.quaternion).add(target.position);
      cam.quaternion.copy(target.quaternion); // la caméra regarde -Z, comme l'avant de la voiture
      return;
    }

    // On ne suit que le cap (yaw) : la caméra ne se retourne pas quand la voiture fait un tonneau.
    _fwd.set(0, 0, -1).applyQuaternion(target.quaternion);
    const yawTarget = Math.atan2(-_fwd.x, -_fwd.z);
    if (this.snap) this.yaw = yawTarget;
    else this.yaw += wrapAngle(yawTarget - this.yaw) * (1 - Math.exp(-o.yawStiffness * dt));

    const dist = o.distance + Math.abs(speed) * o.distancePerSpeed;
    _desired.set(Math.sin(this.yaw) * dist, o.height, Math.cos(this.yaw) * dist).add(target.position);
    _desired.y = Math.max(_desired.y, o.minY);

    if (this.snap) cam.position.copy(_desired);
    else cam.position.lerp(_desired, 1 - Math.exp(-o.posStiffness * dt));
    this.snap = false;

    _look.copy(target.position);
    _look.y += o.lookHeight;
    cam.lookAt(_look);
  }
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
