import * as THREE from 'three';
import { NS, GRAV, LAPS, AI_DEF, DIFFS } from '../config.js';
import { G, S } from '../state.js';
import { clamp, rnd } from '../utils.js';
import { camera } from '../core/renderer.js';
import { W, groundAt, turnAt } from '../world/track.js';
import { emitDust, addSkid } from '../fx/particles.js';
import { cloneCar } from '../car/car.js';
import { showMsg } from '../ui/hud.js';
import { myProg } from './logic.js';
import { NET } from '../net/multiplayer.js';

// =====================================================================
//  PILOTES IA (mode Course)
//  Chaque IA suit la ligne du circuit (distance d + décalage latéral lat),
//  anticipe les virages, coupe à l'intérieur, évite les autres et drifte.
// =====================================================================
export const AI = [];

export function buildAI() {
  if (NET.on || G.MODE !== 'course') return;
  for (const D of AI_DEF) {
    const css = '#' + new THREE.Color(D.color).getHexString();
    const { g, wheels: ws } = cloneCar(D.color, D.name, 'rgba(0,0,0,.6)', css);
    g.visible = true;
    const a = Object.assign({}, D, { css, g, ws, v: 0, x: 0, y: 0, z: 0, h: 0, vy: 0, vx: 0, vz: 0, air: false, slide: 0, pitch: 0, done: false, time: 0, nx: 0, nz: 0, idx: 0, lastSkid: [null, null], wob: Math.random() * 6.28 });
    AI.push(a);
    placeAI(a, 0);
  }
}

export const aiProg = a => a.done ? LAPS * NS + 1e5 - a.time : a.d / W.avgSp;
export function racePos() { const me = myProg(); return 1 + AI.filter(a => aiProg(a) > me).length; }

function aiPose(a) {
  const pts = W.pts, u = a.d / W.avgSp, i0 = Math.floor(u), f = u - i0, i = ((i0 % NS) + NS) % NS, j = (i + 1) % NS;
  const t = W.tans[i];
  a.idx = i; a.nx = -t.z; a.nz = t.x;
  const cx = pts[i].x + (pts[j].x - pts[i].x) * f, cz = pts[i].z + (pts[j].z - pts[i].z) * f;
  return [cx + a.nx * a.lat, cz + a.nz * a.lat, Math.atan2(t.x, t.z)];
}

