# ARCHITECTURE

## Principe

Site statique sans build. `index.html` déclare un `importmap`, puis charge `src/main.js` en module ES.

## Dépendances (versions figées)

| Lib | Version | Import |
|---|---|---|
| three | 0.160.0 | `three` → `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js` |
| three addons | 0.160.0 | `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/` (utilisés : `utils/BufferGeometryUtils.js`, `geometries/RoundedBoxGeometry.js`) |
| Rapier | 0.19.3 | `@dimforge/rapier3d-compat` → `https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.19.3/+esm` (WASM intégré). Import : `import * as RAPIER` puis `await RAPIER.init()` |

Changer une version = nouvelle entrée dans DECISIONS.md.

## Flux d'exécution

```
main.js → await Game.create() (init Rapier WASM) → game.start()
Game : renderer → scène (SkyDome + envMap, brouillard = horizon, soleil dans la direction du ciel)
       → Countryside (terrain + vérif collider, voies, champs, vignes, murs)
       → aire de jeu (tremplin, caisses) → Vehicle (modèle Twingo procédural) au point de départ
FixedStepLoop (renderer.setAnimationLoop), chaque frame :
  1. accumulateur += dt (plafonné à 5 pas)
  2. tant que accumulateur ≥ 1/60 : Game.#fixedUpdate
       input.update() → touches d'action (T, R, E/A, B, P, N) → car.update(dt, input)
         (direction → pédales → gearbox.update → sol sous chaque roue → force/freins/adhérence par roue
          → traînée → controller.updateVehicle) → physics.step()
  3. Game.#render(frameDt, alpha) :
       physics.syncMeshes(alpha) → car.updateVisuals (roues, feux stop) → world.update(time) (vent)
       → cameraRig.update → sky.update (suit la caméra, nuages) → soleil suit la voiture
       → sound.update → hud.update → debug.update → render
```

Lien physique ↔ rendu : `PhysicsWorld.link(body, mesh)` (ou `addDynamicBox`) ; position affichée interpolée entre les deux derniers pas. Les roues sont des enfants du mesh du châssis.

Visuel des véhicules : `new Vehicle(physics, spec, spawn, visual)` avec `visual = { buildBody(spec) → { group, setBrake }, buildWheel(spec) → Object3D }`. Sans `visual`, boîtes provisoires. Les modèles procéduraux lisent les cotes du spec (empattement, voie, rayon de roue) pour rester alignés sur la physique.

Ciel : `world/sky.js` sort ses couleurs directement en sRGB (pas de tone mapping), comme le brouillard de Three.js → l'horizon (= `CONFIG.sky.horizon` = couleur du brouillard) raccorde le terrain lointain. Une copie du ciel en linéaire est cuite une fois en envMap (PMREM) pour les reflets de la voiture.

Monde : `world/layout.js` (données) → `Terrain` construit UNE grille de pas `MAP.cell` (2 m) : hauteurs (relief bruit + bords relevés → cour aplanie → voies aplanies → boue creusée), carte des sols (indices de `SURFACE_KEYS`), masque « occupé » (`isFree`). La même grille donne le mesh (couleurs par sommet) et le collider heightfield. `Ways` (paths.js) fournit la voie la plus proche (index spatial par cases de 32 m) et les rubans texturés. Cultures et vignes sont placées avec `heightAt` / `surfaceAt` / `isFree`.

Sols : un collider peut porter un type fixe (`addFixedBox(..., surface)`) ou une fonction `(x, z) → type` (`setSurfaceMap`, terrain). Le véhicule lit le collider sous chaque roue (`wheelGroundObject`) et le point de la roue → `physics.surfaceOf(collider, x, z)`. Collider inconnu → carte du terrain (`groundSurfaceAt`) ; collider sans type (tremplin) → asphalte.

Moteur : `Vehicle` traduit les pédales en intention ; `Gearbox` calcule régime, couple, force aux roues et frein moteur.

## Carte des fichiers

> Mettre à jour à chaque création/déplacement de fichier. Statut : ✅ existe · 📝 prévu

