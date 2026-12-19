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
    viewDistance: 1500,   // m, plan lointain de la caméra (le dôme du ciel fait 900 m de rayon)
    fogNear: 150,         // m, début du brouillard
    fogFar: 750,          // m, brouillard total
  },
  // Ciel (world/sky.js). Couleurs telles qu'affichées à l'écran.
  sky: {
    zenith: 0x3d74bd,     // bleu en haut du ciel
    horizon: 0xc8d6e2,    // bleu pâle brumeux = couleur du brouillard (pas de couture terrain/ciel)
    sun: 0xffd9a8,        // soleil et lumière directionnelle, chauds (fin d'après-midi)
    sunElevation: 24,     // degrés au-dessus de l'horizon : ombres longues
    sunAzimuth: -60,      // degrés depuis +Z (sud) vers +X (est) : -60 = ouest-sud-ouest
    cloudCover: 0.5,      // 0 = ciel clair, 1 = couvert
    cloudSpeed: 0.01,     // défilement des nuages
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
