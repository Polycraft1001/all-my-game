import * as THREE from 'three';
import { ROAD_W, NS, WATER_Y } from '../config.js';
import { G, S } from '../state.js';
import { scene } from '../core/renderer.js';
import { HD } from '../core/assets.js';
import { makeTex, addWind, strawTex, woodTex, bannerTex } from '../core/textures.js';
import { R, rnd, UP, _m, _q, _p, _s, _c } from '../utils.js';
import { W, jumps, clearPts, spectators, terrainH, trackDist, turnAt, inZone, isClear, addObstacle, side } from './track.js';
import { AI } from '../game/ai.js';

// =====================================================================
//  SPECTATEURS + BARRIÈRES (départ et tremplins)
// =====================================================================
export function buildCrowds() {
  const T = G.T, tans = W.tans, fencePts = [];
  const zone = (i0, i1) => {
    for (const s of [-1, 1]) {
      let last = null;
      for (let i = i0; i <= i1; i++) {
        const k = (i + NS) % NS;
        if (i % 2 === 0) {
          const [x, z] = side(k, s, ROAD_W / 2 + 4.5);
          if (trackDist(x, z) > ROAD_W / 2 + 3) {
            const pt = { x, z, y: terrainH(x, z) };
            fencePts.push([last, pt]);
            // barrière solide : piquet + point intermédiaire (on ne traverse plus la rubalise)
            addObstacle(x, z, 0.15, 1.1, true);
            if (last) addObstacle((last.x + x) / 2, (last.z + z) / 2, 0.6, 1.1, true);
            last = pt;
          } else last = null;
        }
        if (R() < 0.8) {
          const [x, z] = side(k, s, ROAD_W / 2 + rnd(6.5, 11));
          if (trackDist(x, z) < ROAD_W / 2 + 5.5 || (T.lake && terrainH(x, z) < WATER_Y + 0.5)) continue;
          const t = tans[k];
          spectators.push({ x, z, y: terrainH(x, z), yaw: Math.atan2(t.z * s, -t.x * s), ph: rnd(0, 6.28) });
          clearPts.push({ x, z, r: 3 });
          addObstacle(x, z, 0.45, 2, true);
        }
      }
    }
  };
  zone(-18, 18);
  for (const J of jumps) zone(J.i - 4, J.i + Math.round((J.L + 45) / W.avgSp));

  // spectateurs (instanciés + animés)
  const N = spectators.length;
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.3, 0.95, 8).translate(0, 0.95, 0), new THREE.MeshStandardMaterial({ color: 0xffffff }), N);
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.5, 0.25).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ color: 0x23262e }), N);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 1.62, 0), new THREE.MeshStandardMaterial({ color: 0xffffff }), N);
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.12, 0.12).translate(0, 1.95, 0), new THREE.MeshStandardMaterial({ color: 0xffffff }), N);
  const jackets = [0xe63946, 0xf1c40f, 0x2e86de, 0x27ae60, 0xff7f11, 0x8e44ad, 0xffffff, 0x222222];
  const skins = [0xf1c27d, 0xe0ac69, 0x8d5524, 0xc68642, 0xffdbac];
  spectators.forEach((sp, i) => {
    _c.set(jackets[Math.floor(R() * jackets.length)]); body.setColorAt(i, _c); arms.setColorAt(i, _c);
    _c.set(skins[Math.floor(R() * skins.length)]); head.setColorAt(i, _c);
    sp.s = rnd(0.9, 1.1); sp.arms = R() < 0.5;
  });
  W.specMeshes = [body, legs, head, arms];
  for (const m of W.specMeshes) { m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  updateCrowd(0);

  // barrières (piquets + rubalise rouge/blanche)
  const segs = fencePts.filter(f => f[0]);
  const fp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5).translate(0, 0.55, 0), new THREE.MeshStandardMaterial({ color: 0xdddddd }), Math.max(1, fencePts.length));
  fencePts.forEach(([, p], i) => { _m.makeTranslation(p.x, p.y, p.z); fp.setMatrixAt(i, _m); });
  fp.count = fencePts.length;
  const tape = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.12, 1).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }), Math.max(1, segs.length));
  const rx = new THREE.Matrix4();
  segs.forEach(([a, b], i) => {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    _q.setFromAxisAngle(UP, Math.atan2(dx, dz));
    _m.compose(_p.set(a.x, a.y + 0.95, a.z), _q, _s.set(1, 1, len));
    _m.multiply(rx.makeRotationX(Math.atan2(-(b.y - a.y), len)));
    tape.setMatrixAt(i, _m); tape.setColorAt(i, _c.set(i % 2 ? 0xff2020 : 0xffffff));
  });
  tape.count = segs.length;
  scene.add(fp, tape);
}

