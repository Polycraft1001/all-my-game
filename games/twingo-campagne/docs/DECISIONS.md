# DECISIONS — Choix techniques

> Une entrée par décision. Ajouter en bas. Format court : contexte → décision → raison.

## D-001 — Jeu web statique, sans build (2026-12-19)
Contexte : le dépôt est servi par GitHub Pages et les autres jeux sont des pages HTML.
Décision : HTML + modules ES + importmap CDN, aucun npm/bundler.
Raison : rien à installer, déploiement immédiat, cohérent avec le reste du dépôt.

## D-002 — Three.js pour le rendu (2026-12-19)
Décision : Three.js 0.160.0.
Raison : le plus documenté, PBR, glTF, post-process et instancing disponibles.

## D-003 — Rapier pour la physique (2026-12-19)
Décision : `@dimforge/rapier3d-compat`.
Raison : plus rapide que cannon-es (WASM), déterministe, propose un contrôleur de véhicule à raycast. Alternative écartée : cannon-es (plus simple mais moins performant pour beaucoup d'objets destructibles).

## D-004 — Format des modèles : glTF/GLB (2026-12-19)
Raison : standard du web, supporté nativement par Three.js. Compression (Draco/KTX2) à envisager en phase 5.

## D-005 — Documentation pensée pour les IA (2026-12-19)
Décision : `AGENTS.md` (règles + quoi lire) + `docs/STATUS.md` (état court) comme seuls fichiers à lire au démarrage.
Raison : reprendre le projet sans relire tout le code ni gaspiller de tokens.

## D-006 — Rapier 0.19.3 via jsDelivr `+esm` (2026-12-19)
Contexte : la dernière version publiée est 0.21.0 (sept. 2026), dont l'API n'a pas été vérifiée.
Décision : figer `@dimforge/rapier3d-compat@0.19.3`, importé en namespace (`import * as RAPIER`), URL `.../+esm`.
Raison : API connue, contient `DynamicRayCastVehicleController` (présent depuis 0.12). Monter de version plus tard, après test.

## D-007 — Pas fixe + interpolation de rendu (2026-12-19)
Décision : physique à 1/60 s via accumulateur (max 5 sous-pas/frame) ; meshes interpolés entre les 2 derniers états.
Raison : simulation stable et identique quel que soit l'écran (60/120/144 Hz), sans saccades.
