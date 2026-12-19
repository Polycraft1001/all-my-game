// Point d'entrée — scène de test de la phase 0.
// Sera remplacé par la classe Game (src/core/game.js) à l'étape 0.4.
import * as THREE from 'three';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa8c8e8);
scene.fog = new THREE.Fog(0xa8c8e8, 50, 300);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(6, 4, 8);
camera.lookAt(0, 0.5, 0);

// Lumière : ciel + soleil de fin d'après-midi
scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b5a3a, 0.8));
const sun = new THREE.DirectionalLight(0xffe2b0, 2.0);
sun.position.set(30, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);

// Sol (champ)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ color: 0x6f8f3a, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Voiture provisoire (dimensions approximatives d'une Twingo 1 : 3,43 x 1,63 x 1,42 m)
const car = new THREE.Mesh(
  new THREE.BoxGeometry(1.63, 1.42, 3.43),
  new THREE.MeshStandardMaterial({ color: 0xd8c63a, roughness: 0.4, metalness: 0.2 })
);
car.position.y = 0.71;
car.castShadow = true;
scene.add(car);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  car.rotation.y += clock.getDelta() * 0.5;
  renderer.render(scene, camera);
});
