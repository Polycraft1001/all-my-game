# ARCHITECTURE

## Principe

Site statique sans build. `index.html` déclare un `importmap`, puis charge `src/main.js` en module ES.

## Dépendances (versions figées)

| Lib | Version | Import |
|---|---|---|
| three | 0.160.0 | `three` → `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js` |
| three addons | 0.160.0 | `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/` |
| Rapier | 0.19.3 | `@dimforge/rapier3d-compat` → `https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.19.3/+esm` (WASM intégré). Import : `import * as RAPIER` puis `await RAPIER.init()` |

Changer une version = nouvelle entrée dans DECISIONS.md.

## Flux d'exécution

```
main.js → await Game.create() (init Rapier WASM) → game.start()
FixedStepLoop (renderer.setAnimationLoop), chaque frame :
  1. accumulateur += dt (plafonné à 5 pas)
  2. tant que accumulateur ≥ 1/60 : Game.#fixedUpdate
       input.update() → touches d'action (T, R, E/A, B, P, N) → car.update(dt, input)
         (direction → pédales → gearbox.update (régime, couple, rapport) → sol sous chaque roue
          → force/freins/adhérence par roue → traînée → controller.updateVehicle) → physics.step()
  3. Game.#render(frameDt, alpha) :
       physics.syncMeshes(alpha) → car.updateVisuals (roues) → cameraRig.update
       → soleil suit la voiture → sound.update → hud.update → debug.update → renderer.render
     (plus tard : fx.update)
```

Lien physique ↔ rendu : `PhysicsWorld.link(body, mesh)` (ou `addDynamicBox`) enregistre le couple corps/mesh ; la position affichée est interpolée entre les deux derniers pas. Les roues sont des enfants du mesh du châssis, placées à chaque frame d'après la suspension.

Sols : `addFixedBox(..., surface)` associe le handle du collider à un type de `SURFACES`. Le véhicule lit le collider sous chaque roue (`controller.wheelGroundObject(i)`) → `physics.surfaceOf(collider)`. Collider sans type = asphalte.

Moteur : `Vehicle` traduit les pédales en intention (avancer / freiner / reculer) ; `Gearbox` calcule régime, couple et force aux roues, et un frein moteur appliqué comme freinage des roues motrices (une roue qui reçoit une force moteur ignore le frein).

## Carte des fichiers

> Mettre à jour à chaque création/déplacement de fichier. Statut : ✅ existe · 📝 prévu

| Fichier | Rôle | Statut |
|---|---|---|
| `index.html` | importmap, canvas, overlay | ✅ |
| `src/main.js` | point d'entrée : crée Game, affiche les commandes ou l'erreur de démarrage | ✅ |
| `src/core/game.js` | classe Game : renderer, scène, lumières, boucle, touches d'action, piste de test (phase 1) | ✅ |
| `src/core/loop.js` | `FixedStepLoop` : pas fixe, accumulateur, alpha d'interpolation | ✅ |
| `src/core/config.js` | `CONFIG` : physique, rendu, touches d'action, apparition du véhicule, piste de test | ✅ |
| `src/core/debug.js` | `DebugPanel` (touche I), `window.__debug` | ✅ |
| `src/core/input.js` | `Input` : clavier (`KeyboardEvent.code`) + manette → `{ throttle, brake, steer, handbrake }`, `consume(code ou [codes])`, boutons LB/RB → `Pad4`/`Pad5` | ✅ |
| `src/core/camera-rig.js` | `CameraRig` : poursuite (lissée, suit le cap, FOV dynamique) + capot | ✅ |
| `src/physics/world.js` | `PhysicsWorld` : init Rapier, boîtes fixes (avec type de sol)/dynamiques, `surfaceOf`, `link`, step, sync | ✅ |
| `src/physics/vehicle.js` | `Vehicle` : châssis + contrôleur raycast, pédales, sols par roue, préparations (`cyclePrep`) | ✅ |
| `src/physics/gearbox.js` | `Gearbox` : courbe de couple, rapports, embrayage, rupteur, frein moteur, boîte auto/manuelle | ✅ |
| `src/physics/surfaces.js` | `SURFACES` : adhérence et résistance au roulement par type de sol | ✅ |
| `src/vehicles/twingo.js` | `TWINGO` : données, réglages, préparations (moteurs + boîtes) | ✅ |
| `src/audio/engine-sound.js` | `EngineSound` : son moteur synthétisé (Web Audio) selon régime/charge/rupteur | ✅ |
| `src/ui/hud.js` | `Hud` minimal : rapport, km/h, compte-tours, prépa, mode boîte, sol | ✅ |
| `src/vehicles/c15.js` | données + réglages C15 | 📝 3.2 |
| `src/world/terrain.js` | heightmap + collider | 📝 2.1 |
| `src/world/vineyard.js` | rangs de vignes (instancing) | 📝 2.4 |
| `src/fx/explosion.js` | explosions, onde de choc | 📝 4.2 |
| `src/fx/particles.js` | système de particules | 📝 4.3 |

## Conventions

- Modules ES, `export` nommés, un module = une responsabilité.
- Noms de fichiers en `kebab-case.js`, classes en `PascalCase`.
- Unités SI, axe Y vers le haut, avant du véhicule = -Z, droite = +X. Régime moteur en tr/min.
- Les réglages de véhicule sont des objets de données (pas de logique) dans `src/vehicles/`.
- Roues : 0 avant gauche, 1 avant droite, 2 arrière gauche, 3 arrière droite.
- Pas de variables globales sauf `window.__debug` (debug uniquement).
- Commentaires et docs en français.
