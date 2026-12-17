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
    │   ├── forest.js     🌲 forêt réaliste : modèles d'arbres, LOD, impostors
    │   └── decor.js      rochers, buissons, herbes, cabanes, spectateurs, découpage spatial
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
| Régler la forêt (distance des vrais arbres, qualité des impostors) | `js/world/forest.js` (`CFG` en haut du fichier) |
| Changer la forme des arbres / brancher un modèle glTF | `js/world/forest.js` (`pineTree`, `broadTree`) |
| Mettre une vraie voiture glTF | `js/car/car.js` (`buildCar`) |
| Changer les textures en ligne | `js/config.js` (`HD_SETS`) + `js/core/assets.js` |
| Ajouter un effet de post-processing | `js/core/renderer.js` |
| Régler la tenue de route | `js/game/physics.js` |

## La forêt (world/forest.js)

- **4 modèles d'arbres** générés au chargement : 2 sapins (étages de branches en cartes d'aiguilles), 1 feuillu, 1 bouleau (écorce blanche).
- **LOD 0** (près de la caméra) : vrais arbres, vent, ombres découpées selon les aiguilles / feuilles, neige posée sur le dessus des branches sur le circuit enneigé. Découpés en blocs de 64 m ; seuls les blocs proches sont envoyés au GPU.
- **LOD 1** (loin) : impostors. Chaque modèle est "photographié" sous 8 angles (couleur + normales) au chargement ; de loin, un simple panneau tourné vers la caméra affiche la bonne vue, éclairée avec les vraies normales. 1 draw call par modèle pour toute la carte.
- **Transition** : fondu tramé sur 10 m, sans "pop".
- Distance de bascule selon la qualité : 50 m (Basse) → 110 m (Ultra).
- Si la forêt réaliste plante au chargement, l'ancienne forêt (cônes) est utilisée automatiquement (`buildForestLegacy` dans `decor.js`).

## Optimisations en place

- Particules instanciées : 1 draw call par système au lieu de 400.
- Distance de vue limitée au brouillard (+20 m) ; décor découpé en blocs de 90 m ignorés hors champ.
- Forêt : LOD + impostors (voir ci-dessus).
- Météo (neige, feuilles, lucioles) animée dans le shader.
- Traces de pneus : mise à jour partielle du tampon (`addUpdateRange`).
- Flou de vitesse : 1 lecture de texture à l'arrêt au lieu de 24.
- Shaders précompilés pendant le chargement (`compileAsync`).
- Résolution ajustée automatiquement en Ultra si les FPS chutent.

L'ancienne version en un seul fichier (`games/forest-rally-drift.html`) reste disponible dans l'historique Git.
