// Réglages Renault Twingo 1re génération (1993-2007), moteur 1.2 « D7F » 58 ch.
// [fiche] = valeur courante des fiches techniques, à recouper avec une source précise.
// [estim] = estimation / réglage de conduite, à affiner aux essais.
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

  // Pneus : frictionSlip ≈ coefficient d'adhérence μ (pneu route sur asphalte sec ≈ 1). [estim]
  tyres: { frictionSlip: 1.2, sideStiffness: 1.0, handbrakeSideStiffness: 0.45 },

  // Moteur sans boîte (en attendant l'étape 1.6). 58 ch = 43 kW [fiche], rendement transmission [estim].
  // maxForce ≈ 93 N·m × rapport de 1re × pont / rayon, plafonné par l'adhérence [estim].
  engine: { power: 43000, efficiency: 0.85, maxForce: 4500, reverseForce: 2500, reverseMaxSpeed: 6 },

  // Freins : impulsion max par roue et par pas de 1/60 s (N·s). 35 → ≈ 1 g de décélération. [estim]
  brakes: { perWheel: 35, handbrake: 45, engineBrake: 2 },

  // Direction : angle max des roues (rad), vitesse où l'angle est divisé par 2 (m/s), vitesse de braquage (rad/s). [estim]
  steering: { maxAngle: 0.6, fadeSpeed: 15, rate: 2.5 },

  // Aéro : Cx ≈ 0,35 [estim], surface frontale ≈ 1,95 m² [estim], résistance au roulement [estim].
  // Vérification : ces valeurs donnent ≈ 150 km/h de vitesse max, proche de la fiche (~151 km/h).
  aero: { cd: 0.35, area: 1.95, rollingResistance: 0.012 },
};
