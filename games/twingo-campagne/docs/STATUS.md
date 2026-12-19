# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19
**Phase en cours :** Phase 0 — Fondations

## Fait

- Arborescence et documentation du projet créées.
- `index.html` + `src/main.js` : scène Three.js minimale (sol, lumière, ombres, cube « voiture provisoire » qui tourne). **Non testé dans un navigateur.**

## Prochaine tâche

**0.3 — Vérifier la scène de test** : lancer le serveur local (voir README), ouvrir la page, vérifier qu'il n'y a pas d'erreur dans la console. Corriger si besoin.
Ensuite : **0.4 — Boucle de jeu à pas fixe + chargement de Rapier** (voir ROADMAP).

## Problèmes / questions ouvertes

- Modèles 3D Twingo (1re génération ?) et C15 : à trouver, avec licence compatible (voir ASSETS.md).
- Version de Twingo à reproduire : Twingo 1 (1993) proposée, à confirmer.
- Version de Rapier à confirmer (doit contenir `DynamicRayCastVehicleController`).

## Fichiers clés actuels

- `index.html` : importmap + overlay
- `src/main.js` : scène de test (sera remplacée en 0.4)
