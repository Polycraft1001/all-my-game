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
  // Contenu de test de la phase 0 (sera retiré en phase 1/2)
  test: {
    groundSize: 500,      // m
    spawnKey: 'KeyR',
    maxCrates: 200,
    crateDensity: 300,    // kg/m³, bois léger — estimation
  },
};
