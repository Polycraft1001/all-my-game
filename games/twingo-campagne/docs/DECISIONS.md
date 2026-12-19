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

## D-008 — Modèle de conduite : contrôleur raycast + forces « à la main » (2026-12-19)
Décision : `DynamicRayCastVehicleController` de Rapier, essieu `+X` et rayon `-Y` (avant = -Z). Force moteur = min(force max, puissance × rendement / vitesse) tant qu'il n'y a pas de boîte (1.6). Traînée aéro et résistance au roulement appliquées par nous. Vitesse avant et rotation visuelle des roues calculées par nous (pas `currentVehicleSpeed`, dont l'axe avant par défaut est +X).
Raison : modèle simple, stable et réglable ; valeurs physiques réelles (puissance, Cx, masse) donnent une vitesse max crédible.
À vérifier : signe de l'essieu (si la voiture recule avec Z, passer l'essieu à `-X`).

## D-009 — Clavier par `KeyboardEvent.code` (2026-12-19)
Décision : lire la position physique des touches (`KeyW`, `KeyA`…) et non le caractère.
Raison : ZQSD sur AZERTY et WASD sur QWERTY fonctionnent avec la méthode configuration.

## D-010 — Une Twingo « agressive » sans tricher sur la physique (2026-12-19)
Contexte : l'utilisateur veut une Twingo qui « envoie » plus, mais le projet vise le réalisme (58 ch, ~13 s au 0-100).
Décision : (1) la sensation vient d'abord de la caméra (FOV, recul, vibrations), de la boîte de vitesses (1.6) et du son (6.1) ; (2) plus de puissance = **préparations au choix** (1.7), avec valeurs réelles (58 / 75 ch) ou marquées [estim] pour la prépa fictive. On ne gonfle pas en douce les réglages « origine ».
Raison : garder une Twingo d'origine crédible tout en offrant une version qui pousse fort.
