import * as THREE from 'three';
import { NS } from '../config.js';
import { G, S } from '../state.js';
import { clamp } from '../utils.js';
import { camera } from '../core/renderer.js';
import { W, SUN_OFF, tvCams, groundAt, terrainH } from '../world/track.js';
import { car, body, wheels, carFx } from '../car/car.js';
import { emitDust, addSkid, lastSkid, updateParticles, updateSparks } from '../fx/particles.js';

// =====================================================================
//  VISUELS : carrosserie, roues, flamme, poussière, traces, caméra
// =====================================================================
const tmpV = new THREE.Vector3(), lookV = new THREE.Vector3();

export function visuals(dt, info) {
  const T = G.T;
  const fx = Math.sin(S.h), fz = Math.cos(S.h), lx = Math.cos(S.h), lz = -Math.sin(S.h);
  const bk = Math.min(1, S.boost / 0.4); // intensité visuelle du boost
  if (!S.air) {
    const hF = groundAt(S.x + fx * 1.6, S.z + fz * 1.6), hB = groundAt(S.x - fx * 1.6, S.z - fz * 1.6);
    const hL = groundAt(S.x + lx, S.z + lz), hR = groundAt(S.x - lx, S.z - lz);
    S.pitch += (Math.atan2(hB - hF, 3.2) - S.pitch) * Math.min(1, dt * 12);
    S.roll += (Math.atan2(hL - hR, 2) - S.roll) * Math.min(1, dt * 10);
  } else {
    S.pitch += (-Math.atan2(S.vy, Math.max(info.speed, 5)) * 0.8 - S.pitch) * Math.min(1, dt * 3);
    S.roll *= 1 - Math.min(1, dt * 2);
  }
  car.position.set(S.x, S.y, S.z);
  car.rotation.set(S.pitch, S.h, S.roll, 'YXZ');
  const bounce = S.off && !S.air ? Math.sin(performance.now() * 0.03) * 0.03 * Math.min(info.speed / 20, 1) : 0;
  body.rotation.z += (clamp(S.vR * 0.012, -0.09, 0.09) - body.rotation.z) * Math.min(1, dt * 6);
  body.rotation.x += ((S.thr || bk > 0 ? -0.025 - bk * 0.02 : 0) + (S.brk && S.vF > 1 ? 0.04 : 0) - body.rotation.x) * Math.min(1, dt * 5);
  body.position.y = bounce + (S.air ? 0.08 : 0);
  for (const w of wheels) {
    if (w.front) w.pivot.rotation.y = S.steer * 0.5;
    w.spin.rotation.x += (S.hb && !w.front && !S.air ? 0 : S.vF) * dt / 0.4;
    w.pivot.position.y = S.air ? 0.28 : 0.4; // suspension détendue en l'air
  }

  // flamme + traînée bleue pendant le boost / nitro
  const flame = carFx.flame, pop = carFx.pop;
  if (flame) { flame.visible = bk > 0.02; flame.scale.set(1 + (S.nitroOn ? 0.6 : 0), 1 + (S.nitroOn ? 0.6 : 0), bk * (0.7 + Math.random() * 0.6) * (S.nitroOn ? 1.6 : 1)); }
  if (bk > 0.02 && Math.random() < (S.nitroOn ? 0.9 : 0.5)) emitDust(S.x - fx * 2.4, S.y, S.z - fz * 2.4, 0.4, 0x5ad1ff);
  // pétarades
  if (pop) {
    if (G.popT > 0) { G.popT -= dt; pop.visible = Math.random() < 0.5; const s = 0.7 + Math.random() * 0.8; pop.scale.set(s, s, s); }
    else pop.visible = false;
  }

  if (!S.air) {
    const emitting = info.drifting || (S.hb && info.speed > 5) || (S.off && info.speed > 6) || (S.thr && info.speed < 8 && info.speed > 0.5);
    [-1, 1].forEach((sd, k) => {
      const wx = S.x - fx * 1.35 + lx * 0.92 * sd, wz = S.z - fz * 1.35 + lz * 0.92 * sd, wy = groundAt(wx, wz);
      if (emitting && Math.random() < 0.85) emitDust(wx, wy, wz, Math.min(1, info.slip * 1.5 + (S.off ? 0.5 : 0)), T.dust);
      if (info.drifting || (S.hb && info.speed > 4)) {
 const pt = new THREE.Vector3(wx, wy + 0.04, wz);
        if (lastSkid[k] && lastSkid[k].distanceToSquared(pt) > 0.25) { addSkid(lastSkid[k], pt); lastSkid[k] = pt; }
        else if (!lastSkid[k]) lastSkid[k] = pt;
      } else lastSkid[k] = null;
    });
  } else lastSkid[0] = lastSkid[1] = null;
  updateParticles(dt);
  updateSparks(dt);

  // --- caméra ---
  const velYaw = info.speed > 3 ? Math.atan2(S.vx, S.vz) : S.h;
  let targetYaw = S.h;
  if (info.speed > 3 && S.vF > 0) { let d = velYaw - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); targetYaw = S.h + d * 0.55; }
  let dy = targetYaw - G.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  G.camYaw += dy * Math.min(1, dt * 4);
  let tvFov = 0;
  if (G.state === 'countdown' || G.state === 'waiting') {
    // intro cinématique : la caméra tourne autour de la voiture et finit derrière elle au GO
    const t = G.state === 'countdown' ? Math.max(0, G.countdown) : 3 + Math.sin(G.elapsed * 0.3) * 2;
    const a = S.h + Math.PI + t * 1.05, r = 8.5 + t * 0.7;
    camera.position.set(S.x - Math.sin(a) * r, S.y + 2.6 + t * 0.55, S.z - Math.cos(a) * r);
    camera.position.y = Math.max(camera.position.y, terrainH(camera.position.x, camera.position.z) + 1.2);
    lookV.set(S.x, S.y + 1.1, S.z);
    G.camYaw = S.h;
  } else if (G.camMode === 3 && tvCams.length) {
    // caméra TV : posée au bord de la piste, elle suit la voiture au zoom
    let bc = tvCams[0], br = 1e9;
    for (const c of tvCams) { const r = (c.i - S.idx + NS + 45) % NS; if (r < br) { br = r; bc = c; } }
    camera.position.set(bc.x, bc.y, bc.z);
    lookV.set(S.x, S.y + 0.9, S.z);
    const dist = Math.hypot(S.x - bc.x, S.y - bc.y, S.z - bc.z);
    tvFov = clamp(2 * Math.atan(7 / Math.max(dist, 1)) * 180 / Math.PI, 10, 60);
  } else if (G.camMode === 2) {
    camera.position.set(S.x + fx * 0.2, S.y + 1.5, S.z + fz * 0.2);
    lookV.set(S.x + fx * 20, S.y + 1.2 - Math.sin(S.pitch) * 20, S.z + fz * 20);
  } else {
    const cfg = [[8.5, 3.2, 1.3], [15, 6.5, 1.0]][G.camMode] || [8.5, 3.2, 1.3];
    tmpV.set(S.x - Math.sin(G.camYaw) * cfg[0], S.y + cfg[1], S.z - Math.cos(G.camYaw) * cfg[0]);
    tmpV.y = Math.max(tmpV.y, terrainH(tmpV.x, tmpV.z) + 1.2);
    camera.position.lerp(tmpV, 1 - Math.exp(-dt * 9));
    lookV.set(S.x + fx * 2.5, S.y + cfg[2], S.z + fz * 2.5);
  }
  if (G.shake > 0) { camera.position.x += (Math.random() - 0.5) * G.shake; camera.position.y += (Math.random() - 0.5) * G.shake; G.shake = Math.max(0, G.shake - dt * 2); }
  if (S.nitroOn) { camera.position.x += (Math.random() - 0.5) * 0.05; camera.position.y += (Math.random() - 0.5) * 0.05; }
  camera.lookAt(lookV);
  if (tvFov) camera.fov = tvFov;
  else {
    const fov = 62 + Math.min(info.speed, 45) * 0.35 + (S.air ? 4 : 0) + bk * 9 + (S.nitroOn ? 5 : 0);
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
  }
  camera.updateProjectionMatrix();

  // le soleil (et sa zone d'ombres) suit la voiture
  W.sun.position.set(S.x + SUN_OFF.x, S.y + SUN_OFF.y, S.z + SUN_OFF.z);
  W.sun.target.position.set(S.x, S.y, S.z);
}