// les spectateurs sautent et lèvent les bras quand une voiture passe
export function updateCrowd(t) {
  if (!W.specMeshes.length) return;
  const [body, legs, head, arms] = W.specMeshes;
  spectators.forEach((sp, i) => {
    let near = (sp.x - S.x) ** 2 + (sp.z - S.z) ** 2 < 75 * 75;
    if (!near) for (const a of AI) if ((sp.x - a.x) ** 2 + (sp.z - a.z) ** 2 < 40 * 40) { near = true; break; }
    const b = near ? Math.max(0, Math.sin(t * 9 + sp.ph)) * 0.35 : Math.max(0, Math.sin(t * 2 + sp.ph)) * 0.03;
    _q.setFromAxisAngle(UP, sp.yaw);
    _m.compose(_p.set(sp.x, sp.y + b, sp.z), _q, _s.set(sp.s, sp.s, sp.s));
    body.setMatrixAt(i, _m); legs.setMatrixAt(i, _m); head.setMatrixAt(i, _m);
    if (near || sp.arms) arms.setMatrixAt(i, _m); else { _s.set(0, 0, 0); _m.compose(_p, _q, _s); arms.setMatrixAt(i, _m); }
  });
  for (const m of W.specMeshes) m.instanceMatrix.needsUpdate = true;
}

