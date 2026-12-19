# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19
**Phase en cours :** Phase 1 — Conduite (1.1 à 1.4 validés au ressenti, 1.5 / 1.6 à faire)

## Fait

- Phase 0 validée par l'utilisateur.
- 1.1-1.4 essayés par l'utilisateur : « la physique est pas mal faite ». Points détaillés (0-100, manette, console) non confirmés.
- Caméra : sensation de vitesse ajoutée dans `core/camera-rig.js` (FOV dynamique 60→76°, caméra plus basse/proche, recul à l'accélération, vibrations). **Non testé.**

## Demande de l'utilisateur en cours

La Twingo doit paraître **plus agressive / plus nerveuse** sans casser le réalisme. Pistes (voir D-009) :
1. ✅ Sensation visuelle (caméra) — fait, à tester.
2. 1.6 Boîte de vitesses : rapports courts = vraies reprises en 1re/2e, coupure à l'accélération. Gros gain de ressenti.
3. Préparations au choix : origine 58 ch (D7F), 1.2 16V 75 ch (D4F, a existé), « prépa » fictive marquée [estim].
4. 6.1 Son moteur (énorme effet sur la sensation d'agressivité), à avancer si possible.

## Prochaine tâche

1. Tester la caméra : FOV qui s'ouvre vers 100-150 km/h, recul au démarrage, plongée au freinage, vibrations légères. Si trop fort → réduire `fovBoost`, `accelPull`, `shake` dans DEFAULTS de camera-rig.js.
2. Puis **1.6 boîte de vitesses** (nouveau fichier `physics/gearbox.js`, rapports Twingo dans `vehicles/twingo.js`).

## Problèmes / questions ouvertes

- Les roues tournent visuellement même bloquées (rotation calculée depuis la vitesse).
- Modèles 3D Twingo / C15 avec licence compatible : à trouver (ASSETS.md).
- Rapier 0.21.0 existe ; on reste en 0.19.3 (D-006).

## Fichiers clés actuels

- `src/core/game.js` : Game + piste de test · `src/core/input.js` · `src/core/camera-rig.js`
- `src/physics/vehicle.js` : classe Vehicle · `src/vehicles/twingo.js` : réglages
- `src/physics/world.js` : Rapier + lien corps → meshes
