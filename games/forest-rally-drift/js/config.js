// =====================================================================
//  CONFIGURATION : circuits, niveaux de qualité, difficulté, constantes
//  -> pour ajouter un circuit ou régler le jeu, c'est ici.
// =====================================================================

// --- constantes du monde ---
export const ROAD_W = 16;      // largeur de la piste (m)
export const NS = 1400;        // nombre de points le long du circuit
export const WATER_Y = -2.2;   // hauteur de l'eau
export const GRAV = 22;        // gravité (arcade)
export const TG = 16;          // taille d'une case de la grille "piste"
export const CELL = 10;        // taille d'une case de la grille "obstacles"
export const BOOST_T = 1.8;    // durée d'un boost (s)
export const CAR_R = 1.05, CAR_OFF = 1.2; // la voiture = 2 cercles (avant / arrière)
export const LAPS = 3;
export const CPS = [0, Math.floor(NS * 0.25), Math.floor(NS * 0.5), Math.floor(NS * 0.75)];
export const CAM_NAMES = ['CAMÉRA POURSUITE', 'CAMÉRA LOINTAINE', 'CAMÉRA CAPOT', 'CAMÉRA TV'];

// --- circuits ---
export const TRACKS = [
  {
    id: 'sapins', name: 'Forêt de Sapins', desc: 'Pinède ensoleillée · 2 tremplins · facile', seed: 11,
    sw: 'linear-gradient(#6f9fd8,#c9dadb 55%,#2e5222 56%,#1b3515)',
    shape: a => 285 + 65 * Math.sin(3 * a) + 30 * Math.cos(5 * a + 1),
    hills: 1, lake: 105, ice: false, jumps: [0.14, 0.6], js: 1,
    fog: 0xb9cdd0, fogNear: 70, fogFar: 430, zen: [0.05, 0.17, 0.5], sunDir: [140, 110, 70], sunCol: 0xffe2b8, sunInt: 2.4,
    hemi: [0xe4f2ff, 0x3b4a28, 0.55], exposure: 1.05,
    ground: { base: '#4a6a2c', hue: [70, 110], sat: [30, 50], lit: [18, 38] },
    road: { base: '#8b6a47', hue: [22, 35], sat: [25, 45], lit: [25, 50] },
    tint: { moss: [0.62, 0.85, 0.66], dry: [1.35, 1.02, 0.68], rock: [1.45, 1.05, 2.1] },
    pine: 1, broad: 0.25, birch: 0.3, pineCol: [0.26, 0.36, 0.35, 0.55, 0.13, 0.24], broadCol: [0.2, 0.32, 0.4, 0.6, 0.2, 0.32],
    bush: [0.22, 0.33, 0.4, 0.6, 0.15, 0.28], grass: true, caps: false, weather: 'pollen', dust: 0xb89b76, roof: 0x6b2a1a, car: 0x1a56d6, grip: 1
  },
  {
    id: 'automne', name: "Bois d'Automne", desc: 'Coucher de soleil doré · 3 tremplins · moyen', seed: 22,
    sw: 'linear-gradient(#6b5d8a,#f0b27a 55%,#b5521c 56%,#5a2e14)',
    shape: a => 300 + 85 * Math.sin(2 * a + 0.5) + 30 * Math.sin(5 * a),
    hills: 1.3, lake: 95, ice: false, jumps: [0.22, 0.48, 0.8], js: 1,
    fog: 0xd9b48f, fogNear: 60, fogFar: 380, zen: [0.1, 0.09, 0.3], sunDir: [230, 40, -90], sunCol: 0xffa860, sunInt: 2.7,
    hemi: [0xffd9b0, 0x4a3020, 0.5], exposure: 1.0,
    ground: { base: '#6a5a2a', hue: [30, 60], sat: [35, 60], lit: [18, 36], litter: true },
    road: { base: '#7a5a3c', hue: [20, 32], sat: [25, 45], lit: [22, 45] },
    tint: { moss: [0.95, 0.85, 0.6], dry: [1.35, 0.95, 0.6], rock: [1.2, 1.1, 1.6] },
    pine: 0.35, broad: 1, birch: 0.45, pineCol: [0.25, 0.33, 0.3, 0.5, 0.12, 0.2], broadCol: [0.0, 0.13, 0.7, 0.95, 0.32, 0.5],
    bush: [0.02, 0.12, 0.6, 0.85, 0.25, 0.4], grass: true, caps: false, weather: 'leaves', dust: 0xa88a66, roof: 0x4a2a1a, car: 0xd62828, grip: 1
  },
  {
    id: 'lac', name: 'Sentier du Lac', desc: "Brume matinale au bord de l'eau · 2 grands tremplins", seed: 33,
    sw: 'linear-gradient(#9fbfd6,#dfe8ec 50%,#3b7fa0 51%,#1d4a5e)',
    shape: a => 240 + 30 * Math.sin(4 * a) + 20 * Math.cos(3 * a + 2),
    hills: 0.7, lake: 150, ice: false, jumps: [0.3, 0.72], js: 1.25,
    fog: 0xc5d2d9, fogNear: 35, fogFar: 300, zen: [0.12, 0.25, 0.5], sunDir: [-130, 80, 110], sunCol: 0xfff0dd, sunInt: 2.0,
    hemi: [0xe0ecff, 0x34503a, 0.6], exposure: 1.05,
    ground: { base: '#3f6a33', hue: [80, 130], sat: [30, 50], lit: [16, 36] },
    road: { base: '#8a7458', hue: [25, 38], sat: [15, 30], lit: [30, 52] },
    tint: { moss: [0.6, 0.9, 0.75], dry: [1.2, 1.05, 0.75], rock: [1.45, 1.05, 2.1] },
    pine: 1, broad: 0.6, birch: 0.6, pineCol: [0.3, 0.4, 0.3, 0.5, 0.12, 0.22], broadCol: [0.22, 0.3, 0.45, 0.65, 0.22, 0.36],
    bush: [0.25, 0.35, 0.4, 0.6, 0.15, 0.3], grass: true, caps: false, weather: 'pollen', dust: 0xb0a080, roof: 0x2a3a5a, car: 0x1f9d8f, grip: 1
  },
  {
    id: 'neige', name: 'Forêt Enneigée', desc: 'Neige et lac gelé · 3 tremplins · glissant !', seed: 44,
    sw: 'linear-gradient(#a9c3e8,#eef3f8 55%,#ffffff 56%,#b8c8dc)',
    shape: a => 280 + 70 * Math.cos(3 * a + 1) + 25 * Math.sin(6 * a),
    hills: 1.1, lake: 110, ice: true, jumps: [0.12, 0.42, 0.76], js: 1.05,
    fog: 0xdde5ee, fogNear: 45, fogFar: 340, zen: [0.2, 0.32, 0.62], sunDir: [100, 75, -130], sunCol: 0xfff6ee, sunInt: 1.9,
    hemi: [0xeaf2ff, 0xc0cde0, 0.7], exposure: 0.9,
    ground: { base: '#e9eef5', hue: [200, 220], sat: [15, 35], lit: [84, 97] },
    road: { base: '#c2bbb2', hue: [25, 35], sat: [5, 15], lit: [55, 82] },
    tint: { moss: [0.95, 0.97, 1.02], dry: [1.02, 1.02, 1.0], rock: [0.55, 0.55, 0.6] },
    pine: 1, broad: 0.15, birch: 1, pineCol: [0.3, 0.42, 0.25, 0.4, 0.1, 0.18], broadCol: [0.55, 0.6, 0.1, 0.2, 0.75, 0.88],
    bush: [0.55, 0.6, 0.1, 0.2, 0.8, 0.92], grass: false, caps: true, weather: 'snow', dust: 0xf4f8ff, roof: 0xf0f4fa, car: 0xe85d04, grip: 0.82
  }
];

