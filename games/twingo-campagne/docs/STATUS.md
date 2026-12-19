# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19 (session 6)
**Phase en cours :** Phase 2 — Monde (2.1-2.4 écrits, **non testés**)

## Fait

- Phases 0-1 closes : l'utilisateur a demandé de passer à la phase 2 (boîte, prépas, sols, son : pas de retour détaillé).
- Session 6 (tout **non testé**) : carte de campagne 1 km × 1 km dans `src/world/`.
  - 2.1 `terrain.js` : grille 2 m (501 × 501) = mesh + collider heightfield Rapier + carte des sols. Collines, bords relevés, murs invisibles. Auto-test du collider au démarrage (D-014).
  - 2.2 `paths.js` : départementale 6 m (asphalte, marquage) + 4 chemins de terre (bande d'herbe), sol aplani dessous, 4 flaques de boue (dont une sur un chemin).
  - 2.3 `crops.js` : 3 champs de blé, 2 de maïs (touffes instanciées, vagues de vent dans le shader), nouveau sol « champ ».
  - 2.4 `vineyard.js` : 3 parcelles (piquets, 2 fils, ceps, feuillage), sans collision.
  - Départ : cour en terre (45, 0) avec tremplin + mur de caisses. Ancienne piste de test supprimée.
- Plan de la carte modifiable sans code : `src/world/layout.js`.

## Prochaine tâche

1. **Tester** (F12) : la console doit afficher `[terrain] collider OK`. Panneau debug (I) : « Terrain » = écart < 0,3 m.
2. Vérifier : la voiture ne traverse pas le sol ; « Sol » change (asphalte / terre / herbe / champ / boue) ; FPS et « Triangles » en regardant champs et vignes.
3. Si FPS < 60 : réduire `CROPS` (crops.js) ou `VINE` (vineyard.js), puis faire 2.7.
4. Si OK : cocher 2.1-2.4, puis **2.5** ferme, clôtures, ballots, arbres, panneaux.

## Problèmes / questions ouvertes

- Orientation de la grille heightfield Rapier non confirmée → auto-test + essai transposé (D-014).
- Cultures et vignes sans collision (on roule au travers) → écrasement/destruction en phase 4.
- Possible petite marche entre la cour et le chemin qui la relie à la route.
- Charge GPU non mesurée (~100 k touffes, ~23 k feuillages avec ombres).
- Anciens : rapports de boîte [estim], roues qui tournent bloquées, modèles 3D à trouver, Rapier 0.19.3 (D-006).

## Fichiers clés actuels

- `src/core/game.js` : Game + aire de jeu · `core/config.js` (touches, rendu) · `core/input.js` · `core/camera-rig.js`
- `src/world/layout.js` : plan de la carte · `world/countryside.js` : assemble · `terrain.js` · `paths.js` · `crops.js` · `vineyard.js`
- `src/physics/vehicle.js` · `physics/gearbox.js` · `physics/surfaces.js` · `physics/world.js`
- `src/vehicles/twingo.js` · `src/audio/engine-sound.js` · `src/ui/hud.js`
