# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19
**Phase en cours :** Phase 0 — Fondations (code écrit, **rien n'est encore testé dans un navigateur**)

## Fait

- Arborescence et documentation du projet.
- 0.4 : `Game` + boucle à pas fixe (1/60 s, interpolation des meshes) + Rapier 0.19.3 via importmap.
- 0.5 : panneau debug (touche **I**) : FPS, ms/frame, pas physiques, nb de corps, vitesse, position, draw calls.
- Scène de test : sol physique, « voiture » = boîte 800 kg lâchée de 4 m ; touche **R** = lâcher une caisse.

## Prochaine tâche

**0.3 — Tester** (local puis GitHub Pages) :
1. La boîte jaune tombe, rebondit et se pose sur le sol.
2. Aucune erreur dans la console (F12). Points à risque : import `+esm` de Rapier, `RAPIER.init()`.
3. R × 50 caisses : FPS ≥ 60 ?
Si tout est OK → cocher 0.2/0.3/0.4/0.5 dans ROADMAP, puis **Phase 1.1 — véhicule `DynamicRayCastVehicleController`**.

## Problèmes / questions ouvertes

- Modèles 3D Twingo (1re génération ?) et C15 : à trouver, avec licence compatible (voir ASSETS.md).
- Version de Twingo à reproduire : Twingo 1 (1993) proposée, à confirmer.
- Rapier 0.21.0 existe ; on reste en 0.19.3 (voir D-006).

## Fichiers clés actuels

- `src/core/game.js` : classe Game (contient encore le contenu de test)
- `src/core/loop.js` · `src/core/config.js` · `src/core/debug.js`
- `src/physics/world.js` : Rapier + lien corps → meshes
