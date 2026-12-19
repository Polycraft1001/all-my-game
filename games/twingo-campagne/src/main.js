// Point d'entrée : crée le jeu et affiche une erreur lisible si le démarrage échoue.
import { Game } from './core/game.js';

const overlay = document.getElementById('overlay');

try {
  const game = await Game.create(document.body);
  game.start();
  overlay.textContent = 'Twingo Campagne — Phase 0 · R : lâcher une caisse · I : debug';
} catch (err) {
  console.error(err);
  overlay.textContent = `Erreur au démarrage : ${err.message}`;
}
