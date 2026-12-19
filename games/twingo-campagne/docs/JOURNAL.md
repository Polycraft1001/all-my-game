# JOURNAL des sessions

> Ajouter les nouvelles entrées EN HAUT. 3 à 5 lignes max par session.

## 2026-12-19 (3)
- Phase 0 validée par l'utilisateur (la boîte tombe ; pas de rebond = restitution 0, normal).
- 1.1-1.4 : `physics/vehicle.js` (Twingo raycast), `vehicles/twingo.js`, `core/input.js` (clavier + manette), `core/camera-rig.js` (poursuite/capot).
- Piste de test : tremplins, dos-d'âne, dévers, mur de caisses. Touches T (reset) et C (caméra). Rien n'est testé.

## 2026-12-19 (2)
- 0.4 : `core/game.js`, `core/loop.js` (pas fixe 1/60 + interpolation), `core/config.js`, `physics/world.js` (Rapier 0.19.3).
- 0.5 : `core/debug.js` (touche I). Scène de test : boîte 800 kg qui tombe, caisses avec R.
- `main.js` réduit au démarrage du jeu + affichage d'erreur. Rien n'est testé en navigateur.

## 2026-12-19
- Création du projet : arborescence, README, AGENTS.md, docs (STATUS, ROADMAP, ARCHITECTURE, DECISIONS, ASSETS).
- Scène de test Three.js (`index.html`, `src/main.js`), non testée en navigateur.
- Choix : Three.js + Rapier, site statique sans build.