function placeAI(a, dt, turn = 0, latVel = 0) {
  const T = G.T, [x, z, yaw] = aiPose(a);
  if (dt > 0) { a.vx = (x - a.x) / dt; a.vz = (z - a.z) / dt; }
  a.x = x; a.z = z;
  const g = groundAt(x, z);
  if (dt <= 0) { a.y = g; a.vy = 0; }
  else if (a.air) {
    a.vy -= GRAV * dt; a.y += a.vy * dt;
    if (a.y <= g) {
      if (a.vy < -7) for (let k = 0; k < 8; k++) emitDust(x + rnd(-1.5, 1.5), g, z + rnd(-2, 2), 1, T.dust);
      a.y = g; a.vy = 0; a.air = false;
    }
  } else {
    const ball = a.y + a.vy * dt - 0.5 * GRAV * dt * dt;
    if (g < ball - 0.04 && a.v > 6) { a.air = true; a.y = ball; a.vy -= GRAV * dt; }
    else { a.vy = clamp((g - a.y) / dt, -15, 18); a.y = g; }
  }
  // l'IA drifte dans les virages : le nez pointe vers l'intérieur
  const slideT = a.air ? a.slide : clamp(-turn * 0.9 * Math.min(1, a.v / 22), -0.55, 0.55);
  a.slide += (slideT - a.slide) * Math.min(1, (dt || 1) * 3);
  a.h = yaw + a.slide - (a.v > 3 ? clamp(latVel / a.v, -0.3, 0.3) : 0);
  const fx = Math.sin(a.h), fz = Math.cos(a.h);
  if (!a.air) { const hF = groundAt(x + fx * 1.6, z + fz * 1.6), hB = groundAt(x - fx * 1.6, z - fz * 1.6); a.pitch += (Math.atan2(hB - hF, 3.2) - a.pitch) * Math.min(1, (dt || 1) * 10); }
  else a.pitch += (-Math.atan2(a.vy, Math.max(a.v, 5)) * 0.8 - a.pitch) * Math.min(1, dt * 3);
  a.g.position.set(x, a.y, z);
  a.g.rotation.set(a.pitch, a.h, 0, 'YXZ');
  for (const w of a.ws) {
    if (w.front) w.pivot.rotation.y = clamp(-turn * 1.4, -0.5, 0.5) - a.slide * 0.6;
    w.spin.rotation.x += a.v * dt / 0.4;
  }
  // poussière + traces de pneus de l'IA
  if (dt > 0 && !a.air && Math.abs(a.slide) > 0.12 && a.v > 8) {
    const near = (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < 90 * 90;
    const lx = Math.cos(a.h), lz = -Math.sin(a.h);
    [-1, 1].forEach((sd, k) => {
      const wx = x - fx * 1.35 + lx * 0.92 * sd, wz = z - fz * 1.35 + lz * 0.92 * sd;
      if (near && Math.random() < 0.35) emitDust(wx, a.y, wz, Math.min(1, Math.abs(a.slide) * 1.5), T.dust);
      const pt = new THREE.Vector3(wx, a.y + 0.04, wz);
      if (a.lastSkid[k] && a.lastSkid[k].distanceToSquared(pt) > 0.36) { addSkid(a.lastSkid[k], pt); a.lastSkid[k] = pt; }
      else if (!a.lastSkid[k]) a.lastSkid[k] = pt;
    });
  } else a.lastSkid[0] = a.lastSkid[1] = null;
}

export function updateAI(dt) {
  if (!AI.length || dt <= 0) return;
  const T = G.T, avgSp = W.avgSp;
  const go = G.state === 'race' || G.state === 'done';
  const myP = myProg(), L = NS * avgSp;
  const pp = W.pts[S.idx], pt = W.tans[S.idx], pLat = (S.x - pp.x) * -pt.z + (S.z - pp.z) * pt.x;
  const pSpeed = Math.hypot(S.vx, S.vz);
  for (const a of AI) {
    const i0 = ((Math.floor(a.d / avgSp) % NS) + NS) % NS;
    // rubber band : l'IA en tête ralentit un peu, celle derrière accélère (course serrée)
    const rubber = G.soloDone ? 0 : clamp((a.d / avgSp - myP) * avgSp / 500, -0.08, 0.07);
    const k = a.skill * DIFFS[G.DIFF].k * (1 - rubber) * (a.done ? 0.6 : 1);
    // vitesse cible : on anticipe les virages à venir (freinage ~20 m/s²)
    let vt = 40 * k;
    for (let s = 0; s <= 90; s += 9) {
      const ang = Math.abs(turnAt((i0 + Math.round(s / avgSp)) % NS, 10));
      const vc = Math.sqrt(430 * T.grip / Math.max(ang, 0.02)) * k;
      vt = Math.min(vt, Math.sqrt(vc * vc + 40 * s));
    }
    if (!go) vt = 0;
    // trajectoire : corde à l'intérieur des virages + légère variation
    const turnA = turnAt((i0 + Math.round(18 / avgSp)) % NS, 12);
    let latT = clamp(turnA * 4, -4.5, 4.5) + Math.sin(G.elapsed * 0.3 + a.wob) * 1.2;
    // évitement du joueur et des autres IA devant
    const dP = (myP - a.d / avgSp) * avgSp;
    if (go && dP > -2 && dP < 14 && Math.abs(pLat - a.lat) < 3.2) {
      latT = pLat + (a.lat >= pLat ? 3.8 : -3.8);
      if (dP > 0 && dP < 6) vt = Math.min(vt, pSpeed + 1);
    }
    for (const b of AI) {
      if (b === a) continue;
      const dB = b.d - a.d;
      if (dB > 0 && dB < 10 && Math.abs(b.lat - a.lat) < 3) { latT = b.lat + (a.lat >= b.lat ? 3.6 : -3.6); if (dB < 5) vt = Math.min(vt, b.v); }
    }
    latT = clamp(latT, -5.4, 5.4);
    if (!a.air) { if (a.v < vt) a.v += Math.min(vt - a.v, Math.max(3, 13 - a.v * 0.15) * dt); else a.v -= Math.min(a.v - vt, 22 * dt); }
    const lat0 = a.lat;
    a.lat += (latT - a.lat) * Math.min(1, dt * 1.4);
    a.d += a.v * dt;
    if (!a.done && a.d >= LAPS * L && go) { a.done = true; a.time = G.raceClock; if (!G.soloDone && G.msgTimer <= 0) showMsg(a.name + ' A FINI !', 1.5, a.css); }
    placeAI(a, dt, turnA, (a.lat - lat0) / dt);
  }
}
