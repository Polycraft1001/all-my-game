# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19
**Phase en cours :** Phase 1 — Conduite (1.1 à 1.4 écrits, **non testés**)

## Fait

- Phase 0 testée par l'utilisateur : la boîte tombe et se pose. Pas de rebond = normal (restitution Rapier à 0 par défaut). FPS / console non confirmés explicitement.
- 1.1 `physics/vehicle.js` : Twingo sur `DynamicRayCastVehicleController`, traction, suspension, freins, frein à main, traînée + roulement.
- 1.2 `core/input.js` : ZQSD/WASD/flèches, Espace, manette (stick, RT/LT, A/B).
- 1.3 `core/camera-rig.js` : caméra poursuite + capot (touche C). T = remettre sur roues.
- 1.4 `vehicles/twingo.js` : réglages (fiche technique + estimations, voir commentaires).
- Piste de test : 2 tremplins, dos-d'âne, dévers, mur de 24 caisses à z = -110.

## Prochaine tâche

**Tester la conduite** puis régler :
1. Z fait avancer (si la voiture recule → inverser l'essieu `{x:1}` → `{x:-1}` dans vehicle.js, voir D-008).
2. Q tourne à gauche, D à droite. Frein / marche arrière avec S. Espace fait décrocher l'arrière.
3. Vitesse max ≈ 150 km/h en ligne droite, ~13-15 s pour 0-100 (Twingo réelle ≈ 13 s).
4. Tremplins, bosses, mur de caisses : pas de passage à travers, pas d'explosion physique.
5. Caméra C, manette si dispo, aucune erreur console.
Si OK → cocher 1.1-1.4, puis **1.5 surfaces** ou **1.6 boîte de vitesses**.

## Problèmes / questions ouvertes

- Sens de l'essieu / signe de la force moteur : déduit du code Rapier/Bullet, non vérifié.
- Les roues tournent visuellement même bloquées (rotation calculée depuis la vitesse).
- Modèles 3D Twingo / C15 avec licence compatible : à trouver (ASSETS.md).
- Rapier 0.21.0 existe ; on reste en 0.19.3 (D-006).

## Fichiers clés actuels

- `src/core/game.js` : Game + piste de test · `src/core/input.js` · `src/core/camera-rig.js`
- `src/physics/vehicle.js` : classe Vehicle · `src/vehicles/twingo.js` : réglages
- `src/physics/world.js` : Rapier + lien corps → meshes
