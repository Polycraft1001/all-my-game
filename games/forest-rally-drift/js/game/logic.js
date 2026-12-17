import * as THREE from 'three';
import { NS, LAPS, CPS, ROAD_W, BOOST_T, DIFFS } from '../config.js';
import { G, S, stats, HUDV } from '../state.js';
import { $, fmt, clamp } from '../utils.js';
import { W, pads } from '../world/track.js';
import { updateAudio, boostSfx } from '../audio.js';
import { showMsg } from '../ui/hud.js';
import { say } from './copilot.js';
import { AI, aiProg, racePos } from './ai.js';
import { recordGhost, endLapGhost } from './ghost.js';
import { resetCar, backfire } from './physics.js';
import { NET, netFinish } from '../net/multiplayer.js';

// avancement dans la course (pour savoir qui est devant)
export function myProg() {
  if (NET.finished) return LAPS * NS + 1e5 - NET.raceTime;
  if (G.soloDone) return LAPS * NS + 1e5 - G.myTime;
  return (G.lap - 1) * NS + (G.nextCp === 1 && S.idx > NS / 2 ? S.idx - NS : S.idx);
}

// =====================================================================
//  LOGIQUE DE JEU (appelée une fois par image)
// =====================================================================
export function gameLogic(dt) {
  const T = G.T;
  const speed = Math.hypot(S.vx, S.vz);
  const slip = Math.atan2(Math.abs(S.vR), Math.abs(S.vF));
  const drifting = G.state === 'race' && !S.air && speed > 7 && slip > 0.14 && S.vF > 0;
  if (G.state === 'race' || G.state === 'done') G.raceClock += dt;

  // pads de boost
  for (const P of pads) {
    if (P.cool > 0) P.cool -= dt;
    if (G.state !== 'race' || S.air || P.cool > 0) continue;
    const dx = S.x - P.p.x, dz = S.z - P.p.z;
    if (Math.abs(dx * P.t.x + dz * P.t.z) < P.hl + 0.5 && Math.abs(dx * P.n.x + dz * P.n.z) < P.hw + 0.6) {
      P.cool = 2; S.boost = BOOST_T; boostSfx(); G.shake = Math.max(G.shake, 0.12);
      if (G.msgTimer <= 0) showMsg('BOOST !', 0.7, '#5ad1ff');
    }
  }
  $('speed').style.color = S.boost > 0 ? '#5ad1ff' : '';
  if (S.nitro >= 0.999 && !S.nitroFull) { S.nitroFull = true; if (G.state === 'race' && G.msgTimer <= 0) showMsg('NITRO PLEIN ! [MAJ]', 1.2, '#5ad1ff'); }
  else if (S.nitro < 0.9) S.nitroFull = false;

  // pétarades quand on lâche les gaz à haut régime
  G.popCool -= dt;
  if (G.state === 'race' && S.prevThr > 0.5 && S.thr < 0.1 && speed > 14 && !S.air && G.popCool <= 0) backfire();
  S.prevThr = S.thr;

  // drift : les points s'accumulent puis sont encaissés 0,7 s après la fin du drift
  if (drifting) {
    G.driftTime += dt; G.driftCool = 0.7;
    G.driftPts += speed * slip * dt * 14 * (S.off ? 0.5 : 1);
  } else if (G.driftPts > 0 && !S.air) {
    G.driftCool -= dt;
    if (G.driftCool <= 0) {
      const mult = Math.min(5, 1 + Math.floor(G.driftTime / 2)), gain = Math.round(G.driftPts * mult);
      G.score += gain;
      S.nitro = Math.min(1, S.nitro + gain / 2200);
      stats.drift = Math.max(stats.drift, gain);
      if (gain > 30 && G.msgTimer <= 0) showMsg('+' + gain.toLocaleString('fr-FR') + (gain > 400 ? ' · NITRO ↑' : ''), 1, '#ffe14a');
      G.driftPts = 0; G.driftTime = 0;
    }
  }
  const mult = Math.min(5, 1 + Math.floor(G.driftTime / 2));
  $('drift').style.opacity = G.driftPts > 5 ? 1 : 0;
  $('driftPts').textContent = Math.round(G.driftPts * mult).toLocaleString('fr-FR');
  $('driftMult').textContent = (S.off ? 'HORS PISTE ' : 'DRIFT ') + '×' + mult;
  $('score').textContent = G.score.toLocaleString('fr-FR');

  if (G.state === 'race') {
    G.lapTime += dt;
    recordGhost();
    const near = (a, b) => { const d = Math.abs(a - b); return Math.min(d, NS - d) < 25; };
    if (G.nextCp < CPS.length) { if (near(S.idx, CPS[G.nextCp])) G.nextCp++; }
    else if (near(S.idx, 0) && S.idx < 25) {
      const raced = NET.on || AI.length;
      const isRecord = !G.best || G.lapTime < G.best;
      if (isRecord) { G.best = G.lapTime; localStorage.setItem('frd_best_' + T.id, G.best); showMsg('NOUVEAU RECORD ! ' + fmt(G.lapTime), 2.5, '#5aff7a'); }
      else if (raced && G.lap === LAPS - 1) showMsg('DERNIER TOUR !', 2, '#ff8a3a');
      else showMsg('TOUR ' + G.lap + ' : ' + fmt(G.lapTime), 2);
      endLapGhost(isRecord);
      if (raced && G.lap === LAPS - 1) say('Dernier tour !');
      G.lap++; G.lapTime = 0; G.nextCp = 1;
      $('best').textContent = fmt(G.best);
      if (NET.on && NET.started && G.lap > LAPS && !NET.finished) netFinish();
      else if (!NET.on && AI.length && G.lap > LAPS && !G.soloDone) soloFinish();
    }
    const t = W.tans[S.idx];
    if (speed > 6 && (Math.sin(S.h) * t.x + Math.cos(S.h) * t.z) < -0.4) G.wrongTimer += dt; else G.wrongTimer = 0;
    if (G.wrongTimer > 1.2 && G.msgTimer <= 0) showMsg('MAUVAIS SENS !', 0.6, '#ff4a2a');
    if (S.dist > ROAD_W / 2 + 22 || (speed < 1.5 && S.thr && !S.air)) G.stuckTimer += dt; else G.stuckTimer = 0;
    if (G.stuckTimer > 3) { resetCar(false); G.stuckTimer = 0; showMsg('REPLACÉ SUR LA PISTE', 1.2, '#5ad1ff'); }
  }
  $('lap').textContent = (NET.on || AI.length) ? Math.min(G.lap, LAPS) + ' / ' + LAPS : G.lap;
  $('time').textContent = fmt(G.lapTime);
  if (AI.length) {
    const pos = racePos();
    $('pos').textContent = pos + ' / ' + (AI.length + 1);
    if (G.state === 'race' && pos < G.lastPos && G.raceClock > 4 && G.msgTimer <= 0) showMsg('P' + pos + ' ▲', 0.8, '#5aff7a');
    G.lastPos = pos;
  }

  // boîte de vitesses virtuelle + régime moteur
  const kmh = speed * 3.6, gears = [0, 35, 65, 95, 125, 200];
  if (G.state === 'race') stats.vmax = Math.max(stats.vmax, kmh);
  let gr = 1; while (gr < 5 && kmh > gears[gr]) gr++;
  const rpm = Math.min(1, (kmh - gears[gr - 1]) / (gears[gr] - gears[gr - 1]));
  $('speed').textContent = Math.round(kmh);
  $('gear').textContent = S.air ? 'AIR' : S.vF < -0.5 ? 'R' : gr;
  const eng = S.air && S.thr ? 1 : rpm * 0.8 + gr * 0.08;
  HUDV.rpm += (clamp(S.air && S.thr ? 0.97 : 0.12 + rpm * 0.85 + (S.thr && speed < 3 ? 0.25 : 0), 0, 1) - HUDV.rpm) * Math.min(1, dt * 10);
  HUDV.gear = gr;
  updateAudio(eng, S.thr, drifting || (S.hb && speed > 5 && !S.air) ? Math.min(0.25, slip * 0.3) : 0);
  return { drifting, speed, slip };
}

