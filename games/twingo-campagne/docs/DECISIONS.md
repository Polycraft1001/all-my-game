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
Mise à jour : la formule puissance/vitesse est remplacée par la boîte de vitesses (D-011).

## D-009 — Clavier par `KeyboardEvent.code` (2026-12-19)
Décision : lire la position physique des touches (`KeyW`, `KeyA`…) et non le caractère.
Raison : ZQSD sur AZERTY et WASD sur QWERTY fonctionnent avec la même configuration.

## D-010 — Une Twingo « agressive » sans tricher sur la physique (2026-12-19)
Contexte : l'utilisateur veut une Twingo qui « envoie » plus, mais le projet vise le réalisme (58 ch, ~13 s au 0-100).
Décision : (1) la sensation vient d'abord de la caméra (FOV, recul, vibrations), de la boîte de vitesses (1.6) et du son (6.1) ; (2) plus de puissance = **préparations au choix** (1.7), avec valeurs réelles (58 / 75 ch) ou marquées [estim] pour la prépa fictive. On ne gonfle pas en douce les réglages « origine ».
Raison : garder une Twingo d'origine crédible tout en offrant une version qui pousse fort.

## D-011 — Moteur + boîte : courbe de couple et embrayage simplifié (2026-12-19)
Décision : `physics/gearbox.js`. Force aux roues = couple(régime) × pédale × rapport × pont × rendement / rayon. Embrayage fermé : régime = régime des roues ; patinage seulement en 1re/R (régime visé `launchRpm`). Passage de rapport = `shiftTime` sans couple. Rupteur à hystérésis (coupe puis réinjecte → rebond). Frein moteur = frottements internes ramenés aux roues, appliqué en **frein** (pas en force négative, sinon le frein de service serait ignoré sur les roues motrices). Boîte auto par défaut ; E/A (LB/RB) passent en manuel séquentiel, B rebascule. Pas de calage moteur.
Raison : sensation réaliste (reprises en 1re/2e, coupure au passage, rupteur) avec un modèle court et stable. Le patinage des roues est géré par le contrôleur Rapier (force plafonnée par l'adhérence).

## D-012 — Types de sol par collider (2026-12-19)
Décision : chaque collider fixe peut porter un type de sol (Map handle → type dans `PhysicsWorld`). Le véhicule lit le collider touché par chaque roue avec `controller.wheelGroundObject(i)` et module `frictionSlip`, la raideur latérale et la résistance au roulement. Collider inconnu = asphalte.
À vérifier : présence de `wheelGroundObject` dans Rapier 0.19.3 (le code teste son existence ; sinon tout reste « asphalte »). Avec le terrain heightmap (2.1), un seul collider → il faudra une carte de sols (texture/grille) au lieu d'un type par collider.
Mise à jour (D-014) : un collider peut aussi porter une fonction `(x, z) → type` ; sans collider lisible, on lit la carte du terrain.

## D-013 — Son moteur synthétisé d'abord (2026-12-19)
Décision : son moteur généré en Web Audio (oscillateurs à la fréquence d'allumage + saturation + filtre + bruit), aucun fichier.
Raison : aucune question de licence, réagit déjà au régime, à la charge et au rupteur. Des samples enregistrés (sous licence notée dans ASSETS.md) pourront le remplacer ou s'y mélanger plus tard.

## D-014 — Terrain : une grille unique, carte procédurale décrite par des données (2026-12-19)
Décision : carte 1000 × 1000 m, grille de 2 m (501 × 501 sommets) calculée au chargement à partir de `world/layout.js` (bruit déterministe + routes/chemins en splines + zones). La même grille donne le mesh, le collider `ColliderDesc.heightfield` et la carte des sols (`surfaceAt`). Le terrain enregistre une fonction de sol sur son collider ; le véhicule l'interroge au point de chaque roue.
Raison : un seul endroit à modifier (layout.js), aucun fichier de heightmap à charger ni à licencier, collider et visuel toujours identiques.
À vérifier : ordre des hauteurs attendu par Rapier (hypothèse : colonne-majeure, lignes = Z). `Terrain.validateCollider()` compare des rayons verticaux à `heightAt` ; si l'écart dépasse 0,3 m, il essaie la grille transposée et garde la meilleure. Résultat affiché en console et dans le debug (« Terrain »).

## D-015 — Végétation : instancing + textures canvas, sans collision pour l'instant (2026-12-19)
Décision : blé/maïs = deux quads croisés instanciés (1 InstancedMesh par champ, normales vers le haut, alphaTest + alphaToCoverage), vent par `onBeforeCompile` (vague qui traverse le champ). Vignes = InstancedMesh pour piquets, fils, ceps, feuillage (icosaèdres aplatis). Textures route/chemin/cultures dessinées en canvas.
Raison : quelques draw calls pour ~100 k plantes, aucun asset externe (pas de licence à gérer). Les collisions et l'écrasement arrivent avec la destruction (phase 4) pour ne pas bloquer la voiture sur des milliers de piquets fixes.

## D-016 — Ciel procédural en shader plutôt qu'un HDRI (2026-12-19)
Contexte : 2.6 prévoyait un HDRI ; il faudrait un fichier lourd (licence à noter) et son horizon ne raccorderait pas le brouillard.
Décision : dôme (sphère 900 m qui suit la caméra) avec un shader : dégradé horizon → zénith, halo + disque solaire, nuages fbm animés. Couleurs sorties directement en sRGB, sans tone mapping, comme le brouillard de Three.js (appliqué après le tone mapping, couleur convertie en espace de sortie) → horizon = brouillard, pas de couture. Copie en linéaire cuite une fois en envMap (PMREM) pour les reflets ; appliquée seulement aux matériaux de la voiture (pas `scene.environment`, pour ne pas changer l'éclairage du terrain). Soleil (ciel + lumière) réglé dans `CONFIG.sky`.
Raison : aucun asset, léger, réglable, raccord parfait avec le brouillard.
À vérifier : absence de ligne visible entre le terrain lointain et le ciel (hypothèse sur la conversion de couleur du brouillard en 0.160).

## D-017 — Twingo : modèle procédural en code avant un glTF (2026-12-19)
Contexte : l'utilisateur veut un rendu plus réaliste tout de suite ; aucun modèle glTF de Twingo sous licence vérifiée n'est encore trouvé.
Décision : `vehicles/twingo-model.js` construit la Twingo 1 en code : profils latéraux (s, y) extrudés avec arêtes arrondies (bas de caisse avec passages de roue + pavillon plus étroit), vitres posées sur les faces, détails (optiques, boucliers, feux, rétros, plaques). Le modèle lit empattement, voie et rayon de roue du spec. `Vehicle` reçoit le visuel par injection (`visual.buildBody / buildWheel`), donc un glTF pourra le remplacer sans toucher à la physique.
Raison : zéro licence, silhouette reconnaissable, toujours aligné sur la physique. Limite : moins fin qu'un vrai modèle 3D (pas de courbes complexes ni d'intérieur).
