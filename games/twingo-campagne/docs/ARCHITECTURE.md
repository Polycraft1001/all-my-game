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
  2. tant que accumulateur ≥ 1/60 : Game.#fixedUpdate → physics.step()
     (plus tard : input → véhicule → physique → gameplay)
  3. Game.#render(frameDt, alpha) :
     physics.syncMeshes(alpha) → caméra → debug.update → renderer.render
     (plus tard : fx.update, audio.update, ui.update)
```

Lien physique ↔ rendu : `PhysicsWorld.addDynamicBox(mesh, …)` enregistre le couple corps/mesh ; la position affichée est interpolée entre les deux derniers pas.

## Carte des fichiers

> Mettre à jour à chaque création/déplacement de fichier. Statut : ✅ existe · 📝 prévu

| Fichier | Rôle | Statut |
|---|---|---|
| `index.html` | importmap, canvas, overlay | ✅ |
| `src/main.js` | point d'entrée : crée Game, affiche les erreurs de démarrage | ✅ |
| `src/core/game.js` | classe Game : renderer, scène, lumières, boucle (+ contenu de test phase 0) | ✅ |
| `src/core/loop.js` | `FixedStepLoop` : pas fixe, accumulateur, alpha d'interpolation | ✅ |
| `src/core/config.js` | `CONFIG` : pas physique, gravité, rendu, touches debug/test | ✅ |
| `src/core/debug.js` | `DebugPanel` (touche I), `window.__debug` | ✅ |
| `src/core/input.js` | clavier + manette → actions (accélérer, freiner…) | 📝 1.2 |
| `src/physics/world.js` | `PhysicsWorld` : init Rapier, boîtes fixes/dynamiques, step, sync meshes | ✅ |
| `src/physics/vehicle.js` | contrôleur véhicule générique (raycast) | 📝 1.1 |
| `src/vehicles/twingo.js` | données + réglages Twingo | 📝 1.4 |
| `src/vehicles/c15.js` | données + réglages C15 | 📝 3.2 |
| `src/world/terrain.js` | heightmap + collider | 📝 2.1 |
| `src/world/vineyard.js` | rangs de vignes (instancing) | 📝 2.4 |
| `src/fx/explosion.js` | explosions, onde de choc | 📝 4.2 |
| `src/fx/particles.js` | système de particules | 📝 4.3 |
| `src/audio/engine-sound.js` | son moteur | 📝 6.1 |
| `src/ui/hud.js` | HUD | 📝 7.1 |

## Conventions

- Modules ES, `export` nommés, un module = une responsabilité.
- Noms de fichiers en `kebab-case.js`, classes en `PascalCase`.
- Unités SI, axe Y vers le haut, avant du véhicule = -Z.
- Les réglages de véhicule sont des objets de données (pas de logique) dans `src/vehicles/`.
- Pas de variables globales sauf `window.__debug` (debug uniquement).
- Commentaires et docs en français.
