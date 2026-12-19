# STATUS — État actuel

> Fichier court, à garder à jour à chaque fin de session. Max ~40 lignes.

**Dernière mise à jour :** 2026-12-19 (session 7)
**Phase en cours :** Phase 2 — Monde (2.1-2.4 écrits, essayés rapidement par l'utilisateur)

## Fait

- Phases 0-1 closes : l'utilisateur a demandé de passer à la phase 2 (boîte, prépas, sols, son : pas de retour détaillé).
- Session 6 : carte de campagne 1 km × 1 km dans `src/world/` (terrain heightfield, départementale + chemins + boue, champs blé/maïs, vignes, cour de départ avec tremplin + caisses).
- Session 7 : retour utilisateur « ça tourne, c'est un début, j'attends mieux » + bug caméra vue du dessus.
  - Cause : plancher caméra `minY = 0.4` **absolu** ; le relief descend sous 0 → caméra jusqu'à ~13 m au-dessus de la voiture.
  - Correctif (**non testé**) : `camera-rig.js` prend `groundAt(x, z)` (= `terrain.heightAt`) et reste à `groundClearance` 0,6 m au-dessus du sol sous elle.
- Plan de la carte modifiable sans code : `src/world/layout.js`.

## Prochaine tâche

1. **Tester** la caméra : vue de derrière, légèrement au-dessus, y compris dans les creux et en montée/descente.
2. Vérifier (F12) `[terrain] collider OK` ; panneau debug (I) : FPS, « Triangles », « Sol » qui change.
3. Si FPS < 60 : réduire `CROPS` (crops.js) ou `VINE` (vineyard.js), puis faire 2.7.
4. Si OK : cocher 2.1-2.4, puis **2.5** ferme, clôtures, ballots, arbres, panneaux.

## Problèmes / questions ouvertes

- L'utilisateur trouve le rendu encore modeste → l'aspect visuel (vrais modèles Twingo/C15, ciel, post-traitement) viendra avec les phases suivantes ; à rappeler/prioriser si demandé.
- Orientation de la grille heightfield Rapier non confirmée → auto-test + essai transposé (D-014).
- Cultures et vignes sans collision (on roule au travers) → écrasement/destruction en phase 4.
- Possible petite marche entre la cour et le chemin qui la relie à la route.
- Charge GPU non mesurée (~100 k touffes, ~23 k feuillages avec ombres).
- Caméra : pas d'anti-collision avec les objets (caisses, futurs bâtiments), seulement avec le sol.
- Anciens : rapports de boîte [estim], roues qui tournent bloquées, modèles 3D à trouver, Rapier 0.19.3 (D-006).

## Fichiers clés actuels

- `src/core/game.js` : Game + aire de jeu · `core/config.js` (touches, rendu) · `core/input.js` · `core/camera-rig.js`
- `src/world/layout.js` : plan de la carte · `world/countryside.js` : assemble · `terrain.js` · `paths.js` · `crops.js` · `vineyard.js`
- `src/physics/vehicle.js` · `physics/gearbox.js` · `physics/surfaces.js` · `physics/world.js`
- `src/vehicles/twingo.js` · `src/audio/engine-sound.js` · `src/ui/hud.js`
