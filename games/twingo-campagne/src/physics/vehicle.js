// Véhicule générique : châssis Rapier + DynamicRayCastVehicleController (chaque roue = un rayon).
// Repère châssis : avant = -Z, droite = +X, haut = +Y. Les réglages viennent de src/vehicles/*.js.
// Ordre des roues : 0 avant gauche, 1 avant droite, 2 arrière gauche, 3 arrière droite.
// Visuel : `visual = { buildBody(spec) → { group, setBrake? }, buildWheel(spec) → Object3D }` (optionnel,
// sinon boîtes provisoires). Les modèles sont dans src/vehicles/*-model.js.
//
// Rappels sur le contrôleur Rapier (hérité de Bullet) :
// - raideur et amortissement de suspension sont « par kg » (multipliés par la masse du châssis) ;
// - setWheelBrake = impulsion max par pas (N·s), ignorée sur une roue qui reçoit une force moteur ;
// - avant de la roue = normale du sol × essieu → essieu +X donne un avant -Z.
import * as THREE from 'three';
import { Gearbox } from './gearbox.js';
import { SURFACES, DEFAULT_SURFACE } from './surfaces.js';

const UP = new THREE.Vector3(0, 1, 0);
const AIR_DENSITY = 1.225; // kg/m³ (niveau de la mer, 15 °C)
const G = 9.81;
const _fwd = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();

const TYRE_MAT = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.95 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 0.4, metalness: 0.8 });

export class Vehicle {
  constructor(physics, spec, { position, yaw = 0 }, visual = {}) {
    this.physics = physics;
    this.spec = spec;
    this.visual = visual;
    this.steer = 0;       // angle des roues avant (rad), + = vers la gauche
    this.engineForce = 0; // N, total aux roues motrices (affiché en debug)
    this.wheelSpin = 0;   // rad, rotation visuelle des roues
    this.braking = false; // pédale de frein enfoncée (feux stop)
    this.prepIndex = 0;   // préparation moteur active (spec.preps)
    this.gearbox = new Gearbox(spec.preps[0]);

    this.body = this.#createBody(position, yaw);
    this.mesh = this.#createMesh();
    physics.link(this.body, this.mesh);
    this.controller = physics.world.createVehicleController(this.body);
    this.wheels = this.#createWheels();
    this.surfaces = this.wheels.map(() => DEFAULT_SURFACE); // type de sol sous chaque roue
  }

  get prep() {
    return this.spec.preps[this.prepIndex];
  }

  // Préparation suivante (origine → 16V → prépa → origine…). Garde le mode de boîte.
  cyclePrep() {
    this.prepIndex = (this.prepIndex + 1) % this.spec.preps.length;
    this.gearbox.setPrep(this.prep);
    return this.prep;
  }

  // Vitesse le long de l'avant du véhicule (m/s), négative en marche arrière.
  forwardSpeed() {
    const r = this.body.rotation();
    const v = this.body.linvel();
    _fwd.set(0, 0, -1).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    return v.x * _fwd.x + v.y * _fwd.y + v.z * _fwd.z;
  }

  wheelsInContact() {
    return this.wheels.filter((_, i) => this.controller.wheelIsInContact(i)).length;
  }

