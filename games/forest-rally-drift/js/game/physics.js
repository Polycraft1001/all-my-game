import { ROAD_W, NS, GRAV, CELL, CAR_R, CAR_OFF } from '../config.js';
import { G, S, inp, stats } from '../state.js';
import { gkey, clamp, rnd } from '../utils.js';
import { W, obsGrid, groundAt, nearestGlobal, nearestLocal } from '../world/track.js';
import { emitDust, emitSparks, lastSkid } from '../fx/particles.js';
import { thud, popSfx } from '../audio.js';
import { showMsg } from '../ui/hud.js';
import { AI } from './ai.js';
import { NET } from '../net/multiplayer.js';

// =====================================================================
//  REPLACER LA VOITURE
// =====================================================================
export function resetCar(full) {
  const [i] = full ? [0] : nearestGlobal(S.x, S.z);
  const p = W.pts[i], t = W.tans[i];
  S.x = p.x - (full ? t.x * 8 : 0); S.z = p.z - (full ? t.z * 8 : 0);
  S.h = Math.atan2(t.x, t.z);
  S.vx = S.vz = S.vy = S.av = S.steer = 0; S.air = false; S.airTime = 0; S.boost = 0;
  S.idx = full ? NS - 5 : i;
  S.y = groundAt(S.x, S.z);
  lastSkid[0] = lastSkid[1] = null;
  if (full) S.nitro = 0.35;
  if (!full) { G.driftPts = 0; G.driftTime = 0; }
  G.camYaw = S.h;
}