// =====================================================================
//  DÉCOR : bottes de paille, bûches, cabanes, banderoles, rochers, buissons, herbes
// =====================================================================
export function buildDecor() {
  const T = G.T, Q = G.Q, tans = W.tans;
  // --- bottes de paille dans les virages serrés (côté extérieur)
  const bales = [];
  for (let i = 0; i < NS; i += 3) {
    if (inZone(i)) continue;
    const turn = turnAt(i, 8); if (Math.abs(turn) < 0.32) continue;
    const s = turn < 0 ? 1 : -1;
    const [x, z] = side(i, s, ROAD_W / 2 + 1.8);
    if (trackDist(x, z) < ROAD_W / 2 + 1.2) continue;
    bales.push([x, z]); addObstacle(x, z, 0.85, 1.3); clearPts.push({ x, z, r: 2.5 });
  }
  const baleM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 14).translate(0, 0.6, 0), new THREE.MeshStandardMaterial({ map: strawTex, roughness: 1 }), Math.max(1, bales.length));
  bales.forEach(([x, z], i) => { _q.setFromAxisAngle(UP, R() * 6); _m.compose(_p.set(x, terrainH(x, z), z), _q, _s.set(1, 1, 1)); baleM.setMatrixAt(i, _m); });
  baleM.count = bales.length; baleM.castShadow = baleM.receiveShadow = true; scene.add(baleM);

  // --- tas de bûches
  const logs = [];
  for (let k = 0; k < 60 && logs.length < 16 * 3; k++) {
    const i = Math.floor(R() * NS); if (inZone(i)) continue;
    const s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + rnd(4.5, 9));
    if (trackDist(x, z) < ROAD_W / 2 + 3.5 || !isClear(x, z)) continue;
    const t = tans[i], nx = -t.z, nz = t.x, y = terrainH(x, z), yaw = Math.atan2(t.x, t.z);
    for (const [o, h] of [[-0.36, 0.35], [0.36, 0.35], [0, 0.95]]) logs.push([x + nx * o, y + h, z + nz * o, yaw]);
    addObstacle(x, z, 2.2, 1.4); clearPts.push({ x, z, r: 4 });
  }
  const logM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 4, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 1 }), Math.max(1, logs.length));
  logs.forEach(([x, y, z, yaw], i) => { _q.setFromAxisAngle(UP, yaw); _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, rnd(0.85, 1.1))); logM.setMatrixAt(i, _m); });
  logM.count = logs.length; logM.castShadow = logM.receiveShadow = true; scene.add(logM);

  // --- cabanes en bois
  const plankMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: T.roof, roughness: 0.8 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffa040, emissiveIntensity: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10 });
  const chimMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
  const roofShape = new THREE.Shape(); roofShape.moveTo(-4.3, 0); roofShape.lineTo(4.3, 0); roofShape.lineTo(0, 2.8); roofShape.closePath();
  const roofG = new THREE.ExtrudeGeometry(roofShape, { depth: 7.8, bevelEnabled: false }).translate(0, 0, -3.9);
  let cabins = 0;
  for (let k = 0; k < 80 && cabins < 7; k++) {
    const i = Math.floor(R() * NS); if (inZone(i)) continue;
    const s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + rnd(18, 45));
    if (trackDist(x, z) < ROAD_W / 2 + 12 || !isClear(x, z) || (T.lake && terrainH(x, z) < WATER_Y + 1.5) || Math.hypot(x, z) > 600) continue;
    const t = tans[i], grp = new THREE.Group();
    const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
    add(new THREE.BoxGeometry(7.4, 3.4, 7), plankMat, 0, 1.7, 0);
    add(roofG, roofMat, 0, 3.4, 0);
    add(new THREE.BoxGeometry(0.8, 2.2, 0.8), chimMat, 2, 5, 1.5);
    add(new THREE.BoxGeometry(1.2, 2.2, 0.1), darkMat, 0, 1.1, 3.52);
    add(new THREE.BoxGeometry(1.1, 0.9, 0.1), winMat, -2.3, 2, 3.52);
    add(new THREE.BoxGeometry(1.1, 0.9, 0.1), winMat, 2.3, 2, 3.52);
    add(new THREE.BoxGeometry(0.1, 0.9, 1.1), winMat, 3.72, 2, 0);
    grp.position.set(x, terrainH(x, z) - 0.3, z);
    grp.rotation.y = Math.atan2(t.z * s, -t.x * s); // façade vers la piste
    scene.add(grp);
    addObstacle(x, z, 5, 6); clearPts.push({ x, z, r: 9 });
    cabins++;
  }

  // --- banderoles sponsors
  const bTex = [bannerTex('FOREST RALLY', '#ff5a2a', '#fff'), bannerTex('DRIFT ZONE', '#111', '#ffcf3a'), bannerTex('FULL GAZ !', '#1a56d6', '#fff')];
  const bMats = bTex.map(t => new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, emissive: 0x111111 }));
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  let banners = 0;
  for (let k = 0; k < 60 && banners < 12; k++) {
    const i = Math.floor(R() * NS); if (inZone(i)) continue;
    const s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + 3);
    if (trackDist(x, z) < ROAD_W / 2 + 2.2 || !isClear(x, z)) continue;
    const t = tans[i], y = terrainH(x, z), yaw = Math.atan2(t.z * s, -t.x * s);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), bMats[banners % 3]);
    b.position.set(x, y + 1.6, z); b.rotation.y = yaw; b.castShadow = true; scene.add(b);
    for (const o of [-2.9, 2.9]) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), poleMat);
      pl.position.set(x + Math.cos(yaw) * o, y + 1.2, z - Math.sin(yaw) * o); scene.add(pl);
    }
    // collision sur toute la largeur de la banderole
    for (const o of [-2.9, -1.45, 0, 1.45, 2.9]) addObstacle(x + Math.cos(yaw) * o, z - Math.sin(yaw) * o, 0.7, 2.4, true);
    clearPts.push({ x, z, r: 5 });
    banners++;
  }

  // --- rochers
  const rockMat = HD.rock
    ? new THREE.MeshStandardMaterial({ map: HD.rock.map, normalMap: HD.rock.normalMap || null, roughnessMap: HD.rock.roughnessMap || null, color: T.ice ? 0xc8ccd4 : 0xb0aca4, roughness: 1 })
    : new THREE.MeshStandardMaterial({ color: 0x80807a, roughness: 1, flatShading: true });
  const RN = 300, rocks = new THREE.InstancedMesh(HD.rock ? new THREE.DodecahedronGeometry(1, 1) : new THREE.DodecahedronGeometry(1, 0), rockMat, RN);
  const eu = new THREE.Euler();
  let n = 0;
  for (let k = 0; k < RN * 3 && n < RN; k++) {
    const i = Math.floor(R() * NS), s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + rnd(2.5, 35));
    if (trackDist(x, z) < ROAD_W / 2 + 2) continue;
    const sc = rnd(0.3, 1.3);
    _q.setFromEuler(eu.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)));
    _m.compose(_p.set(x, terrainH(x, z), z), _q, _s.set(sc * rnd(1, 1.6), sc, sc * rnd(1, 1.5)));
    rocks.setMatrixAt(n++, _m);
    if (sc > 1) addObstacle(x, z, sc * 1.1, sc);
    else if (sc > 0.6) addObstacle(x, z, sc, sc, true);
  }
  rocks.count = n; rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

  // --- buissons
  const BN = Math.round(1800 * Math.max(0.5, Q.grass)), bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), BN);
  n = 0;
  const bc = T.bush;
  for (let k = 0; k < BN * 2 && n < BN; k++) {
    const i = Math.floor(R() * NS), s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + 2.5 + Math.pow(R(), 1.5) * 60);
    if (trackDist(x, z) < ROAD_W / 2 + 2 || (T.lake && terrainH(x, z) < WATER_Y + 0.3)) continue;
    const sc = rnd(0.6, 1.5);
    _q.setFromAxisAngle(UP, R() * 6);
    _m.compose(_p.set(x, terrainH(x, z) - 0.2, z), _q, _s.set(sc * rnd(1, 1.5), sc * rnd(0.6, 0.9), sc));
    bush.setMatrixAt(n, _m); bush.setColorAt(n, _c.setHSL(rnd(bc[0], bc[1]), rnd(bc[2], bc[3]), rnd(bc[4], bc[5])));
    n++;
  }
  bush.count = n; bush.castShadow = bush.receiveShadow = true; scene.add(bush);

  // --- herbes animées
  if (T.grass) {
    const tuftTex = makeTex(128, 128, (ctx, w, h) => {
      for (let i = 0; i < 26; i++) {
        const x = rnd(10, w - 10), lean = rnd(-25, 25), hh = rnd(h * 0.45, h * 0.98);
        ctx.strokeStyle = `hsl(${rnd(65, 100)},${rnd(35, 55)}%,${rnd(25, 45)}%)`; ctx.lineWidth = rnd(2, 4);
        ctx.beginPath(); ctx.moveTo(x, h); ctx.quadraticCurveTo(x + lean * 0.3, h - hh * 0.6, x + lean, h - hh); ctx.stroke();
      }
    });
    tuftTex.wrapS = tuftTex.wrapT = THREE.ClampToEdgeWrapping;
    const gMat = new THREE.MeshLambertMaterial({ map: tuftTex, alphaTest: 0.4, side: THREE.DoubleSide });
    addWind(gMat, 0.25, 0.0);
    const gA = new THREE.PlaneGeometry(1.4, 0.9).translate(0, 0.45, 0), gB = gA.clone().rotateY(Math.PI / 2);
    const GN = Math.round(9000 * Q.grass), ga = new THREE.InstancedMesh(gA, gMat, GN), gb = new THREE.InstancedMesh(gB, gMat, GN);
    n = 0;
    for (let k = 0; k < GN * 1.4 && n < GN; k++) {
      const i = Math.floor(R() * NS), s = R() < 0.5 ? -1 : 1;
      let [x, z] = side(i, s, ROAD_W / 2 + 0.6 + Math.pow(R(), 2) * 35); x += rnd(-1, 1); z += rnd(-1, 1);
      if (trackDist(x, z) < ROAD_W / 2 + 0.4 || (T.lake && terrainH(x, z) < WATER_Y + 0.2)) continue;
      const sc = rnd(0.7, 1.5);
      _q.setFromAxisAngle(UP, R() * 6.28);
      _m.compose(_p.set(x, terrainH(x, z) - 0.05, z), _q, _s.set(sc, sc * rnd(0.8, 1.3), sc));
      ga.setMatrixAt(n, _m); gb.setMatrixAt(n, _m);
      _c.setHSL(rnd(0.2, 0.3), rnd(0.3, 0.5), rnd(0.55, 0.85)); ga.setColorAt(n, _c); gb.setColorAt(n, _c);
      n++;
    }
    ga.count = gb.count = n; ga.receiveShadow = gb.receiveShadow = true;
    scene.add(ga, gb);
  }
}