// version nocturne d'un circuit
export function nightOf(t) {
  return Object.assign({}, t, {
    id: t.id + '_nuit', night: true,
    fog: t.ice ? 0x101a2a : 0x0a1220, fogNear: 25, fogFar: t.id === 'lac' ? 200 : 260,
    zen: [0.005, 0.012, 0.04], sunDir: [t.sunDir[0], 160, t.sunDir[2]],
    sunCol: 0x9fb6ff, sunInt: t.ice ? 0.45 : 0.32, hemi: [0x31406a, 0x0b0d10, t.ice ? 0.32 : 0.2], exposure: 1.25,
    weather: t.weather === 'pollen' ? 'fireflies' : t.weather
  });
}

// --- niveaux de qualité ---
export const QUALITIES = {
  basse:   { name: 'Basse',   pr: 1, shadow: 0,    trees: 0.45, grass: 0.3, bloom: false, smaa: false, hd: 0, pbr: false, beams: false, lamps: false, aniso: 2,  hint: 'Pour les PC modestes : textures du jeu, sans ombres ni téléchargement.' },
  moyenne: { name: 'Moyenne', pr: 1, shadow: 1024, trees: 0.7,  grass: 0.6, bloom: true,  smaa: true,  hd: 1, pbr: false, beams: true,  lamps: true,  aniso: 4,  hint: 'Photos HD des sols et éclairage HDRI (environ 4 Mo à télécharger).' },
  haute:   { name: 'Haute',   pr: 1, shadow: 2048, trees: 1,    grass: 1,   bloom: true,  smaa: true,  hd: 1, pbr: true,  beams: true,  lamps: true,  aniso: 8,  hint: 'Matériaux PBR complets (relief + rugosité), ombres fines (environ 10 Mo).' },
  ultra:   { name: 'Ultra',   pr: 0, shadow: 4096, trees: 1.3,  grass: 1.5, bloom: true,  smaa: true,  hd: 2, pbr: true,  beams: true,  lamps: true,  aniso: 16, hint: "Textures 2K, forêt plus dense, résolution native (ajustée automatiquement si les FPS chutent). Pour carte graphique solide (environ 30 Mo)." }
};

