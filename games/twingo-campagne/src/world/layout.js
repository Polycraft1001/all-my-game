// Plan de la carte (données uniquement, aucune logique). Mètres. x = est, z = sud (-Z = nord).
// Carte carrée centrée sur (0, 0). Pour déplacer une route, un champ ou une vigne : modifier ici.
// rect = [x0, x1, z0, z1]. Les routes/chemins sont des points [x, z] lissés en spline.
export const MAP = {
  size: 1000,     // côté (m) → 1 km²
  cell: 2,        // pas de la grille (m) : mesh, collider et carte des sols partagent la même grille
  seed: 1977,

  // Relief : somme d'octaves de bruit (amplitude m, longueur d'onde m) → collines douces
  relief: [
    { amp: 10, wavelength: 280 },
    { amp: 3, wavelength: 95 },
    { amp: 0.6, wavelength: 28 },
  ],
  bumps: { amp: 0.1, wavelength: 5 },  // petites bosses (aplanies sous routes et chemins)
  border: { start: 400, height: 30 },  // au-delà de 400 m du centre, le sol remonte en collines

  spawn: { x: 45, z: 14, yaw: 0 },     // yaw 0 = face à -Z
  playground: { ramp: { x: 45, z: -4 }, crates: { x: 30, z: -2 } },

  // Zones aplanies (cour de départ). surface = type de sol (physics/surfaces.js)
  flats: [{ x: 45, z: 0, radius: 22, falloff: 15, surface: 'dirt' }],

  // Flaques de boue (creusées de depth m). Peuvent couper un chemin.
  mud: [
    { x: -60, z: 75, radius: 14, depth: 0.25 },
    { x: 250, z: -124, radius: 10, depth: 0.25 },
    { x: -150, z: 240, radius: 14, depth: 0.3 },
    { x: 62, z: 32, radius: 7, depth: 0.2 },
  ],

  // Voies. La première (route) est construite d'abord ; les chemins rejoignent sa hauteur.
  // width = largeur roulable, falloff = talus de raccord (m), smooth = lissage du profil en long (m).
  ways: [
    { kind: 'road', width: 6, falloff: 10, smooth: 40,
      points: [[-60, -520], [-40, -380], [30, -260], [20, -140], [-10, -40], [0, 40], [60, 150], [140, 240], [160, 360], [120, 520]] },
    { kind: 'path', width: 3, falloff: 5, smooth: 16, points: [[24, 4], [8, 6], [-6, 8]] },
    { kind: 'path', width: 3, falloff: 5, smooth: 16,
      points: [[-6, 12], [-80, 30], [-180, 10], [-280, 60], [-380, 40]] },
    { kind: 'path', width: 3, falloff: 5, smooth: 16,
      points: [[20, -140], [120, -150], [220, -112], [320, -160], [370, -250]] },
    { kind: 'path', width: 3, falloff: 5, smooth: 16,
      points: [[50, 135], [-20, 215], [-120, 262], [-210, 300]] },
  ],

  fields: [
    { crop: 'wheat', rect: [-230, -70, -210, -70] },
    { crop: 'wheat', rect: [-400, -260, -130, -20] },
    { crop: 'wheat', rect: [80, 210, -40, 110] },
    { crop: 'maize', rect: [-300, -130, 90, 200] },
    { crop: 'maize', rect: [190, 330, 220, 380] },
  ],

  // rows = axe parallèle aux rangs ('x' ou 'z')
  vineyards: [
    { rect: [100, 260, -340, -190], rows: 'z' },
    { rect: [-200, -80, -400, -260], rows: 'x' },
    { rect: [240, 390, -40, 130], rows: 'z' },
  ],
};
