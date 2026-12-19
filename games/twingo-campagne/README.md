# Twingo Campagne 🚗🌾💥

Jeu de conduite 3D dans le navigateur : tu prends une **Renault Twingo** ou un **Citroën C15** et tu fonces à travers la campagne — champs de blé, rangs de vignes, chemins de terre, fermes — en mettant le bazar. Clôtures arrachées, ballots de paille qui volent, bonbonnes de gaz qui explosent. L'objectif est de pousser le **réalisme** au maximum (physique, rendu, son).

## Lancer le jeu

Les modules JavaScript ne fonctionnent pas en ouvrant le fichier directement (`file://`). Il faut un petit serveur local, à lancer depuis la racine du dépôt :

```bash
python3 -m http.server 8000
```

Puis ouvrir : http://localhost:8000/games/twingo-campagne/

Une fois en ligne, le jeu sera aussi accessible via GitHub Pages.

## Technologies

- [Three.js](https://threejs.org/) : rendu 3D
- [Rapier](https://rapier.rs/) : moteur physique (véhicule, collisions, destruction)
- Modèles au format glTF/GLB

## Avancement

Voir [`docs/STATUS.md`](docs/STATUS.md) pour l'état actuel et [`docs/ROADMAP.md`](docs/ROADMAP.md) pour le plan complet.

## Reprendre le projet (avec une IA)

Demande-lui de lire **`AGENTS.md` puis `docs/STATUS.md`**, et c'est tout. Ces deux fichiers suffisent pour savoir où on en est et quoi faire ensuite.

## Structure

```
twingo-campagne/
├── AGENTS.md            ← point d'entrée pour les IA (règles + quoi lire)
├── README.md            ← ce fichier
├── index.html           ← page du jeu
├── src/
│   ├── main.js          ← démarrage
│   ├── core/            ← boucle de jeu, entrées, config
│   ├── physics/         ← Rapier, véhicules physiques
│   ├── vehicles/        ← Twingo, C15 (modèle + réglages)
│   ├── world/           ← terrain, champs, vignes, objets
│   ├── fx/              ← explosions, particules, poussière
│   ├── audio/           ← moteur, impacts, ambiance
│   └── ui/              ← HUD, menus
├── assets/
│   ├── models/          ← .glb
│   ├── textures/
│   └── audio/
└── docs/
    ├── STATUS.md        ← état actuel + prochaine tâche
    ├── ROADMAP.md       ← phases et étapes
    ├── ARCHITECTURE.md  ← carte des fichiers, conventions
    ├── DECISIONS.md     ← choix techniques et pourquoi
    ├── ASSETS.md        ← sources et licences des assets
    └── JOURNAL.md       ← historique des sessions
```
