// Types de sol et effet sur les pneus. Valeurs [estim] d'après les ordres de grandeur courants :
// adhérence μ : asphalte sec ≈ 0,9-1 · terre/chemin ≈ 0,6-0,7 · herbe ≈ 0,4-0,55 · boue ≈ 0,2-0,4.
// Résistance au roulement Crr : asphalte ≈ 0,012 · chemin ≈ 0,03-0,05 · herbe ≈ 0,05-0,08 · boue ≈ 0,1-0,3.
// grip : multiplie tyres.frictionSlip · sideGrip : multiplie la raideur latérale (dérive)
// rolling : multiplie aero.rollingResistance du véhicule (réglé pour l'asphalte).
// color : couleur du sol sur le terrain (couleurs par sommet).
export const SURFACES = {
  asphalt: { label: 'asphalte', grip: 1.0, sideGrip: 1.0, rolling: 1, color: 0x4a4a48 },
  dirt: { label: 'terre', grip: 0.7, sideGrip: 0.8, rolling: 3.5, color: 0x8a6a45 },
  grass: { label: 'herbe', grip: 0.55, sideGrip: 0.7, rolling: 5, color: 0x6f8f3a },
  mud: { label: 'boue', grip: 0.35, sideGrip: 0.5, rolling: 14, color: 0x4b3a26 },
  field: { label: 'champ', grip: 0.6, sideGrip: 0.65, rolling: 7, color: 0x8c7748 }, // terre cultivée [estim]
};

// Ordre fixe des types (la carte des sols du terrain stocke l'indice dans ce tableau).
export const SURFACE_KEYS = Object.keys(SURFACES);

// Sol utilisé pour tout collider sans type déclaré (rampes, caisses…).
export const DEFAULT_SURFACE = 'asphalt';