// =====================================================================
//  ANCIENNE FORÊT (cônes + sphères) : utilisée seulement en secours si la forêt
//  réaliste (world/forest.js) plante au chargement.
// =====================================================================
export function buildForestLegacy() {
  const T = G.T, Q = G.Q;
  const ok = (x, z) => Math.hypot(x, z) < 640 && trackDist(x, z) > ROAD_W / 2 + 7 && (!T.lake || terrainH(x, z) > WATER_Y + 0.8) && isClear(x, z);
  const bandPt = () => { const i = Math.floor(R() * NS), s = R() < 0.5 ? -1 : 1, [x, z] = side(i, s, ROAD_W / 2 + 4 + Math.pow(R(), 1.6) * 75); return [x + rnd(-2, 2), z + rnd(-2, 2)]; };
  const anyPt = () => { const a = R() * 6.283, r = Math.sqrt(R()) * 640; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const place = (arr, n, gen) => { for (let k = 0; k < n; k++) { const [x, z] = gen(); if (ok(x, z)) arr.push({ x, z, s: rnd(0.75, 1.5), rot: R() * 6.28, sy: rnd(0.9, 1.25) }); } };
  const pines = [], broads = [];
  place(pines, 4200 * T.pine * Q.trees, bandPt); place(pines, 3000 * T.pine * Q.trees, anyPt);
  place(broads, 2600 * T.broad * Q.trees, bandPt); place(broads, 1500 * T.broad * Q.trees, anyPt);
  const barkMat = col => HD.bark
    ? new THREE.MeshStandardMaterial({ map: HD.bark.map, normalMap: HD.bark.normalMap || null, roughnessMap: HD.bark.roughnessMap || null, color: col, roughness: 1 })
    : new THREE.MeshStandardMaterial({ color: col, roughness: 1 });

  const setM = t => { _q.setFromAxisAngle(UP, t.rot); _m.compose(_p.set(t.x, terrainH(t.x, t.z) - 0.2, t.z), _q, _s.set(t.s, t.s * t.sy, t.s)); };
  const finish = list => { for (const im of list) { im.castShadow = true; im.receiveShadow = true; scene.add(im); } };

  // Sapins
  if (pines.length) {
    const N = pines.length;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.38, 3.2, 8).translate(0, 1.6, 0), barkMat(HD.bark ? 0xb09a88 : 0x5a3d26), N);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    addWind(leafMat, 0.035, 3.0);
    const layers = [[2.4, 5.2, 5.0], [1.8, 4.2, 7.4], [1.1, 3.0, 9.4]];
    const leaves = layers.map(([r, h, y]) => new THREE.InstancedMesh(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), leafMat, N));
    let caps = [];
    if (T.caps) {
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.7, flatShading: true });
      addWind(capMat, 0.035, 3.0);
      caps = layers.map(([r, h, y]) => new THREE.InstancedMesh(new THREE.ConeGeometry(r * 0.55, h * 0.55, 7).translate(0, y + h / 2 - h * 0.55 / 2 + 0.05, 0), capMat, N));
    }
    const pc = T.pineCol;
    pines.forEach((t, i) => {
      setM(t);
      trunk.setMatrixAt(i, _m);
      _c.setHSL(rnd(pc[0], pc[1]), rnd(pc[2], pc[3]), rnd(pc[4], pc[5]));
      leaves.forEach(l => { l.setMatrixAt(i, _m); l.setColorAt(i, _c); _c.offsetHSL(0, 0, 0.02); });
      caps.forEach(c => c.setMatrixAt(i, _m));
      addObstacle(t.x, t.z, 0.35 * t.s, 20);
    });
    finish([trunk, ...leaves, ...caps]);
  }
  // Feuillus / bouleaux
  if (broads.length) {
    const N = broads.length;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 4.4, 8).translate(0, 2.2, 0), barkMat(0xffffff), N);
    const canMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    addWind(canMat, 0.04, 3.5);
    const c1 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 1).scale(1, 0.85, 1).translate(0, 5.4, 0), canMat, N);
    const c2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1).translate(0.8, 6.9, 0.3), canMat, N);
    const c3 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.5, 1).translate(-0.9, 6.3, -0.5), canMat, N);
    const bc = T.broadCol;
    broads.forEach((t, i) => {
      setM(t);
      trunk.setMatrixAt(i, _m); c1.setMatrixAt(i, _m); c2.setMatrixAt(i, _m); c3.setMatrixAt(i, _m);
      trunk.setColorAt(i, _c.set(R() < T.birch ? 0xe8e4da : 0x5e4230));
      _c.setHSL(rnd(bc[0], bc[1]), rnd(bc[2], bc[3]), rnd(bc[4], bc[5]));
      c1.setColorAt(i, _c); _c.offsetHSL(rnd(-0.03, 0.03), 0, 0.03); c2.setColorAt(i, _c); c3.setColorAt(i, _c);
      addObstacle(t.x, t.z, 0.3 * t.s, 20);
    });
    finish([trunk, c1, c2, c3]);
  }
}

