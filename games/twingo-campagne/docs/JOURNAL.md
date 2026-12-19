# JOURNAL des sessions

> Ajouter les nouvelles entrées EN HAUT. 3 à 5 lignes max par session.

## 2026-12-19 (8)
- Demande : « fais le visuel ». Passe visuelle (non testée) : Twingo 1 procédurale détaillée (`vehicles/twingo-model.js`), roues détaillées (`vehicles/wheel-model.js`), feux stop au freinage.
- Ciel procédural avec nuages animés (`world/sky.js`), horizon raccordé au brouillard, envMap pour les reflets de la peinture vernie et des vitres.
- Soleil bas de fin d'après-midi (`CONFIG.sky`). `Vehicle` accepte un visuel injecté (4e paramètre). Décisions D-016, D-017.

## 2026-12-19 (7)
- Retour utilisateur sur la phase 2 : ça tourne, mais rendu jugé encore modeste ; caméra « vue du dessus ».
- Cause : plancher caméra à y = 0,4 m absolu, alors que le relief descend sous 0 → caméra très haute dans les creux.
- Correctif (non testé) : `core/camera-rig.js` option `groundAt` + `groundClearance` 0,6 m, branchée sur `terrain.heightAt` dans `core/game.js`.

## 2026-12-19 (6)
- Demande : passer à la phase 2. Phase 1 close (sans retour détaillé sur boîte/prépas/sols/son).
- Carte 1 km² dans `src/world/` (non testée) : terrain heightfield 2 m (2.1), départementale + 4 chemins + boue (2.2), 5 champs blé/maïs avec vent (2.3), 3 parcelles de vignes (2.4).
- Ancienne piste de test remplacée par une cour de départ (tremplin + caisses). Nouveau sol « champ ». Auto-test du collider heightfield. Décisions D-014, D-015.

## 2026-12-19 (5)
- Demande : avancer de 3-4 étapes d'un coup. Faits (non testés) : 1.6 boîte de vitesses (`physics/gearbox.js`), 1.7 préparations 58 / 75 / ~110 ch (touche P), 1.5 sols (`physics/surfaces.js` + zones sur la piste de test).
- 6.1 son moteur synthétisé (`audio/engine-sound.js`), HUD minimal (`ui/hud.js`).
- Touches : E/A rapports (LB/RB), B auto/manuelle, P prépa, N son. Décisions D-011 à D-013.

## 2026-12-19 (4)
- 1.1-1.4 essayés par l'utilisateur : physique jugée bonne → cochés.
- Demande : Twingo « plus agressive ». Ajout de la sensation de vitesse dans `core/camera-rig.js` (FOV dynamique, caméra basse, recul à l'accélération, vibrations). Non testé.
- Roadmap : 1.6 boîte passée prioritaire, ajout de 1.7 préparations moteur.

## 2026-12-19 (3)
- Phase 0 validée par l'utilisateur (la boîte tombe ; pas de rebond = restitution 0, normal).
- 1.1-1.4 : `physics/vehicle.js` (Twingo raycast), `vehicles/twingo.js`, `core/input.js` (clavier + manette), `core/camera-rig.js` (poursuite/capot).
- Piste de test : tremplins, dos-d'âne, dévers, mur de caisses. Touches T (reset) et C (caméra). Rien n'est testé.

## 2026-12-19 (2)
- 0.4 : `core/game.js`, `core/loop.js` (pas fixe 1/60 + interpolation), `core/config.js`, `physics/world.js` (Rapier 0.19.3).
- 0.5 : `core/debug.js` (touche I). Scène de test : boîte 800 kg qui tombe, caisses avec R.
- `main.js` réduit au démarrage du jeu + affichage d'erreur. Rien n'est testé en navigateur.

## 2026-12-19
- Création du projet : arborescence, README, AGENTS.md, docs (STATUS, ROADMAP, ARCHITECTURE, DECISIONS, ASSETS).
- Scène de test Three.js (`index.html`, `src/main.js`), non testée en navigateur.
- Choix : Three.js + Rapier, site statique sans build.
