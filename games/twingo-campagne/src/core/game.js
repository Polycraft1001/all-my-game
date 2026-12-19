// Classe Game : renderer, scène, physique, boucle. Le monde (carte de campagne) est dans src/world/.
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
import { buildTwingoBody } from '../vehicles/twingo-model.js';
import { buildWheel } from '../vehicles/wheel-model.js';
import { EngineSound } from '../audio/engine-sound.js';
import { Hud } from '../ui/hud.js';
import { Countryside } from '../world/countryside.js';
import { SkyDome } from '../world/sky.js';
import { MAP } from '../world/layout.js';

const SUN_DISTANCE = 80; // m, position de la lumière directionnelle par rapport à la voiture

export class Game {
  static async create(container) {
    const physics = await PhysicsWorld.create(CONFIG.physics.gravity);
    return new Game(container, physics);
  }

  constructor(container, physics) {
    this.physics = physics;
    this.physics.setTimestep(CONFIG.physics.fixedDt);
    this.crateCount = 0;
    this.time = 0; // s depuis le démarrage (vent dans les cultures, nuages)

    this.#createRenderer(container);
    this.#createScene();
    // Le monde d'abord : le terrain vérifie son collider avant l'arrivée des corps dynamiques.
    this.world = new Countryside(this.scene, physics);
    this.#createPlayground();

    // Modèle visuel procédural (carrosserie + roues), avec les reflets du ciel.
    const envMap = this.sky.envMap;
    this.car = new Vehicle(physics, TWINGO, this.world.spawn, {
      buildBody: (spec) => buildTwingoBody(spec, { envMap }),
      buildWheel: (spec) => buildWheel(spec, { envMap }),
    });
    this.scene.add(this.car.mesh);
    this.input = new Input();
    // La caméra de poursuite reste au-dessus du relief (et pas au-dessus de y = 0).
    const terrain = this.world.terrain;
    this.cameraRig = new CameraRig(this.camera, { groundAt: (x, z) => terrain.heightAt(x, z) });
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
    const R = CONFIG.render;
    const S = CONFIG.sky;
    const scene = new THREE.Scene();
    // Brouillard = couleur de l'horizon du ciel : le lointain se fond dans le ciel.
    scene.background = new THREE.Color(S.horizon);
    scene.fog = new THREE.Fog(S.horizon, R.fogNear, R.fogFar);
    this.sky = new SkyDome(this.renderer, S);
    scene.add(this.sky.mesh);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, R.viewDistance);

    // Lumière : ciel + soleil bas de fin d'après-midi (même direction que le soleil du ciel).
    // Le soleil suit la voiture (ombres toujours nettes autour d'elle).
    scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x6b5a3a, 0.75));
    const sun = new THREE.DirectionalLight(S.sun, 2.2);
    this.sunOffset = this.sky.sunDirection.clone().multiplyScalar(SUN_DISTANCE);
    sun.position.copy(this.sunOffset);
    sun.castShadow = true;
    sun.shadow.mapSize.set(R.shadowMapSize, R.shadowMapSize);
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 200 });
    scene.add(sun, sun.target);
    this.sun = sun;

    this.scene = scene;
  }

  // Aire de jeu dans la cour de départ : tremplin + mur de caisses (repris de l'ancienne piste de test).
  #createPlayground() {
    const pg = MAP.playground;
    const T = this.world.terrain;
    const concrete = new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.9 });
    // Tremplin qui monte vers -Z (tout droit depuis le départ)
    const ramp = { x: pg.ramp.x, y: T.heightAt(pg.ramp.x, pg.ramp.z), z: pg.ramp.z };
    this.#addStaticBox({ x: 2.5, y: 0.1, z: 6 }, ramp, new THREE.Euler(0.18, 0, 0), concrete);

    this.crateMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.9 });
    const y0 = T.heightAt(pg.crates.x, pg.crates.z);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        this.#addCrate(0.9, { x: pg.crates.x - 1.9 + col * 0.95, y: y0 + 0.45 + row * 0.92, z: pg.crates.z }, null);
      }
    }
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
    this.time += frameDt;
    this.physics.syncMeshes(alpha);
    this.car.updateVisuals(frameDt);
    this.world.update(this.time);

    if (this.input.consume(CONFIG.keys.camera)) this.cameraRig.toggle();
    const speed = this.car.forwardSpeed();
    this.cameraRig.update(frameDt, this.car.mesh, speed);
    this.sky.update(this.camera.position, this.time);

    const p = this.car.mesh.position;
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).add(this.sunOffset);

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
      'Terrain (collider)': this.world.terrain.colliderStatus,
      'Monde': `${this.world.buildMs.toFixed(0)} ms · ${this.world.instanceCount} instances`,
      'Appels de dessin': this.renderer.info.render.calls,
      'Triangles': this.renderer.info.render.triangles,
    });

    this.renderer.render(this.scene, this.camera);
  }

  #onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