// =====================================================================
//  PHYSIQUE (arcade drift + sauts + boosts + nitro + collisions)
// =====================================================================
export function physics(dt) {
  const T = G.T, racing = G.state === 'race';
  // nitro : maintenir MAJ (ou B / X / RB à la manette) tant que la jauge n'est pas vide
  if (racing && inp.nitro && S.nitro > 0.005) { S.boost = Math.max(S.boost, 0.35); S.nitro = Math.max(0, S.nitro - dt * 0.28); S.nitroOn = true; }
  else S.nitroOn = false;
  S.boost = Math.max(0, S.boost - dt);
  const fx = Math.sin(S.h), fz = Math.cos(S.h), rx = -Math.cos(S.h), rz = Math.sin(S.h);
  let vF = S.vx * fx + S.vz * fz, vR = S.vx * rx + S.vz * rz;
  const thr = racing ? inp.thr : 0, brk = racing ? inp.brk : 0, hb = racing && inp.hb;
  const steerT = racing ? inp.steer : 0;
  S.steer += (steerT - S.steer) * Math.min(1, dt * (Math.abs(steerT) < 0.05 ? 10 : 6));
  const off = S.dist > ROAD_W / 2 + 0.6, air = S.air;
  const speed = Math.hypot(S.vx, S.vz);

  if (!air) {
    if (thr) { const top = off ? 38 : 46, k = Math.max(0, 1 - 0.85 * Math.max(vF, 0) / top); vF += (vF < -0.5 ? 30 : 17 * k) * thr * dt; }
    if (S.boost > 0) { const topB = off ? 52 : 64; if (vF < topB) vF += (vF < 0 ? 12 : 30) * dt; }
    if (brk) { if (vF > 0.5) vF -= 32 * brk * dt; else vF = Math.max(vF - 12 * brk * dt, -14); }
    if (hb) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 7 * dt);
    if (!thr && !brk && S.boost <= 0) vF -= Math.sign(vF) * Math.min(Math.abs(vF), (off ? 4 : 2.2) * dt);
    vF -= vF * Math.abs(vF) * (off ? 0.006 : 0.003) * dt;
  } else vF -= vF * Math.abs(vF) * 0.002 * dt;

  const sliding = Math.abs(vR) > 4 && speed > 9;
  let grip = off ? 6.0 : 8.5;
  if (hb) grip = 1.1; else if (sliding) grip = thr ? (off ? 2.6 : 2.0) : 3.8;
  grip *= T.grip;
  const slipA = Math.atan2(Math.abs(vR), Math.abs(vF));
  if (slipA > 0.75) grip += (slipA - 0.75) * 12;
  if (air) grip = 0.15;
  const newVR = vR * Math.exp(-grip * dt), lost = Math.abs(vR - newVR);
  if (!air && vF > 2) vF += lost * (thr ? 0.45 : 0.2);
  vR = newVR;

  const dir = vF >= 0 ? 1 : -1;
  let yawT = S.steer * 2.4 * Math.min(Math.abs(vF) / 7, 1) / (1 + speed / 30) * dir;
  if (hb && speed > 4) yawT *= 1.7;
  if (sliding && thr) yawT *= 1.3;
  if (sliding && Math.abs(S.steer) < 0.3 && vF > 0) yawT -= clamp(vR * 0.06, -1.2, 1.2);
  if (air) yawT = S.steer * 0.8;
  S.av += (yawT - S.av) * Math.min(1, dt * (sliding ? 3.5 : 7));
  S.h += S.av * dt;

  S.vx = fx * vF + rx * vR; S.vz = fz * vF + rz * vR;
  S.x += S.vx * dt; S.z += S.vz * dt;
  Object.assign(S, { vF, vR, thr, hb, off, brk });

  // collisions (arbres, cabanes, bottes, bûches, piquets, barrières, banderoles, spectateurs...)
  const hx = Math.sin(S.h), hz = Math.cos(S.h);
  for (const co of [CAR_OFF, -CAR_OFF]) {
    const px = S.x + hx * co, pz = S.z + hz * co;
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL);
    for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const list = obsGrid.get(gkey(ix, iz)); if (!list) continue;
      for (const o of list) {
        if (S.y > o.y + o.h) continue;
        const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz), minD = CAR_R + o.r;
        if (d >= minD || d <= 0.001) continue;
        const nx = dx / d, nz = dz / d, push = minD - d;
        S.x += nx * push; S.z += nz * push;
        const vn = S.vx * nx + S.vz * nz;
        if (vn >= 0) continue;
        if (o.soft) {
          // petit objet : on rebondit un peu et on frotte, sans perdre le drift
          S.vx -= 1.1 * vn * nx; S.vz -= 1.1 * vn * nz;
          S.vx *= 0.93; S.vz *= 0.93;
          if (-vn > 6) { G.shake = Math.max(G.shake, Math.min(0.35, -vn / 40)); thud(-vn * 0.5); emitSparks(px - nx * CAR_R, S.y + 0.5, pz - nz * CAR_R, 6, -vn); }
        } else {
          // gros obstacle : vrai choc, la voiture pivote selon le point d'impact (avant / arrière)
          S.vx -= 1.5 * vn * nx; S.vz -= 1.5 * vn * nz;
          S.vx *= 0.7; S.vz *= 0.7;
          const hit = Math.min(-vn, 15);
          S.av += (Math.random() - 0.5) * hit * 0.15 + Math.sign(co) * (hx * nz - hz * nx) * hit * 0.12;
          if (-vn > 9) crash(-vn, o.x + nx * o.r, o.z + nz * o.r);
        }
      }
    }
  }

  // collision avec la voiture de l'adversaire (en ligne)
  const gh = NET.ghost;
  if (gh && gh.visible && NET.conn && Math.abs(gh.position.y - S.y) < 2) {
    const dx = S.x - gh.position.x, dz = S.z - gh.position.z, d = Math.hypot(dx, dz), minD = 2.6;
    if (d < minD && d > 0.001) {
      const nx = dx / d, nz = dz / d;
      S.x += nx * (minD - d) * 0.5; S.z += nz * (minD - d) * 0.5; // chacun recule de la moitié
      const ovx = NET.snap ? NET.snap.vx : 0, ovz = NET.snap ? NET.snap.vz : 0;
      const vn = (S.vx - ovx) * nx + (S.vz - ovz) * nz;
      if (vn < 0) {
        S.vx -= 0.8 * vn * nx; S.vz -= 0.8 * vn * nz;
        S.av += (Math.random() - 0.5) * Math.min(-vn, 12) * 0.15;
        if (-vn > 5) { G.shake = Math.max(G.shake, Math.min(0.6, -vn / 25)); thud(-vn); emitSparks(S.x - nx * 1.3, S.y + 0.6, S.z - nz * 1.3, 12, -vn); }
      }
    }
  }

  // collision avec les pilotes IA : on se touche, on se pousse, ça frotte !
  for (const a of AI) {
    if (Math.abs(a.y - S.y) > 2) continue;
    const dx = S.x - a.x, dz = S.z - a.z, d = Math.hypot(dx, dz), minD = 2.6;
    if (d >= minD || d < 0.001) continue;
    const nx = dx / d, nz = dz / d, push = minD - d;
    S.x += nx * push * 0.6; S.z += nz * push * 0.6;
    a.lat = clamp(a.lat - (nx * a.nx + nz * a.nz) * push * 0.4, -6, 6);
    const vn = (S.vx - a.vx) * nx + (S.vz - a.vz) * nz;
    if (vn < 0) {
      S.vx -= 0.8 * vn * nx; S.vz -= 0.8 * vn * nz;
      a.v *= 0.97;
      S.av += (Math.random() - 0.5) * Math.min(-vn, 12) * 0.15;
      if (-vn > 5) { G.shake = Math.max(G.shake, Math.min(0.6, -vn / 25)); thud(-vn); emitSparks(S.x - nx * 1.3, S.y + 0.6, S.z - nz * 1.3, 14, -vn); }
    }
  }

  const Rw = Math.hypot(S.x, S.z);
  if (Rw > 600) { S.x *= 600 / Rw; S.z *= 600 / Rw; S.vx *= 0.5; S.vz *= 0.5; }

  const [i, d] = nearestLocal(S.x, S.z, S.idx);
  S.idx = i; S.dist = d;

  // vertical : gravité, décollage, atterrissage
  const g = groundAt(S.x, S.z);
  if (S.air) {
    S.vy -= GRAV * dt; S.y += S.vy * dt; S.airTime += dt;
    if (S.y <= g) land(g);
  } else {
    const ball = S.y + S.vy * dt - 0.5 * GRAV * dt * dt;
    if ((g < ball - 0.04 && speed > 6) || g < S.y - 0.5) { S.air = true; S.airTime = 0; S.y = ball; S.vy -= GRAV * dt; }
    else { S.vy = clamp((g - S.y) / dt, -15, 18); S.y = g; }
  }
}

