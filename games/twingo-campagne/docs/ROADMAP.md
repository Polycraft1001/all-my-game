# ROADMAP

Légende : `[x]` fait · `[~]` en cours / non testé · `[ ]` à faire
Chaque phase a un **critère de fin** : on ne passe pas à la suivante tant qu'il n'est pas rempli.

---

## Phase 0 — Fondations ✅
- [x] 0.1 Arborescence + docs (README, AGENTS, STATUS, ROADMAP…)
- [x] 0.2 Scène Three.js minimale (sol, lumière, caméra, ombres)
- [x] 0.3 Vérifier dans le navigateur (testé par l'utilisateur ; FPS/console non confirmés)
- [x] 0.4 Boucle de jeu à pas fixe (`core/loop.js`) + chargement de Rapier (`physics/world.js`)
- [x] 0.5 Panneau debug (FPS, vitesse, position) activable avec une touche

**Critère de fin :** une boîte tombe sur un sol physique, 60 FPS stables, aucune erreur console.

## Phase 1 — Conduite (le cœur du jeu) ✅
- [x] 1.1 Véhicule physique avec `DynamicRayCastVehicleController` (4 roues, suspensions) — validé au ressenti
- [x] 1.2 Contrôles clavier (ZQSD/flèches, frein à main) + manette (Gamepad API) — clavier OK, manette non confirmée
- [x] 1.3 Caméra poursuite fluide, caméra capot
  - [x] 1.3b Sensation de vitesse : FOV dynamique, recul à l'accélération, vibrations
- [x] 1.4 Réglages Twingo : traction, ~820 kg, 58 ch — validé au ressenti
- [x] 1.5 Surfaces : asphalte / terre / herbe / boue (+ champ en phase 2)
- [x] 1.6 Boîte de vitesses (régime, courbe de couple, rapports, rupteur, auto/manuelle)
- [x] 1.7 Préparations moteur au choix : origine 58 ch, 16V 75 ch, prépa fictive [estim]

Note : 1.3b, 1.5-1.7 clos à la demande de l'utilisateur (« passe à la phase 2 ») sans retour détaillé.

**Critère de fin :** sur un terrain plat avec des bosses, la conduite est crédible (glisse, transfert de masse, freinage).

## Phase 2 — Le monde : campagne
- [~] 2.1 Terrain par heightmap (collines douces) + collider physique — écrit, essayé rapidement
- [~] 2.2 Route départementale + chemins de terre — écrit, essayé rapidement
- [~] 2.3 Champs de blé / maïs (instancing, herbe animée par le vent) — écrit (herbe des prés : plus tard)
- [~] 2.4 Vignes en rangs avec piquets et fils (InstancedMesh) — écrit
- [ ] 2.5 Ferme, clôtures, ballots de paille, arbres, panneaux
- [~] 2.6 Ciel procédural (dégradé, soleil, nuages) au lieu d'un HDRI (D-016), brouillard raccordé à l'horizon, soleil bas — écrit, non testé
- [ ] 2.7 Performance : LOD, frustum culling, budget draw calls

**Critère de fin :** une carte d'environ 1 km² jouable à 60 FPS sur un PC moyen.

## Phase 3 — Véhicules réalistes
- [~] 3.1 Twingo détaillée : modèle procédural en code (D-017) + roues séparées — écrit, non testé. Un glTF sous licence reste possible plus tard.
- [ ] 3.2 C15 (modèle procédural ou glTF ; réglages : masse, suspensions plus souples)
- [ ] 3.3 Sélection du véhicule
- [ ] 3.4 Dégâts visuels : déformation de la carrosserie aux impacts
- [ ] 3.5 Pièces détachables (pare-chocs, portières, rétros)
- [~] 3.6 Phares, feux stop, vitres qui se brisent — feux stop au freinage faits (non testés)

**Critère de fin :** les deux véhicules se conduisent différemment et s'abîment de façon crédible.

## Phase 4 — Chaos et destruction
- [ ] 4.1 Objets destructibles : piquets de vigne, clôtures, ballots, poubelles
- [ ] 4.2 Bonbonnes de gaz : explosion (onde de choc = impulsion radiale), feu, fumée
- [ ] 4.3 Système de particules (débris, terre, paille, étincelles)
- [ ] 4.4 Poussière derrière les roues, traces de pneus, ornières dans la boue, cultures écrasées
- [ ] 4.5 Score de chaos (dégâts causés, sauts, dérapages)

**Critère de fin :** un passage dans une vigne avec explosion donne un effet spectaculaire sans chute de FPS.

## Phase 5 — Rendu réaliste
- [~] 5.1 Matériaux PBR, tone mapping ACES, couleurs sRGB — ACES actif ; peinture vernie + reflets du ciel (envMap) sur la voiture
- [ ] 5.2 Ombres en cascade (CSM)
- [ ] 5.3 Post-process : SSAO, bloom (explosions), motion blur léger
- [ ] 5.4 Réglages graphiques (bas / moyen / haut)

## Phase 6 — Son
- [~] 6.1 Moteur selon le régime — version synthétisée (Web Audio) écrite, non testée ; samples sous licence plus tard (D-013)
- [ ] 6.2 Crissements de pneus, chocs, tôle froissée
- [ ] 6.3 Explosions, ambiance campagne (oiseaux, vent, tracteur au loin)

## Phase 7 — Gameplay et finition
- [~] 7.1 HUD (compteur, score de chaos), menu, pause — HUD minimal fait (`ui/hud.js`), reste score, menu, pause
- [ ] 7.2 Défis (ex. : « détruire 50 piquets en 60 s »)
- [ ] 7.3 Meilleurs scores en `localStorage`
- [ ] 7.4 Intégration au portail : ajouter le jeu dans le tableau `GAMES` de l'`index.html` racine
- [ ] 7.5 (Optionnel) Contrôles tactiles mobiles
