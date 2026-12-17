import * as THREE from 'three';
import { ROAD_W, NS, WATER_Y } from '../config.js';
import { G } from '../state.js';
import { scene } from '../core/renderer.js';
import { HD } from '../core/assets.js';
import { makeTex, antiTile, checkerTex, woodTex, signTex, boostTex } from '../core/textures.js';
import { rnd, _m, _c } from '../utils.js';
import { W, jumps, pads, clearPts, terrainH, side, addObstacle } from './track.js';

// =====================================================================
//  SOL
// =====================================================================
export function buildGround() {
  const T = G.T, g0 = T.ground;
  const tex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = g0.base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `hsl(${rnd(g0.hue[0], g0.hue[1])},${rnd(g0.sat[0], g0.sat[1])}%,${rnd(g0.lit[0], g0.lit[1])}%)`;
      ctx.fillRect(rnd(0, w), rnd(0, h), 1, rnd(2, 5));
    }
    if (g0.litter) for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `hsl(${rnd(5, 45)},${rnd(60, 85)}%,${rnd(30, 50)}%)`;
      ctx.beginPath(); ctx.ellipse(rnd(0, w), rnd(0, h), rnd(1.5, 3.5), rnd(1, 2), rnd(0, 3), 0, 7); ctx.fill();
    }
  });
  tex.repeat.set(170, 170);
  const TS = 1700, SEG = 320;
  const g = new THREE.PlaneGeometry(TS, TS, SEG, SEG);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const nrm = g.attributes.normal, vc = [], cc = new THREE.Color();
  const moss = new THREE.Color(...T.tint.moss), dry = new THREE.Color(...T.tint.dry), rock = new THREE.Color(...T.tint.rock);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const v = 0.5 + 0.5 * Math.sin(x * 0.045 + Math.sin(z * 0.031) * 2.0) * Math.cos(z * 0.052 + Math.sin(x * 0.02));
    const v2 = 0.5 + 0.5 * Math.sin(x * 0.13 + z * 0.11 + Math.cos(x * 0.07));
    cc.copy(moss).lerp(dry, v * v).multiplyScalar(0.85 + 0.25 * v2);
    const slope = 1 - nrm.getY(i);
    if (slope > 0.1) cc.lerp(rock, Math.min(1, (slope - 0.1) * 6));
    if (HD.ground) cc.lerp(_c.setRGB(1, 1, 1), 0.55); // la photo porte déjà les couleurs
    if (T.lake && p.getY(i) < WATER_Y + 0.4) cc.multiplyScalar(0.6); // berge humide
    vc.push(cc.r, cc.g, cc.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
  let mat;
  if (HD.ground) {
    const rep = TS / 5; // une dalle photo = 5 m
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (HD.ground[k]) HD.ground[k].repeat.set(rep, rep);
    mat = new THREE.MeshStandardMaterial({ map: HD.ground.map, normalMap: HD.ground.normalMap || null, roughnessMap: HD.ground.roughnessMap || null, roughness: 1, vertexColors: true });
    if (HD.ground.normalMap) mat.normalScale.set(1.2, 1.2);
    antiTile(mat);
  } else mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, vertexColors: true });
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  scene.add(m);
}

