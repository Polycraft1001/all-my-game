# ARCHITECTURE

## Principe

Site statique sans build. `index.html` déclare un `importmap`, puis charge `src/main.js` en module ES.

## Dépendances (versions figées)

| Lib | Version | Import |
|---|---|---|
| three | 0.160.0 | `three` → `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js` |
| three addons | 0.160.0 | `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/` |
| Rapier | à fixer en 0.4 | `@dimforge/rapier3d-compat` (version WASM intégrée, pas de fichier .wasm séparé) |

Changer une version = nouvelle entrée dans DECISIONS.md.

## Flux d'exécution (cible)

```
main.js → crée Game
Game.loop (requestAnimationFrame) :
  1. input.update()
  2. accumulateur → physics.step(1/60) autant de fois que nécessaire
  3. sync : positions Rapier → meshes Three.js
  4. fx.update(dt), audio.update(), ui.update()
  5. renderer.render()
```

## Carte des fichiers

> Mettre à jour à chaque création/déplacement de fichier. Statut : ✅ existe · 📝 prévu

| Fichier | Rôle | Statut |
|---|---|---|
| `index.html` | importmap, canvas, overlay | ✅ |
| `src/main.js` | point d'entrée (actuellement scène de test) | ✅ |
| `src/core/game.js` | classe Game : création renderer/scène, boucle | 📝 0.4 |
| `src/core/loop.js` | boucle à pas fixe (accumulateur) | 📝 0.4 |
| `src/core/input.js` | clavier + manette → actions (accélérer, freiner…) | 📝 1.2 |
| `src/core/config.js` | constantes globales (pas physique, qualité graphique) | 📝 0.4 |
| `src/core/debug.js` | panneau debug | 📝 0.5 |
| `src/physics/world.js` | init Rapier, monde, step | 📝 0.4 |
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
