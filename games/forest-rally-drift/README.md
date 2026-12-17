# Forest Rally Drift 3D · ULTIMATE

Jeu de rallye 3D (Three.js r160, modules ES, aucun outil de build).

## Lancer le jeu

Les modules JavaScript ne fonctionnent pas en ouvrant le fichier directement (`file://`).

- **En ligne** : via GitHub Pages (page d'accueil du dépôt → Forest Rally Drift 3D).
- **En local** : à la racine du dépôt, lancer `npx serve` (ou `python -m http.server`), puis ouvrir `http://localhost:3000/games/forest-rally-drift/` (ou le port affiché).

## Structure

```
forest-rally-drift/
├── index.html            page + HUD (HTML seulement)
├── css/style.css         tout le style du menu et du HUD
└── js/
    ├── main.js           point d'entrée : menu, construction du monde, boucle de jeu
    ├── config.js         ⚙ circuits, qualités, difficulté, IA, assets Poly Haven, constantes
    ├── state.js          état partagé (G = partie, S = voiture du joueur, inp = commandes)
    ├── utils.js          petites fonctions communes (aléatoire, fmt, clamp…)
    ├── audio.js          moteur, turbo, pétarades, bips (Web Audio synthétisé)
    ├── core/
    │   ├── renderer.js   renderer, caméra, post-processing, résolution auto, distance de vue
    │   ├── assets.js     téléchargement HDRI + textures PBR (Poly Haven, CC0)
    │   └── textures.js   textures procédurales + shaders vent / anti-répétition
    ├── world/
    │   ├── track.js      tracé, relief, grilles de collision, tremplins, pads, caméras TV
    │   ├── environment.js ciel, soleil, brouillard, eau, lampadaires de nuit
    │   ├── terrain.js    sol, route, tremplins (maillage), pads de boost
    │   └── decor.js      forêt, rochers, buissons, herbes, cabanes, spectateurs, découpage spatial
    ├── car/car.js        modèle de la voiture + clones (IA, adversaire, fantôme)
    ├── fx/particles.js   poussière, étincelles, traces de pneus, météo (GPU)
    ├── game/
    │   ├── physics.js    physique arcade, collisions, sauts
    │   ├── logic.js      score, drift, tours, nitro, positions, résultats
    │   ├── ai.js         pilotes IA
    │   ├── copilot.js    notes de rallye + voix
    │   ├── ghost.js      fantôme du record
    │   ├── input.js      clavier + manette
    │   └── visuals.js    animation de la voiture + caméras
    ├── ui/hud.js         messages, feux, compte-tours, mini-carte
    └── net/multiplayer.js multijoueur en ligne (PeerJS)
```

## Où modifier quoi

| Je veux… | Fichier |
|---|---|
| Ajouter / régler un circuit | `js/config.js` (`TRACKS`) |
| Changer la difficulté des IA | `js/config.js` (`DIFFS`, `AI_DEF`) |
| Remplacer les arbres par de vrais modèles 3D | `js/world/decor.js` (`buildForest`) |
| Mettre une vraie voiture glTF | `js/car/car.js` (`buildCar`) |
| Changer les textures en ligne | `js/config.js` (`HD_SETS`) + `js/core/assets.js` |
| Ajouter un effet de post-processing | `js/core/renderer.js` |
| Régler la tenue de route | `js/game/physics.js` |

## Optimisations en place

- Particules instanciées : 1 draw call par système au lieu de 400.
- Distance de vue limitée au brouillard (+20 m) ; forêt découpée en blocs de 90 m ignorés hors champ.
- Météo (neige, feuilles, lucioles) animée dans le shader.
- Traces de pneus : mise à jour partielle du tampon (`addUpdateRange`).
- Flou de vitesse : 1 lecture de texture à l'arrêt au lieu de 24.
- Shaders précompilés pendant le chargement (`compileAsync`).
- Résolution ajustée automatiquement en Ultra si les FPS chutent.

L'ancienne version en un seul fichier (`games/forest-rally-drift.html`) reste disponible dans l'historique Git.
