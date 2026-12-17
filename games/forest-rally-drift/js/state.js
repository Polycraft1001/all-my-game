import { QUALITIES, DIFFS } from './config.js';

// =====================================================================
//  ÉTAT PARTAGÉ entre les modules
//  (un module ES ne peut pas réassigner la variable d'un autre module :
//   tout ce qui change pendant la partie vit donc dans ces objets)
// =====================================================================
let qk = localStorage.getItem('frd_q') || 'moyenne'; if (!QUALITIES[qk]) qk = 'moyenne';
let diff = localStorage.getItem('frd_diff') || 'normal'; if (!DIFFS[diff]) diff = 'normal';

export const G = {
  // options du menu
  QK: qk, Q: QUALITIES[qk],
  NIGHT: localStorage.getItem('frd_night') === '1',
  MODE: localStorage.getItem('frd_mode') === 'libre' ? 'libre' : 'course',
  DIFF: diff,
  copilot: localStorage.getItem('frd_cop') !== '0',
  muted: false,
  // circuit courant (null tant qu'on est au menu)
  T: null, curTrack: 0,
  // déroulement
  state: 'menu', countdown: 0, lastCd: 4, camMode: 0, elapsed: 0,
  lap: 1, lapTime: 0, best: 0, nextCp: 1,
  raceClock: 0, myTime: 0, soloDone: false, lastPos: 99,
  // score / drift
  score: 0, driftPts: 0, driftTime: 0, driftCool: 0,
  // effets / minuteries
  shake: 0, camYaw: 0, wrongTimer: 0, stuckTimer: 0, msgTimer: 0, noteT: 0,
  resT: 0, popT: 0, popCool: 0, lightsT: 0,
  // résolution de rendu courante
  prCur: 1
};

// voiture du joueur
export const S = {
  x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, av: 0, steer: 0, idx: 0, dist: 0, vF: 0, vR: 0,
  thr: 0, brk: 0, hb: false, off: false, air: false, airTime: 0, pitch: 0, roll: 0,
  boost: 0, nitro: 0, nitroOn: false, nitroFull: false, prevThr: 0
};

export const stats = { vmax: 0, air: 0, drift: 0 };
export const HUDV = { rpm: 0, gear: 1 };
// commandes lues une fois par image (clavier + manette)
export const inp = { thr: 0, brk: 0, steer: 0, hb: false, nitro: false };