function land(g) {
  const T = G.T, impact = -S.vy, speed = Math.hypot(S.vx, S.vz);
  S.y = g; S.vy = 0; S.air = false;
  if (S.airTime > 0.45 && G.state === 'race') {
    const bonus = Math.round(S.airTime * speed * 25);
    G.score += bonus;
    S.nitro = Math.min(1, S.nitro + S.airTime * 0.15);
    stats.air = Math.max(stats.air, S.airTime);
    showMsg(`SAUT ${S.airTime.toFixed(1)}s ! +${bonus.toLocaleString('fr-FR')}`, 1.3, '#5ad1ff');
  }
  if (impact > 7) {
    G.shake = Math.min(0.8, impact / 30); thud(impact);
    for (let k = 0; k < 14; k++) emitDust(S.x + rnd(-1.5, 1.5), g, S.z + rnd(-2, 2), 1, T.dust);
    if (impact > 11) emitSparks(S.x, g + 0.3, S.z, 10, impact);
    S.vx *= 0.96; S.vz *= 0.96;
  }
  S.airTime = 0;
}

function crash(force, x, z) {
  G.shake = Math.min(1, force / 20);
  if (x !== undefined) {
    for (let k = 0; k < 10; k++) emitDust(x, groundAt(x, z), z, 1, G.T.dust);
    emitSparks(x, groundAt(x, z) + 0.6, z, 18, force);
  }
  if (G.driftPts > 0) showMsg('CRASH ! Drift perdu', 1.2, '#ff4a2a');
  G.driftPts = 0; G.driftTime = 0;
  thud(force);
}

export function backfire() { G.popT = 0.4; G.popCool = 0.8; popSfx(); }
