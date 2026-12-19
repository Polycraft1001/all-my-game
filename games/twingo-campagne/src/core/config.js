// Constantes globales du jeu. Unités SI (m, kg, s).
// La carte (relief, routes, champs, vignes, point de départ) est dans src/world/layout.js.
export const CONFIG = {
  physics: {
    fixedDt: 1 / 60,      // pas de simulation fixe (s)
    maxSubSteps: 5,       // limite de rattrapage par frame (évite la « spirale de la mort »)
    gravity: { x: 0, y: -9.81, z: 0 },
  },
  render: {
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    viewDistance: 1500,   // m, plan lointain de la caméra
    fogNear: 150,         // m, début du brouillard
    fogFar: 750,          // m, brouillard total
  },
  debug: {
    toggleKey: 'KeyI',    // KeyboardEvent.code
    startVisible: true,
  },
  // Touches d'action (KeyboardEvent.code, ou tableau de codes ; 'PadN' = bouton N de la manette).
  // La conduite est dans core/input.js.
  keys: {
    reset: 'KeyT',        // remettre la voiture sur ses roues
    camera: 'KeyC',       // poursuite ↔ capot
    spawnCrate: 'KeyR',   // test : lâcher une caisse
    shiftUp: ['KeyE', 'Pad5'],   // monter un rapport (passe en manuel) : E, ou RB
    shiftDown: ['KeyQ', 'Pad4'], // descendre : A sur AZERTY (Q sur QWERTY), ou LB
    gearboxMode: 'KeyB',  // boîte auto ↔ manuelle
    prep: 'KeyP',         // préparation moteur suivante
    sound: 'KeyN',        // son moteur on/off
  },
  // Caisses de l'aire de jeu (cour de départ) et de la touche R
  test: {
    maxCrates: 200,
    crateDensity: 60,     // kg/m³ apparents : caisse en bois vide — estimation
  },
};
