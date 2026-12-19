// Monde physique Rapier + lien corps physiques → meshes Three.js (avec interpolation).
import * as RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export class PhysicsWorld {
  // Rapier est en WASM : il faut attendre init() avant de créer le monde.
  static async create(gravity) {
    await RAPIER.init();
    return new PhysicsWorld(gravity);
  }

  constructor(gravity) {
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World(gravity);
    this.links = [];          // { body, mesh, prevPos, currPos, prevRot, currRot }
    this.surfaces = new Map(); // handle de collider → type de sol (clé de SURFACES)
  }

  setTimestep(dt) {
    this.world.timestep = dt;
  }

  // half = demi-dimensions { x, y, z } en mètres. rotation : quaternion { x, y, z, w } optionnel.
  // surface : type de sol (voir physics/surfaces.js), optionnel.
  addFixedBox(half, position, friction = 0.8, rotation = null, surface = null) {
    const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(position.x, position.y, position.z);
    if (rotation) desc.setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w });
    const body = this.world.createRigidBody(desc);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setFriction(friction), body
    );
    if (surface) this.surfaces.set(collider.handle, surface);
    return body;
  }

  // Type de sol d'un collider (ou null si inconnu / pas de collider).
  surfaceOf(collider) {
    return collider ? this.surfaces.get(collider.handle) ?? null : null;
  }

  // rotation : quaternion { x, y, z, w } (un THREE.Quaternion convient).
  addDynamicBox(mesh, half, { position, rotation, mass, friction = 0.7 }) {
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z);
    if (rotation) desc.setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w });
    const body = this.world.createRigidBody(desc);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setMass(mass).setFriction(friction), body
    );
    this.link(body, mesh);
    return body;
  }

  // Un pas de simulation (durée = world.timestep). Mémorise l'état précédent pour interpoler.
  step() {
    for (const l of this.links) {
      l.prevPos.copy(l.currPos);
      l.prevRot.copy(l.currRot);
    }
    this.world.step();
    for (const l of this.links) {
      const t = l.body.translation();
      const r = l.body.rotation();
      l.currPos.set(t.x, t.y, t.z);
      l.currRot.set(r.x, r.y, r.z, r.w);
    }
  }

  // alpha ∈ [0,1[ : position entre l'avant-dernier et le dernier pas physique.
  syncMeshes(alpha) {
    for (const l of this.links) {
      l.mesh.position.lerpVectors(l.prevPos, l.currPos, alpha);
      l.mesh.quaternion.slerpQuaternions(l.prevRot, l.currRot, alpha);
    }
  }

  get bodyCount() {
    return this.world.bodies.len();
  }

  // Associe un corps (créé ailleurs, ex. véhicule) à un mesh affiché et interpolé.
  link(body, mesh) {
    const t = body.translation();
    const r = body.rotation();
    const link = {
      body, mesh,
      prevPos: new THREE.Vector3(t.x, t.y, t.z),
      currPos: new THREE.Vector3(t.x, t.y, t.z),
      prevRot: new THREE.Quaternion(r.x, r.y, r.z, r.w),
      currRot: new THREE.Quaternion(r.x, r.y, r.z, r.w),
    };
    mesh.position.copy(link.currPos);
    mesh.quaternion.copy(link.currRot);
    this.links.push(link);
  }
}
