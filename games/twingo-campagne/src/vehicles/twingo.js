// Réglages Renault Twingo 1re génération (1993-2007).
// [fiche] = valeur courante des fiches techniques, à recouper avec une source précise.
// [estim] = estimation / réglage de conduite, à affiner aux essais.

// Boîte 5 rapports type Renault JB : ordres de grandeur [estim, à vérifier sur une fiche précise].
// Contrôle : 5e à 5 250 tr/min ≈ 158 km/h ; 1re au rupteur ≈ 38 km/h.
const BOX_SERIE = {
  ratios: [3.727, 2.048, 1.321, 0.967, 0.795],
  reverse: 3.545,
  final: 4.21,       // pont
  efficiency: 0.9,   // rendement transmission [estim]
  shiftTime: 0.25,   // s sans couple pendant un passage [estim, conducteur moyen]
};

// Moteurs. torque = courbe [tr/min, N·m] ; friction = frein moteur a + b × tr/min / 1000 (N·m) [estim].
// launchRpm = régime de patinage d'embrayage au démarrage ; shiftRpm = passage auto à fond.
const ENGINE_D7F = {
  // 1.2 8V « D7F » : 58 ch (43 kW) à 5 250 tr/min, ~93 N·m à 2 500 tr/min [fiche] ; forme de courbe [estim].
  idle: 800, launchRpm: 2200, shiftRpm: 5600, kickdownRpm: 3000, limiter: 6000, limiterDrop: 200,
  torque: [[800, 62], [1500, 78], [2500, 93], [3500, 92], [4500, 86], [5250, 78], [6000, 66]],
  friction: [8, 4],
};

const ENGINE_D4F = {
  // 1.2 16V « D4F » : 75 ch (55 kW) à 5 500 tr/min, ~105 N·m à 3 500 tr/min [fiche] ; forme de courbe [estim].
  idle: 800, launchRpm: 2500, shiftRpm: 6200, kickdownRpm: 3000, limiter: 6500, limiterDrop: 200,
  torque: [[800, 65], [2000, 88], [3500, 105], [4500, 102], [5500, 95.5], [6500, 82]],
  friction: [8, 4.5],
};

const ENGINE_PREPA = {
  // Prépa FICTIVE [estim] : 1.2 16V turbo ~110 ch (81 kW) à 6 000 tr/min, 150 N·m. N'a jamais existé de série.
  idle: 900, launchRpm: 3500, shiftRpm: 6900, kickdownRpm: 3500, limiter: 7200, limiterDrop: 250,
  torque: [[900, 70], [2000, 100], [3000, 145], [4500, 150], [6000, 130], [7200, 105]],
  friction: [9, 5],
};

export const TWINGO = {
  name: 'Renault Twingo (1re génération)',
  color: 0xe3c43c,
  mass: 820,      // kg [fiche : ~790-860 selon version]
  drive: 'front',        // traction [fiche]

  // Collision (repère châssis, avant = -Z). Longueur 3,43 m, largeur 1,63 m, hauteur 1,42 m [fiche]
  body: { half: { x: 0.8, y: 0.3, z: 1.7 }, massRatio: 0.85 },      // bas de caisse [estim]
  cabin: { half: { x: 0.74, y: 0.3, z: 1.3 }, offset: { x: 0, y: 0.6, z: 0.25 } }, // habitacle [estim]

  // Trains roulants
  wheelbase: 2.35,       // m [fiche : 2,347]
  wheelOffsetZ: 0,       // décalage avant/arrière des essieux [estim]
  track: 1.38,    // m [fiche : ~1,39 av / ~1,36 ar]
  wheelY: -0.05,         // hauteur des points d'attache des suspensions [estim]
  wheelRadius: 0.267,    // m, pneus 145/70 R13 [fiche] → 165 mm de jante + 101 mm de flanc
  wheelWidth: 0.145,     // m [fiche]

  // Suspension. Raideur « par kg » : affaissement statique ≈ g / (4 × raideur) ≈ 10 cm.
  // Amortissement ≈ ζ × √raideur → ζ ≈ 0,3 en compression, 0,5 en détente. [estim]
  suspension: { restLength: 0.3, maxTravel: 0.15, stiffness: 25, compression: 1.5, relaxation: 2.5, maxForce: 20000 },

  // Pneus sur asphalte sec : frictionSlip ≈ coefficient d'adhérence μ. Le sol le module (physics/surfaces.js). [estim]
  tyres: { frictionSlip: 1.2, sideStiffness: 1.0, handbrakeSideStiffness: 0.45 },

  // Préparations moteur (touche P). grip = multiplicateur d'adhérence des pneus. La 1re est celle de départ.
  preps: [
    { id: 'origine', name: 'Origine 1.2 58 ch', engine: ENGINE_D7F, gearbox: BOX_SERIE, grip: 1.0 },
    { id: '16v', name: '1.2 16V 75 ch', engine: ENGINE_D4F, gearbox: BOX_SERIE, grip: 1.0 },
    {
      id: 'prepa', name: 'Prépa ~110 ch (fictive)', engine: ENGINE_PREPA, grip: 1.15, // pneus sport [estim]
      gearbox: { ...BOX_SERIE, final: 4.5, shiftTime: 0.15 }, // pont court, passages rapides [estim]
    },
  ],
  reverseMaxSpeed: 6, // m/s, limite en marche arrière [estim]

  // Freins : impulsion max par roue et par pas de 1/60 s (N·s). 35 → ≈ 1 g de décélération.
  // engineBrake = retenue minimale des roues motrices à l'arrêt. [estim]
  brakes: { perWheel: 35, handbrake: 45, engineBrake: 2 },

  // Direction : angle max des roues (rad), vitesse où l'angle est divisé par 2 (m/s), vitesse de braquage (rad/s). [estim]
  steering: { maxAngle: 0.6, fadeSpeed: 15, rate: 2.5 },

  // Aéro : Cx ≈ 0,35 [estim], surface frontale ≈ 1,95 m² [estim], résistance au roulement sur asphalte [estim].
  // Vérification : avec le D7F, vitesse max ≈ 150-155 km/h, proche de la fiche (~151 km/h).
  aero: { cd: 0.35, area: 1.95, rollingResistance: 0.012 },
};
