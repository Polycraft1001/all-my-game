# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19 (session 5)
**Phase en cours :** Phase 1 — Conduite (1.1-1.4 validés ; 1.5, 1.6, 1.7 écrits, **non testés**) + 6.1 avancé

## Fait

- Phase 0 validée. 1.1-1.4 validés au ressenti (« la physique est pas mal faite »).
- Caméra « sensation de vitesse » (1.3b) : non testée.
- Session 5 (tout **non testé**) :
  - 1.6 `physics/gearbox.js` : courbe de couple, 5 rapports, embrayage au démarrage, rupteur qui rebondit, frein moteur, boîte auto ou manuelle (E/A, LB/RB, B).
  - 1.7 Préparations (touche P) : origine 58 ch, 16V 75 ch, prépa fictive ~110 ch [estim].
  - 1.5 `physics/surfaces.js` : asphalte / terre / herbe / boue (adhérence + résistance au roulement). Piste : herbe autour, dalle d'asphalte au départ, terre à gauche (x < -25), boue à droite (x 40-80).
  - 6.1 `audio/engine-sound.js` : son moteur synthétisé (Web Audio), démarre au premier appui de touche.
  - `ui/hud.js` : HUD minimal (rapport, km/h, compte-tours, prépa, sol).

## Prochaine tâche

1. **Tester** (console F12 ouverte) : démarrage, passages de rapports auto, rupteur en manuel, touche P, son, HUD « Sol » qui change en roulant sur terre/herbe/boue.
2. Si « Sol » reste toujours « asphalte » : `wheelGroundObject` absent ou différent dans Rapier 0.19.3 → voir D-012.
3. Si OK : cocher 1.5-1.7 et 6.1 (synthé), puis **phase 2.1 terrain heightmap**.

## Problèmes / questions ouvertes

- Rapports de boîte et courbes de couple : ordres de grandeur [estim], à recouper avec des fiches.
- Les roues tournent visuellement même bloquées (rotation calculée depuis la vitesse).
- Modèles 3D Twingo / C15 avec licence compatible : à trouver (ASSETS.md).
- Rapier 0.21.0 existe ; on reste en 0.19.3 (D-006).

## Fichiers clés actuels

- `src/core/game.js` : Game + piste de test · `core/input.js` · `core/camera-rig.js` · `core/config.js` (touches)
- `src/physics/vehicle.js` : Vehicle · `physics/gearbox.js` : moteur + boîte · `physics/surfaces.js` : sols
- `src/vehicles/twingo.js` : réglages + préparations · `src/audio/engine-sound.js` · `src/ui/hud.js`
