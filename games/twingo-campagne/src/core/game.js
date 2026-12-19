// Classe Game : renderer, scène, physique, boucle. Contenu actuel = scène de test phase 0.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { FixedStepLoop } from './loop.js';
import { DebugPanel } from './debug.js';
import { PhysicsWorld } from '../physics/world.js';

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
    this.#createTestContent();

    this.debug = new DebugPanel(CONFIG.debug);
    this.loop = new FixedStepLoop({
      fixedDt: CONFIG.physics.fixedDt,
      maxSubSteps: CONFIG.physics.maxSubSteps,
      update: (dt) => this.#fixedUpdate(dt),
      render: (frameDt, alpha) => this.#render(frameDt, alpha),
    });

    window.addEventListener('resize', () => this.#onResize());
    window.addEventListener('keydown', (e) => {
      if (e.code === CONFIG.test.spawnKey && !e.repeat) this.#spawnCrate();
    });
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
    this.camera.position.set(8, 5, 10);

    // Lumière : ciel + soleil de fin d'après-midi
    scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b5a3a, 0.8));
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.0);
    sun.position.set(30, 40, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(CONFIG.render.shadowMapSize, CONFIG.render.shadowMapSize);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
    scene.add(sun);

    this.scene = scene;
  }

  #createTestContent() {
    const size = CONFIG.test.groundSize;

    // Sol : plan visuel + boîte physique fixe dont le dessus est à y = 0
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x6f8f3a, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.physics.addFixedBox({ x: size / 2, y: 0.5, z: size / 2 }, { x: 0, y: -0.5, z: 0 });

    // « Voiture » provisoire : boîte aux dimensions d'une Twingo 1 (3,43 × 1,63 × 1,42 m),
    // 800 kg (estimation). Lâchée de 4 m, inclinée, pour vérifier chute + rebond.
    const dims = { x: 1.63, y: 1.42, z: 3.43 };
    const carMesh = new THREE.Mesh(
      new THREE.BoxGeometry(dims.x, dims.y, dims.z),
      new THREE.MeshStandardMaterial({ color: 0xd8c63a, roughness: 0.4, metalness: 0.2 })
    );
    carMesh.castShadow = true;
    carMesh.receiveShadow = true;
    this.scene.add(carMesh);
    this.carBody = this.physics.addDynamicBox(
      carMesh,
      { x: dims.x / 2, y: dims.y / 2, z: dims.z / 2 },
      {
        mass: 800,
        position: { x: 0, y: 4, z: 0 },
        rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.5, 0.2)),
      }
    );
    this.carMesh = carMesh;

    this.crateMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6b3c, roughness: 0.9 });
  }

  // --- Contenu de test --------------------------------------------------------

  #spawnCrate() {
    if (this.crateCount >= CONFIG.test.maxCrates) return;
    const s = 0.5 + Math.random() * 0.7; // arête en m
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), this.crateMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const p = this.carMesh.position;
    this.physics.addDynamicBox(mesh, { x: s / 2, y: s / 2, z: s / 2 }, {
      mass: s ** 3 * CONFIG.test.crateDensity,
      position: { x: p.x + (Math.random() - 0.5) * 3, y: 8, z: p.z + (Math.random() - 0.5) * 3 },
      rotation: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3)
      ),
    });
    this.crateCount++;
  }

  // --- Boucle ----------------------------------------------------------------

  #fixedUpdate(_dt) {
    // Plus tard : input → véhicule → physique → gameplay
    this.physics.step();
  }

  #render(frameDt, alpha) {
    this.physics.syncMeshes(alpha);
    this.camera.lookAt(this.carMesh.position);

    const v = this.carBody.linvel();
    const p = this.carMesh.position;
    this.debug.update(frameDt, {
      'Pas physiques/frame': this.loop.stepsLastFrame,
      'Corps physiques': this.physics.bodyCount,
      'Vitesse (km/h)': (Math.hypot(v.x, v.y, v.z) * 3.6).toFixed(1),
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
