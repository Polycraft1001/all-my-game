// Classe Game : renderer, scène, physique, boucle. Contient la piste de test (remplacée en phase 2).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { FixedStepLoop } from './loop.js';
import { DebugPanel } from './debug.js';
import { Input } from './input.js';
import { CameraRig } from './camera-rig.js';
import { PhysicsWorld } from '../physics/world.js';
import { Vehicle } from '../physics/vehicle.js';
import { SURFACES } from '../physics/surfaces.js';
import { TWINGO } from '../vehicles/twingo.js';
import { EngineSound } from '../audio/engine-sound.js';
import { Hud } from '../ui/hud.js';

const SUN_OFFSET = new THREE.Vector3(30, 40, 20);

export class Game {
  static async create(container) {
    const physics = await PhysicsWorld.create(CONFIG.physics.gravity);
    return new Game(container, physics);
  }

  constructor(container, physics) {
    this.physics = physics;
    this.physics.setTimestep(CONFIG.physics.fixedDt);
    this.crateCount = 0;

    this.#createRenderer(container);
    this.#createScene();
    this.#createTestTrack();

    this.car = new Vehicle(physics, TWINGO, CONFIG.vehicleSpawn);
    this.scene.add(this.car.mesh);
    this.input = new Input();
    this.cameraRig = new CameraRig(this.camera);
    this.sound = new EngineSound();
    this.hud = new Hud();

    this.debug = new DebugPanel(CONFIG.debug);
    this.loop = new FixedStepLoop({
      fixedDt: CONFIG.physics.fixedDt,
      maxSubSteps: CONFIG.physics.maxSubSteps,
      update: (dt) => this.#fixedUpdate(dt),
      render: (frameDt, alpha) => this.#render(frameDt, alpha),
    });

    window.addEventListener('resize', () => this.#onResize());
  }

  start() {
    this.loop.start(this.renderer);
  }

  // --- Initialisation -------------------------------------------------------

  #createRenderer(container) {
    const r = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.maxPixelRatio));
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(r.domElement);
    this.renderer = r;
  }

  #createScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xa8c8e8);
    scene.fog = new THREE.Fog(0xa8c8e8, 50, 300);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

    // Lumière : ciel + soleil de fin d'après-midi. Le soleil suit la voiture (ombres toujours nettes).
    scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b5a3a, 0.8));
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.0);
    sun.position.copy(SUN_OFFSET);
    sun.castShadow = true;
    sun.shadow.mapSize.set(CONFIG.render.shadowMapSize, CONFIG.render.shadowMapSize);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
    scene.add(sun, sun.target);
    this.sun = sun;

    this.scene = scene;
  }

  // Piste de test : herbe partout, dalle d'asphalte (départ + modules), zone de terre, zone de boue,
  // tremplins, dos-d'âne, dévers, mur de caisses.
  #createTestTrack() {
    const size = CONFIG.test.groundSize;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: SURFACES.grass.color, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.physics.addFixedBox({ x: size / 2, y: 0.5, z: size / 2 }, { x: 0, y: -0.5, z: 0 }, 0.8, null, 'grass');

    // Zones de sol (x0, x1, z0, z1). Le départ (0, 0) est sur l'asphalte.
    this.#addSurfaceZone('asphalt', -20, 35, -125, 15);
    this.#addSurfaceZone('dirt', -70, -25, -125, 15);
    this.#addSurfaceZone('mud', 40, 80, -90, -20);

    const concrete = new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.9 });
    // Tremplins (montent vers -Z, donc tout droit depuis le départ)
    this.#addStaticBox({ x: 2.5, y: 0.1, z: 6 }, { x: 0, y: 0, z: -40 }, new THREE.Euler(0.18, 0, 0), concrete);
    this.#addStaticBox({ x: 2.5, y: 0.1, z: 5 }, { x: 12, y: 0, z: -75 }, new THREE.Euler(0.28, 0, 0), concrete);
    // Dos-d'âne (8 bosses de 16 cm)
    for (let i = 0; i < 8; i++) {
      this.#addStaticBox({ x: 3, y: 0.08, z: 0.3 }, { x: -12, y: 0, z: -15 - i * 6 }, null, concrete);
    }
    // Dévers (pente latérale)
    this.#addStaticBox({ x: 4, y: 0.1, z: 10 }, { x: 25, y: 0, z: -20 }, new THREE.Euler(0, 0, 0.15), concrete);

    // Mur de caisses à défoncer
    this.crateMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.9 });
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        this.#addCrate(0.9, { x: -2.5 + col * 0.95, y: 0.45 + row * 0.92, z: -110 }, null);
      }
    }
  }

  // Dalle de 2 cm posée sur le sol, avec son type de surface (x0 < x1, z0 < z1).
  #addSurfaceZone(surface, x0, x1, z0, z1) {
    const half = { x: (x1 - x0) / 2, y: 0.01, z: (z1 - z0) / 2 };
    const pos = { x: (x0 + x1) / 2, y: 0.01, z: (z0 + z1) / 2 };
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2),
      new THREE.MeshStandardMaterial({ color: SURFACES[surface].color, roughness: 0.95 })
    );
    mesh.position.set(pos.x, pos.y, pos.z);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.physics.addFixedBox(half, pos, 0.8, null, surface);
  }

  #addStaticBox(half, position, euler, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2), material);
    mesh.position.set(position.x, position.y, position.z);
    if (euler) mesh.quaternion.setFromEuler(euler);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.physics.addFixedBox(half, position, 0.8, euler ? mesh.quaternion : null);
  }

  // Caisse cubique d'arête s (m).
  #addCrate(s, position, rotation) {
    if (this.crateCount >= CONFIG.test.maxCrates) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), this.crateMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.physics.addDynamicBox(mesh, { x: s / 2, y: s / 2, z: s / 2 }, {
      mass: s ** 3 * CONFIG.test.crateDensity, position, rotation,
    });
    this.crateCount++;
  }

  #spawnCrateAboveCar() {
    const p = this.car.mesh.position;
    const rot = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3)
    );
    const pos = { x: p.x + (Math.random() - 0.5) * 3, y: p.y + 8, z: p.z + (Math.random() - 0.5) * 3 };
    this.#addCrate(0.5 + Math.random() * 0.7, pos, rot);
  }

  // --- Boucle ----------------------------------------------------------------

  // Ordre : entrées → actions → véhicule → physique.
  #fixedUpdate(dt) {
    const input = this.input.update();
    const k = CONFIG.keys;
    const gb = this.car.gearbox;
    if (this.input.consume(k.reset)) this.car.reset();
    if (this.input.consume(k.spawnCrate)) this.#spawnCrateAboveCar();
    // Palettes : passer un rapport bascule la boîte en manuel (séquentielle).
    if (this.input.consume(k.shiftUp)) { gb.auto = false; gb.shiftUp(); }
    if (this.input.consume(k.shiftDown)) { gb.auto = false; gb.shiftDown(); }
    if (this.input.consume(k.gearboxMode)) gb.auto = !gb.auto;
    if (this.input.consume(k.prep)) this.car.cyclePrep();
    if (this.input.consume(k.sound)) this.sound.toggle();
    this.car.update(dt, input);
    this.physics.step();
  }

  #render(frameDt, alpha) {
    this.physics.syncMeshes(alpha);
    this.car.updateVisuals(frameDt);

    if (this.input.consume(CONFIG.keys.camera)) this.cameraRig.toggle();
    const speed = this.car.forwardSpeed();
    this.cameraRig.update(frameDt, this.car.mesh, speed);

    const p = this.car.mesh.position;
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).add(SUN_OFFSET);

    const gb = this.car.gearbox;
    const surface = [...new Set(this.car.surfaces)].map((key) => SURFACES[key].label).join(' / ');
    this.sound.update({ rpm: gb.rpm, load: gb.load, limiter: gb.limiter });
    this.hud.update({
      gear: gb.label, speedKmh: speed * 3.6, rpm: gb.rpm, shiftRpm: gb.engine.shiftRpm,
      limiter: gb.engine.limiter, auto: gb.auto, prep: this.car.prep.name, surface, sound: this.sound.enabled,
    });

    this.debug.update(frameDt, {
      'Pas physiques/frame': this.loop.stepsLastFrame,
      'Corps physiques': this.physics.bodyCount,
      'Vitesse (km/h)': (speed * 3.6).toFixed(1),
      'Rapport / régime': `${gb.label} / ${gb.rpm.toFixed(0)} tr/min${gb.limiter ? ' (rupteur)' : ''}`,
      'Couple moteur (N·m)': gb.torque.toFixed(0),
      'Force moteur (N)': this.car.engineForce.toFixed(0),
      'Sol': surface,
      'Braquage (°)': THREE.MathUtils.radToDeg(this.car.steer).toFixed(1),
      'Roues au sol': this.car.wheelsInContact(),
      'Manette': this.input.state.gamepad ? 'oui' : 'non',
      'Position (m)': `${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}`,
      'Appels de dessin': this.renderer.info.render.calls,
    });

    this.renderer.render(this.scene, this.camera);
  }

  #onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