// =====================================================================
//  OPTIM : découpage spatial des InstancedMesh géants
//  Un InstancedMesh qui couvre toute la carte n'est jamais coupé par le frustum culling.
//  On le découpe en blocs de 90 m, chacun avec sa sphère englobante : ce qui est hors
//  champ ou au-delà de la distance de vue (caméra ET ombres) n'est plus dessiné.
//  (La forêt réaliste gère ses propres blocs : marquée userData.noSplit.)
// =====================================================================
export function splitInstanced(cell = 90) {
  const list = scene.children.filter(o => o.isInstancedMesh && o.count > 150 && !W.specMeshes.includes(o) && !o.userData.noSplit);
  const mx = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color();
  for (const im of list) {
    const groups = new Map();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, mx); v.setFromMatrixPosition(mx);
      const k = Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    }
    if (groups.size < 2) continue;
    im.updateMatrix();
    for (const ids of groups.values()) {
      const m = new THREE.InstancedMesh(im.geometry, im.material, ids.length);
      ids.forEach((id, j) => {
        im.getMatrixAt(id, mx); m.setMatrixAt(j, mx);
        if (im.instanceColor) { im.getColorAt(id, col); m.setColorAt(j, col); }
      });
      m.castShadow = im.castShadow; m.receiveShadow = im.receiveShadow;
      m.renderOrder = im.renderOrder; m.frustumCulled = im.frustumCulled;
      m.customDepthMaterial = im.customDepthMaterial; m.customDistanceMaterial = im.customDistanceMaterial;
      m.matrix.copy(im.matrix); m.matrixAutoUpdate = false;
      m.computeBoundingSphere();
      scene.add(m);
    }
    scene.remove(im); im.dispose();
  }
}