// =====================================================================
//  ROUTE + arche de départ + piquets
// =====================================================================
export function buildRoad() {
  const T = G.T, r0 = T.road, pts = W.pts, tans = W.tans;
  const tex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = r0.base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = `hsl(${rnd(r0.hue[0], r0.hue[1])},${rnd(r0.sat[0], r0.sat[1])}%,${rnd(r0.lit[0], r0.lit[1])}%)`;
      ctx.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3));
    }
    for (const cx of [0.28, 0.72]) {
      const g = ctx.createLinearGradient(cx * w - 22, 0, cx * w + 22, 0);
      g.addColorStop(0, 'rgba(40,28,15,0)'); g.addColorStop(0.5, 'rgba(40,28,15,0.35)'); g.addColorStop(1, 'rgba(40,28,15,0)');
      ctx.fillStyle = g; ctx.fillRect(cx * w - 22, 0, 44, h);
    }
    for (const s of [0, 1]) {
      const g = ctx.createLinearGradient(s ? w : 0, 0, s ? w - 34 : 34, 0);
      g.addColorStop(0, T.ground.base + 'ee'); g.addColorStop(1, T.ground.base + '00');
      ctx.fillStyle = g; ctx.fillRect(s ? w - 34 : 0, 0, 34, h);
    }
    for (let i = 0; i < 120; i++) { ctx.fillStyle = `hsl(30,8%,${rnd(45, 70)}%)`; ctx.beginPath(); ctx.arc(rnd(0, w), rnd(0, h), rnd(1, 2.5), 0, 7); ctx.fill(); }
  });
  const pos = [], uv = [], idx = [];
  let acc = 0;
  for (let i = 0; i <= NS; i++) {
    const p = pts[i % NS], t = tans[i % NS];
    if (i > 0) acc += p.distanceTo(pts[i - 1]);
    for (const s of [-1, 1]) {
      const x = p.x - t.z * s * ROAD_W / 2, z = p.z + t.x * s * ROAD_W / 2;
      pos.push(x, terrainH(x, z) + 0.12, z);
      uv.push(s < 0 ? 0 : 1, acc / ROAD_W);
    }
    if (i < NS) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  let rMat;
  if (HD.road) {
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (HD.road[k]) HD.road[k].repeat.set(4, 4); // dalles de 4 m
    rMat = new THREE.MeshStandardMaterial({ map: HD.road.map, normalMap: HD.road.normalMap || null, roughnessMap: HD.road.roughnessMap || null, roughness: 1, side: THREE.DoubleSide });
    if (T.ice) rMat.color.setRGB(0.95, 0.95, 0.97);
    // masque procédural : ornières sombres au centre + bord déchiqueté qui laisse voir le sol
    const mask = makeTex(256, 4, (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const rut = Math.exp(-Math.pow((u - 0.28) / 0.05, 2)) + Math.exp(-Math.pow((u - 0.72) / 0.05, 2));
        const edge = Math.min(1, Math.min(u, 1 - u) / 0.13);
        ctx.fillStyle = `rgb(${Math.round(255 * (1 - 0.32 * rut))},${Math.round(255 * edge)},0)`;
        ctx.fillRect(x, 0, 1, h);
      }
    });
    mask.wrapS = THREE.ClampToEdgeWrapping; mask.colorSpace = THREE.NoColorSpace;
    rMat.onBeforeCompile = sh => {
      sh.uniforms.uMask = { value: mask };
      sh.vertexShader = 'varying vec2 vRUv; varying vec2 vRW;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRUv = uv; vRW = position.xz;');
      sh.fragmentShader = 'uniform sampler2D uMask; varying vec2 vRUv; varying vec2 vRW;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec4 mk = texture2D(uMask, vec2(vRUv.x, 0.5));
        float en = sin(vRW.x * 0.9 + sin(vRW.y * 0.7) * 2.0) * cos(vRW.y * 1.1 + sin(vRW.x * 0.5)) * 0.5 + sin(vRW.x * 3.1 + vRW.y * 2.7) * 0.2;
        if (mk.g + en * 0.45 < 0.42) discard;
        diffuseColor.rgb *= mk.r;`);
    };
  } else rMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide });
  const road = new THREE.Mesh(g, rMat);
  road.receiveShadow = true;
  scene.add(road);

  // arche départ / arrivée
  const p = pts[0], t = tans[0], yaw = Math.atan2(t.x, t.z);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
  const off = ROAD_W / 2 + 1.2;
  for (const s of [-1, 1]) {
    const [x, z] = side(0, s, off);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), postMat);
    post.position.set(x, terrainH(x, z) + 3.5, z); post.castShadow = true; scene.add(post);
    addObstacle(x, z, 0.5, 8);
  }
  const chk = new THREE.MeshStandardMaterial({ map: checkerTex, emissive: 0x222222 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 0.6, 1.6, 0.4), [postMat, postMat, postMat, postMat, chk, chk]);
  beam.position.set(p.x, terrainH(p.x, p.z) + 6.6, p.z); beam.rotation.y = yaw; beam.castShadow = true; scene.add(beam);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 1.2), new THREE.MeshBasicMaterial({ map: checkerTex }));
  line.rotation.set(-Math.PI / 2, 0, yaw + Math.PI / 2);
  line.position.set(p.x, terrainH(p.x, p.z) + 0.16, p.z); scene.add(line);

  // piquets de bord de route (avec collision légère)
  const count = Math.floor(NS / 22) * 2;
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 6).translate(0, 0.6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff }), count);
  const tops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.3, 0.26).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: 0xe0301a, emissive: 0x400000 }), count);
  let n = 0;
  for (let i = 0; i < NS && n < count; i += 22) for (const s of [-1, 1]) {
    const [x, z] = side(i, s, ROAD_W / 2 + 0.8);
    _m.makeTranslation(x, terrainH(x, z), z); posts.setMatrixAt(n, _m); tops.setMatrixAt(n, _m); n++;
    addObstacle(x, z, 0.15, 1.2, true);
  }
  posts.count = tops.count = n; posts.castShadow = true;
  scene.add(posts, tops);
}

// =====================================================================
//  TREMPLINS
// =====================================================================
export function buildJumps() {
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, side: THREE.DoubleSide });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, side: THREE.DoubleSide, emissive: 0x332200 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff3b1f, side: THREE.DoubleSide, emissive: 0x330800 });
  for (const J of jumps) {
    const P = (s, l, top) => {
      const x = J.p.x + J.t.x * s + J.n.x * l, z = J.p.z + J.t.z * s + J.n.z * l, b = terrainH(x, z);
      return [x, top ? b + 0.14 + J.H * (s / J.L) ** 2 : b - 0.4, z];
    };
    const pos = [], uv = [];
    const quad = (A, B, C, D, ua, ub, va, vb) => { pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb); };
    const SEG = 16, hw = J.W / 2;
    for (let k = 0; k < SEG; k++) {
      const s0 = k / SEG * J.L, s1 = (k + 1) / SEG * J.L;
      quad(P(s0, -hw, true), P(s0, hw, true), P(s1, hw, true), P(s1, -hw, true), 0, J.W / 3, s0 / 1.2, s1 / 1.2);
      quad(P(s0, -hw, false), P(s1, -hw, false), P(s1, -hw, true), P(s0, -hw, true), s0 / 2, s1 / 2, 0, 1);
      quad(P(s0, hw, false), P(s1, hw, false), P(s1, hw, true), P(s0, hw, true), s0 / 2, s1 / 2, 0, 1);
    }
    quad(P(J.L, -hw, false), P(J.L, hw, false), P(J.L, hw, true), P(J.L, -hw, true), 0, J.W / 3, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const ramp = new THREE.Mesh(g, woodMat); ramp.castShadow = ramp.receiveShadow = true; scene.add(ramp);

    // panneaux "SAUT" avant le tremplin
    const yawBack = Math.atan2(-J.t.x, -J.t.z);
    for (const s of [-1, 1]) {
      const x = J.p.x - J.t.x * 45 + J.n.x * s * (ROAD_W / 2 + 2.5), z = J.p.z - J.t.z * 45 + J.n.z * s * (ROAD_W / 2 + 2.5), y = terrainH(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), poleMat); pole.position.set(x, y + 1.1, z); scene.add(pole);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.65), signMat); board.position.set(x, y + 2.6, z); board.rotation.y = yawBack; board.castShadow = true; scene.add(board);
      clearPts.push({ x, z, r: 3 });
      addObstacle(x, z, 0.2, 3.4, true);
      // drapeaux au bord du tremplin
      const [fx, fy, fz] = P(J.L, s * (hw + 0.7), true);
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), poleMat); fp.position.set(fx, fy + 0.5, fz); scene.add(fp);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), flagMat); flag.position.set(fx, fy + 2.1, fz); flag.rotation.y = Math.atan2(J.n.x, J.n.z); flag.translateX(0.6); scene.add(flag);
      addObstacle(fx, fz, 0.15, 4, true);
    }
  }
}

// =====================================================================
//  PADS DE BOOST (flèches lumineuses posées sur la piste)
// =====================================================================
export function buildBoosts() {
  if (!pads.length) return;
  const pos = [], uv = [], idx = [];
  const SL = 6, SW = 2;
  for (const P of pads) {
    const base = pos.length / 3;
    for (let a = 0; a <= SL; a++) for (let b = 0; b <= SW; b++) {
      const s = -P.hl + a / SL * 2 * P.hl, l = -P.hw + b / SW * 2 * P.hw;
      const x = P.p.x + P.t.x * s + P.n.x * l, z = P.p.z + P.t.z * s + P.n.z * l;
      pos.push(x, terrainH(x, z) + 0.19, z);
      uv.push(b / SW, (s + P.hl) / 2.6);
    }
    for (let a = 0; a < SL; a++) for (let b = 0; b < SW; b++) {
      const k = base + a * (SW + 1) + b;
      idx.push(k, k + 1, k + SW + 1, k + 1, k + SW + 2, k + SW + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 });
  mat.color.setRGB(1.5, 1.5, 1.5);
  const m = new THREE.Mesh(g, mat); m.renderOrder = 1;
  scene.add(m);
}