// --- difficulté des pilotes IA ---
export const DIFFS = { facile: { name: 'Facile', k: 0.86 }, normal: { name: 'Normal', k: 0.95 }, pro: { name: 'Pro', k: 1.03 } };
export const AI_DEF = [
  { name: 'TURBO LÉA', color: 0xffcf3a, skill: 1.0, d: -2, lat: -4 },
  { name: 'MAX RALLYE', color: 0x2bd96b, skill: 0.97, d: -14, lat: 4 },
  { name: 'KIKI DRIFT', color: 0xb04cff, skill: 0.94, d: -20, lat: -4 }
];

// --- assets en ligne Poly Haven (licence CC0) : plusieurs candidats, on essaie le suivant si l'un échoue ---
export const PH = 'https://dl.polyhaven.org/file/ph-assets/';
export const HD_SETS = {
  sapins:  { hdri: ['forest_slope', 'kloofendal_48d_partly_cloudy'], ground: ['forrest_ground_01', 'forest_leaves_02'], road: ['rocky_trail', 'gravelly_sand'] },
  automne: { hdri: ['kiara_1_dawn', 'venice_sunset'], ground: ['forest_leaves_02', 'brown_mud_leaves_01'], road: ['brown_mud_leaves_01', 'rocky_trail'] },
  lac:     { hdri: ['misty_pines', 'forest_slope'], ground: ['forrest_ground_01', 'aerial_grass_rock'], road: ['gravelly_sand', 'rocky_trail'] },
  neige:   { hdri: ['snowy_forest_path_01', 'snowy_park_01'], ground: ['snow_02', 'snow_field_aerial'], road: ['snow_03', 'snow_02'] }
};
export const HD_COMMON = { rock: ['rock_boulder_dry', 'aerial_rocks_02'], bark: ['bark_brown_02', 'pine_bark'] };
export const HD_NIGHT = ['dikhololo_night', 'moonless_golf', 'satara_night'];
