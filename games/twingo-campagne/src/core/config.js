// Constantes globales du jeu. Unités SI (m, kg, s).
export const CONFIG = {
  physics: {
    fixedDt: 1 / 60,      // pas de simulation fixe (s)
    maxSubSteps: 5,       // limite de rattrapage par frame (évite la « spirale de la mort »)
    gravity: { x: 0, y: -9.81, z: 0 },
  },
  render: {
    maxPixelRatio: 2,
    shadowMapSize: 2048,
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
  vehicleSpawn: { position: { x: 0, y: 1.2, z: 0 }, yaw: 0 }, // yaw 0 = face à -Z
  // Piste de test des phases 0-1 (remplacée par le terrain en phase 2)
  test: {
    groundSize: 500,      // m
    maxCrates: 200,
    crateDensity: 60,     // kg/m³ apparents : caisse en bois vide — estimation
  },
};