| Fichier | Rôle | Statut |
|---|---|---|
| `index.html` | importmap, canvas, overlay | ✅ |
| `src/main.js` | point d'entrée : crée Game, affiche les commandes ou l'erreur de démarrage | ✅ |
| `src/core/game.js` | classe Game : renderer, scène, ciel, soleil, boucle, touches d'action, aire de jeu (tremplin, caisses) | ✅ |
| `src/core/loop.js` | `FixedStepLoop` : pas fixe, accumulateur, alpha d'interpolation | ✅ |
| `src/core/config.js` | `CONFIG` : physique, rendu (distance de vue, brouillard), ciel/soleil, touches, caisses | ✅ |
| `src/core/debug.js` | `DebugPanel` (touche I), `window.__debug` | ✅ |
| `src/core/input.js` | `Input` : clavier (`KeyboardEvent.code`) + manette → `{ throttle, brake, steer, handbrake }`, `consume(code ou [codes])` | ✅ |
| `src/core/camera-rig.js` | `CameraRig` : poursuite (lissée, suit le cap, FOV dynamique, reste au-dessus du relief) + capot | ✅ |
| `src/physics/world.js` | `PhysicsWorld` : init Rapier, boîtes fixes/dynamiques, heightfield, sols par collider (fixe ou fonction), `castDown`, `removeBody`, step, sync | ✅ |
| `src/physics/vehicle.js` | `Vehicle` : châssis + contrôleur raycast, pédales, sols par roue, préparations, visuel injecté, feux stop | ✅ |
| `src/physics/gearbox.js` | `Gearbox` : courbe de couple, rapports, embrayage, rupteur, frein moteur, auto/manuelle | ✅ |
| `src/physics/surfaces.js` | `SURFACES` (adhérence, roulement, couleur), `SURFACE_KEYS`, `DEFAULT_SURFACE` | ✅ |
| `src/vehicles/twingo.js` | `TWINGO` : données, réglages, préparations | ✅ |
| `src/vehicles/twingo-model.js` | `buildTwingoBody(spec, { envMap })` : carrosserie procédurale (profils extrudés, vitres, optiques, boucliers, feux stop) | ✅ |
| `src/vehicles/wheel-model.js` | `buildWheel(spec, { envMap })` : pneu (lathe), jante, enjoliveurs | ✅ |
| `src/audio/engine-sound.js` | `EngineSound` : son moteur synthétisé (Web Audio) | ✅ |
| `src/ui/hud.js` | `Hud` minimal : rapport, km/h, compte-tours, prépa, mode boîte, sol | ✅ |
| `src/world/layout.js` | `MAP` : taille, relief, départ, cour, boue, routes/chemins, champs, vignes (données seules) | ✅ |
| `src/world/noise.js` | `rng`, `valueNoise`, `fbm`, `smoothstep` (déterministes) | ✅ |
| `src/world/terrain.js` | `Terrain` : grilles, mesh, collider heightfield + `validateCollider`, `heightAt`, `surfaceAt`, `isFree` | ✅ |
| `src/world/paths.js` | `Ways` : splines, profil lissé, raccords, `nearest(x, z)`, rubans route/chemin | ✅ |
| `src/world/textures.js` | textures canvas : route, chemin, blé, maïs | ✅ |
| `src/world/crops.js` | `Crops` : champs instanciés + vent (shader) | ✅ |
| `src/world/vineyard.js` | `Vineyards` : piquets, fils, ceps, feuillage instanciés | ✅ |
| `src/world/countryside.js` | `Countryside` : assemble le monde, point de départ, murs de bord, `update(time)` | ✅ |
| `src/world/sky.js` | `SkyDome` : dôme shader (dégradé, soleil, nuages), `envMap`, `sunDirection`, `update(camPos, time)` | ✅ |
| `src/world/props.js` | ferme, clôtures, ballots, arbres, panneaux | 📝 2.5 |
| `src/vehicles/c15.js` | données + réglages C15 | 📝 3.2 |
| `src/fx/explosion.js` | explosions, onde de choc | 📝 4.2 |
| `src/fx/particles.js` | système de particules | 📝 4.3 |

## Conventions

- Modules ES, `export` nommés, un module = une responsabilité.
- Noms de fichiers en `kebab-case.js`, classes en `PascalCase`.
- Unités SI, axe Y vers le haut, avant du véhicule = -Z, droite = +X. Régime moteur en tr/min.
- Carte : x = est, z = sud ; rectangles `[x0, x1, z0, z1]` ; grilles indexées `i * v + j` (i le long de Z, j le long de X).
- Les réglages (véhicules, carte) sont des objets de données sans logique ; les modèles 3D sont dans `*-model.js`.
- Roues : 0 avant gauche, 1 avant droite, 2 arrière gauche, 3 arrière droite.
- Pas de variables globales sauf `window.__debug` (debug uniquement).
- Commentaires et docs en français.