  // Un pas physique. input = { throttle 0..1, brake 0..1, steer -1..1 (+ = droite), handbrake }.
  // À appeler AVANT physics.step().
  update(dt, input) {
    const s = this.spec;
    const c = this.controller;
    const gb = this.gearbox;
    const v = this.forwardSpeed();

    // Direction : angle max réduit avec la vitesse, braquage progressif (pas de coup de volant instantané).
    const maxSteer = s.steering.maxAngle / (1 + Math.abs(v) / s.steering.fadeSpeed);
    const target = -input.steer * maxSteer;
    const step = s.steering.rate * dt;
    this.steer += THREE.MathUtils.clamp(target - this.steer, -step, step);

    // Pédales → avancer, reculer ou freiner. 1re et marche arrière s'engagent seules à l'arrêt.
    let pedal = 0;
    let brake = 0;
    if (input.throttle > 0 && v > -1) {
      if (gb.gear <= 0) gb.engage(1);
      pedal = input.throttle;
    } else if (input.throttle > 0) {
      brake = input.throttle; // on recule encore : accélérer = d'abord freiner
    } else if (input.brake > 0 && v > 1) {
      brake = input.brake;
    } else if (input.brake > 0) {
      gb.engage(-1);
      if (v > -s.reverseMaxSpeed) pedal = input.brake;
    }
    this.braking = brake > 0.05;
    const out = gb.update(dt, pedal, v, s.wheelRadius);
    this.engineForce = out.force;
    this.#updateSurfaces();

    const drivenCount = this.wheels.filter((w) => w.driven).length;
    const engineBrake = (out.drag * dt) / drivenCount; // frein moteur → impulsion par roue motrice
    const prepGrip = this.prep.grip ?? 1;
    this.wheels.forEach((w, i) => {
      const surf = SURFACES[this.surfaces[i]];
      const handbrake = input.handbrake && !w.front;
      let b = brake * s.brakes.perWheel;
      if (w.driven && out.force === 0) b = Math.max(b, s.brakes.engineBrake, engineBrake);
      if (handbrake) b = Math.max(b, s.brakes.handbrake);
      const side = handbrake ? s.tyres.handbrakeSideStiffness : s.tyres.sideStiffness;
      c.setWheelSteering(i, w.front ? this.steer : 0);
      c.setWheelEngineForce(i, w.driven ? out.force / drivenCount : 0);
      c.setWheelBrake(i, b);
      c.setWheelFrictionSlip(i, s.tyres.frictionSlip * surf.grip * prepGrip);
      c.setWheelSideFrictionStiffness(i, side * surf.sideGrip);
    });

    this.#applyResistances(dt);
    c.updateVehicle(dt);
  }

  // À chaque frame (après physics.syncMeshes) : position, braquage et rotation des roues, feux stop.
  updateVisuals(frameDt) {
    this.wheelSpin += (this.forwardSpeed() * frameDt) / this.spec.wheelRadius;
    this.wheels.forEach((w, i) => {
      const len = this.controller.wheelSuspensionLength(i) ?? this.spec.suspension.restLength;
      w.pivot.position.set(w.conn.x, w.conn.y - len, w.conn.z);
      w.pivot.rotation.y = w.front ? this.steer : 0;
      w.spin.rotation.x = -this.wheelSpin;
    });
    this.setBrakeLights?.(this.braking);
  }

  // Remet la voiture sur ses roues, au même endroit, même cap.
  reset() {
    const t = this.body.translation();
    const r = this.body.rotation();
    _fwd.set(0, 0, -1).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    _q.setFromAxisAngle(UP, Math.atan2(-_fwd.x, -_fwd.z));
    this.body.setTranslation({ x: t.x, y: t.y + 1.5, z: t.z }, true);
    this.body.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0;
  }

