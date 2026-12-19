# AGENTS.md — À lire en premier (IA et humains)

Projet : **Twingo Campagne** — jeu 3D navigateur, conduite réaliste d'une Twingo / d'un C15 dans la campagne française (champs, vignes, chemins), avec destruction et explosions de bonbonnes de gaz.

## Lecture minimale au démarrage (économie de tokens)

1. Ce fichier (toujours).
2. `docs/STATUS.md` (toujours) : où on en est + **prochaine tâche**.
3. Uniquement si besoin :
   - `docs/ARCHITECTURE.md` → avant d'écrire ou modifier du code.
   - `docs/ROADMAP.md` → pour choisir/planifier la suite ou cocher une étape.
   - `docs/DECISIONS.md` → avant de remettre en cause un choix technique.
   - `docs/ASSETS.md` → avant d'ajouter un modèle 3D, une texture ou un son.
   - `docs/JOURNAL.md` → seulement pour retrouver l'historique. Ne pas le lire par défaut.

Ne relis pas tout le code : `ARCHITECTURE.md` dit quel fichier fait quoi. Ouvre seulement les fichiers concernés par la tâche.

## Règles du projet

- **Statique, sans build** : hébergé sur GitHub Pages. Pas de npm, pas de bundler. Dépendances via `importmap` CDN, **versions figées** (voir ARCHITECTURE).
- Tout le code reste dans `games/twingo-campagne/`. Seule exception : l'étape « intégration au portail » (index.html racine).
- Un module = une responsabilité. Viser < 300 lignes par fichier ; sinon découper.
- Unités SI : mètres, kilogrammes, secondes. Axe Y vers le haut. Physique à pas fixe (1/60 s).
- Réalisme d'abord : les valeurs physiques (masse, puissance, adhérence) sont documentées avec leur source ou marquées « estimation ».
- Assets : **aucun fichier sans licence vérifiée et notée dans `docs/ASSETS.md`**. Pas de logos officiels Renault/Citroën.
- Ne jamais prétendre qu'une chose est testée si elle ne l'a pas été : l'indiquer « non testé » dans STATUS.

## Rituel de fin de session (obligatoire)

1. `docs/STATUS.md` : mettre à jour l'état, la prochaine tâche précise, les problèmes ouverts.
2. `docs/ROADMAP.md` : cocher les étapes terminées.
3. `docs/JOURNAL.md` : ajouter 3 à 5 lignes en haut (date, ce qui a été fait).
4. `docs/DECISIONS.md` : ajouter une entrée si un choix technique a été fait.
5. `docs/ARCHITECTURE.md` : mettre à jour la carte des fichiers si des fichiers ont été créés/déplacés.