// =====================================================================
//  FIN DE COURSE en solo (contre les IA) + écran de résultats
// =====================================================================
export function soloFinish() {
  G.soloDone = true; G.myTime = G.raceClock; G.state = 'done';
  const pos = racePos();
  $('resTitle').textContent = pos === 1 ? '🏆 VICTOIRE !' : 'ARRIVÉE · ' + pos + 'e PLACE';
  showMsg(pos === 1 ? '🏆 VICTOIRE !' : 'ARRIVÉE · ' + pos + 'e', 3, pos === 1 ? '#5aff7a' : '#ffcf3a');
  say(pos === 1 ? 'Victoire ! Énorme, champion !' : 'Arrivée. ' + pos + 'e place.');
  G.camMode = 3;
  setTimeout(() => { $('results').style.display = 'block'; renderResults(); }, 1800);
}

export function renderResults() {
  const T = G.T;
  const rows = [{ name: 'TOI', css: '#' + new THREE.Color(T.car).getHexString(), prog: myProg(), time: G.soloDone ? G.myTime : null, me: true }];
  for (const a of AI) rows.push({ name: a.name, css: a.css, prog: aiProg(a), time: a.done ? a.time : null });
  rows.sort((p, q) => q.prog - p.prog);
  const lapOf = p => Math.min(LAPS, Math.floor(Math.max(0, p) / NS) + 1);
  $('resRows').innerHTML = rows.map((r, k) => `<tr class="${r.me ? 'me' : ''}"><td>${k + 1}</td><td><i style="background:${r.css}"></i>${r.name}</td><td>${r.time !== null ? fmt(r.time) : 'tour ' + lapOf(r.prog) + '…'}</td></tr>`).join('');
  $('resStats').innerHTML = `Score <b>${G.score.toLocaleString('fr-FR')}</b> · Meilleur tour <b>${G.best ? fmt(G.best) : '--'}</b><br>Vitesse max <b>${Math.round(stats.vmax)} km/h</b> · Plus long saut <b>${stats.air.toFixed(1)} s</b> · Meilleur drift <b>${stats.drift.toLocaleString('fr-FR')}</b>`;
}

export const diffName = () => DIFFS[G.DIFF].name;