  // Sol sous chaque roue (contact du pas précédent). Collider typé → son sol ; terrain → carte des sols
  // au point de la roue. Si Rapier ne donne pas le collider touché (wheelGroundObject absent ou null),
  // on lit directement la carte du terrain. Roue en l'air : on garde le dernier sol.
  #updateSurfaces() {
    const c = this.controller;
    const canRead = typeof c.wheelGroundObject === 'function';
    const t = this.body.translation();
    const r = this.body.rotation();
    _q.set(r.x, r.y, r.z, r.w);
    this.wheels.forEach((w, i) => {
      if (!c.wheelIsInContact(i)) return;
      _p.set(w.conn.x, w.conn.y, w.conn.z).applyQuaternion(_q);
      const x = t.x + _p.x;
      const z = t.z + _p.z;
      const collider = canRead ? c.wheelGroundObject(i) : null;
      let surface = this.physics.surfaceOf(collider, x, z);
      if (surface === null && !collider) surface = this.physics.groundSurfaceAt?.(x, z) ?? null;
      this.surfaces[i] = surface ?? DEFAULT_SURFACE;
    });
  }

  // Traînée aérodynamique (½ ρ Cx S v²) + résistance au roulement (Crr m g, selon le sol), opposées à la vitesse.
  #applyResistances(dt) {
    const a = this.spec.aero;
    const vel = this.body.linvel();
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    if (speed < 0.1) return;
    let k = 0.5 * AIR_DENSITY * a.cd * a.area * speed * dt;
    let sum = 0;
    let n = 0;
    this.wheels.forEach((_, i) => {
      if (!this.controller.wheelIsInContact(i)) return;
      sum += SURFACES[this.surfaces[i]].rolling;
      n++;
    });
    if (n > 0) k += (a.rollingResistance * (sum / n) * this.spec.mass * G * dt) / speed;
    this.body.applyImpulse({ x: -vel.x * k, y: -vel.y * k, z: -vel.z * k }, true);
  }

  #createBody(position, yaw) {
    const R = this.physics.RAPIER;
    const w = this.physics.world;
    const s = this.spec;
    _q.setFromAxisAngle(UP, yaw);
    const body = w.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z)
        .setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w })
        .setCanSleep(false)
    );
    // Bas de caisse lourd + habitacle léger → centre de gravité bas.
    const bh = s.body.half;
    const { half: ch, offset: co } = s.cabin;
    w.createCollider(
      R.ColliderDesc.cuboid(bh.x, bh.y, bh.z).setMass(s.mass * s.body.massRatio).setFriction(0.5), body
    );
    w.createCollider(
      R.ColliderDesc.cuboid(ch.x, ch.y, ch.z).setTranslation(co.x, co.y, co.z)
        .setMass(s.mass * (1 - s.body.massRatio)).setFriction(0.5), body
    );
    return body;
  }

  #createWheels() {
    const s = this.spec;
    const c = this.controller;
    const susp = s.suspension;
    const hx = s.track / 2;
    const hz = s.wheelbase / 2;
    const layout = [
      { x: -hx, z: -hz, front: true }, { x: hx, z: -hz, front: true },
      { x: -hx, z: hz, front: false }, { x: hx, z: hz, front: false },
    ];
    return layout.map((l, i) => {
      const conn = { x: l.x, y: s.wheelY, z: l.z + s.wheelOffsetZ };
      c.addWheel(conn, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }, susp.restLength, s.wheelRadius);
      c.setWheelSuspensionStiffness(i, susp.stiffness);
      c.setWheelSuspensionCompression(i, susp.compression);
      c.setWheelSuspensionRelaxation(i, susp.relaxation);
      c.setWheelMaxSuspensionTravel(i, susp.maxTravel);
      c.setWheelMaxSuspensionForce(i, susp.maxForce);
      c.setWheelFrictionSlip(i, s.tyres.frictionSlip);
      c.setWheelSideFrictionStiffness(i, s.tyres.sideStiffness);

      const { pivot, spin } = this.#createWheelMesh();
      this.mesh.add(pivot);
      const driven = s.drive === 'front' ? l.front : !l.front;
      return { front: l.front, driven, conn, pivot, spin };
    });
  }

  // Carrosserie : modèle fourni (visual.buildBody) ou boîtes provisoires.
  #createMesh() {
    if (this.visual.buildBody) {
      const model = this.visual.buildBody(this.spec);
      this.setBrakeLights = model.setBrake;
      return model.group;
    }
    const s = this.spec;
    const group = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.35, metalness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1e2a36, roughness: 0.1, metalness: 0.6 });
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      group.add(m);
    };
    const bh = s.body.half;
    const { half: ch, offset: co } = s.cabin;
    add(new THREE.BoxGeometry(bh.x * 2, bh.y * 2, bh.z * 2), paint, 0, 0, 0);
    add(new THREE.BoxGeometry(ch.x * 2, ch.y * 2, ch.z * 2), glass, co.x, co.y, co.z);
    return group;
  }

  // pivot (braquage, axe Y) → spin (rotation de la roue, axe X) → modèle de roue.
  #createWheelMesh() {
    const pivot = new THREE.Group();
    const spin = new THREE.Group();
    if (this.visual.buildWheel) {
      spin.add(this.visual.buildWheel(this.spec));
    } else {
      const r = this.spec.wheelRadius;
      const w = this.spec.wheelWidth;
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2), TYRE_MAT);
      tyre.castShadow = true;
      spin.add(tyre, new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, r * 1.1, 0.07), RIM_MAT));
    }
    pivot.add(spin);
    return { pivot, spin };
  }
}
