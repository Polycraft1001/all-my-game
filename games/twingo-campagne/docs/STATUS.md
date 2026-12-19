# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19 (session 8)
**Phase en cours :** Phase 2 — Monde (2.1-2.4 écrits) + passe visuelle anticipée (2.6, 3.1)

## Fait

- Phases 0-1 closes. Session 6 : carte 1 km² dans `src/world/` (terrain, routes, champs, vignes, cour de départ).
- Session 7 : bug caméra « vue du dessus » corrigé (plancher caméra suit le relief) — **non testé**.
- Session 8 (« fais le visuel ») — tout **non testé** :
  - Twingo 1 procédurale détaillée (`vehicles/twingo-model.js`) : silhouette monospace extrudée, passages de roue, vitres, optiques « yeux de grenouille », boucliers gris, feux stop qui s'allument au freinage, rétros, plaques. Peinture vernie (clearcoat) avec reflets du ciel.
  - Roues (`vehicles/wheel-model.js`) : pneu à flancs arrondis, jante tôle, enjoliveurs à fentes.
  - Ciel procédural (`world/sky.js`) : dégradé, soleil + halo, nuages animés ; horizon = couleur du brouillard ; envMap pour les reflets.
  - Soleil bas de fin d'après-midi (24°, ouest-sud-ouest), ombres plus longues. Réglages : `CONFIG.sky`.

## Prochaine tâche

1. **Tester** : la voiture ressemble-t-elle à une Twingo ? Roues bien dans les passages de roue (pas de pneu qui dépasse ou flotte) ? Vitres visibles, pas de trou dans la caisse ? Feux stop au freinage ?
2. Ciel : nuages visibles, **pas de ligne** entre le terrain lointain et le ciel. Si une ligne apparaît : la couleur du brouillard n'est pas appliquée comme prévu → ajuster `CONFIG.sky.horizon` ou le shader (D-016).
3. Caméra (session 7) + F12 : `[terrain] collider OK`, aucune erreur de shader ; debug (I) : FPS.
4. Si OK : cocher 2.1-2.4, 2.6 ; puis **2.5** ferme, clôtures, ballots, arbres, panneaux (gros gain visuel), ou phase 5 (post-process).

## Problèmes / questions ouvertes

- Forme de la Twingo dessinée « à l'œil » [estim] : retoucher les profils (`CABIN`, `lowerProfile`) selon le retour.
- Hauteur visuelle des roues calée sur un affaissement estimé (0,2 m de suspension) : si roues trop hautes/basses dans les passages, ajuster `axleY` (twingo-model.js).
- Pas encore de post-process (bloom, SSAO) ni d'herbe dans les prés.
- Orientation de la grille heightfield Rapier non confirmée (D-014). Cultures/vignes sans collision (phase 4).
- Charge GPU non mesurée (~100 k touffes, ~23 k feuillages, MeshPhysical pour la peinture).
- Caméra : pas d'anti-collision avec les objets, seulement avec le sol.

## Fichiers clés actuels

- `src/core/game.js` : Game + ciel + soleil + aire de jeu · `core/config.js` (touches, rendu, ciel) · `core/camera-rig.js`
- `src/world/layout.js` (plan de la carte) · `countryside.js` · `terrain.js` · `paths.js` · `crops.js` · `vineyard.js` · `sky.js`
- `src/physics/vehicle.js` · `gearbox.js` · `surfaces.js` · `world.js`
- `src/vehicles/twingo.js` (réglages) · `twingo-model.js` (visuel) · `wheel-model.js` · `audio/engine-sound.js` · `ui/hud.js`
