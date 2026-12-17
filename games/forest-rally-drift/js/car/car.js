import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../state.js';
import { scene } from '../core/renderer.js';
import { makeTex } from '../core/textures.js';

// =====================================================================
//  VOITURE DU JOUEUR (modèle procédural)
//  -> c'est ce fichier qu'il faudra modifier pour charger un vrai modèle glTF.
// =====================================================================
export const car = new THREE.Group(), body = new THREE.Group(), wheels = [];
export const carFx = { flame: null, pop: null };

export function buildCar() {
  const T = G.T, Q = G.Q;
  car.add(body);
  const hex = c => '#' + new THREE.Color(c).getHexString();
  const dn = parseInt(hex(T.dust).slice(1), 16), dust = a => `rgba(${dn >> 16},${dn >> 8 & 255},${dn & 255},${a})`;
  const PI = Math.PI;

  // --- livrée peinte (sans texte) : bandes + boue projetée en bas de caisse ---
  // coordonnées : u = avant/arrière (0 = arrière, 1 = avant), v = hauteur (bas de caisse -> ceinture)
  const livery = makeTex(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = hex(T.car); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f3f3f3';
    ctx.beginPath(); ctx.moveTo(0, 178); ctx.bezierCurveTo(350, 172, 650, 64, w, 44); ctx.lineTo(w, 98);
    ctx.bezierCurveTo(650, 122, 380, 214, 0, 226); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf3a';
    ctx.beginPath(); ctx.moveTo(0, 162); ctx.bezierCurveTo(350, 157, 650, 48, w, 26); ctx.lineTo(w, 36);
    ctx.bezierCurveTo(650, 58, 350, 168, 0, 171); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#16181c'; ctx.fillRect(0, 238, w, 18);
    const gr = ctx.createLinearGradient(0, h, 0, h * 0.4);
    gr.addColorStop(0, dust(0.9)); gr.addColorStop(0.45, dust(0.35)); gr.addColorStop(1, dust(0));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = dust(0.15 + Math.random() * 0.55);
      ctx.fillRect(Math.random() * w, h - Math.pow(Math.random(), 1.8) * h * 0.65, 1 + Math.random() * 3, 1 + Math.random() * 2.5);
    }
    for (const u of [0.818, 0.182]) for (let i = 0; i < 600; i++) { // gerbes derrière les roues
      ctx.fillStyle = dust(0.2 + Math.random() * 0.6);
      ctx.beginPath(); ctx.ellipse(u * w - 120 - Math.random() * 190, h * 0.5 + Math.random() * h * 0.5, 1 + Math.random() * 4, 1 + Math.random() * 2, 0, 0, 7); ctx.fill();
    }
  });
  livery.repeat.set(1 / 4.24, 1.25); livery.offset.set(0.5, -0.375);

  const liveryMat = new THREE.MeshPhysicalMaterial({ map: livery, metalness: 0.45, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
  const paint = new THREE.MeshPhysicalMaterial({ color: T.car, metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.75 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0d1a24, metalness: 0.9, roughness: 0.08 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 1, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd81e1e, roughness: 0.4 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: 0xffffcc, emissiveIntensity: T.night ? 8 : 1.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1000, emissiveIntensity: 0.8 });
  paint.userData.envK = liveryMat.userData.envK = 1.4; glass.userData.envK = 1.5;

  // toutes les petites pièces sont fusionnées par matériau : ~10 draw calls pour toute la caisse
  const parts = new Map(), M4 = new THREE.Matrix4(), EU = new THREE.Euler(), QU = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.clearGroups();
    g.applyMatrix4(M4.compose(P3.set(x, y, z), QU.setFromEuler(EU.set(rx, ry, rz)), S3.set(sx, sy, sz)));
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(g);
  };
  // barre inclinée dans le plan (z, y)
  const bar = (x, z1, y1, z2, y2, w, t, mat) => put(new THREE.BoxGeometry(w, t, Math.hypot(z2 - z1, y2 - y1)), mat, x, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(-(y2 - y1), z2 - z1));
  const ext = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 3, curveSegments: 16 });

  // --- caisse : profil latéral extrudé (passages de roues découpés) ---
  const Wd = 1.86, bt = 0.06, D = Wd - 2 * bt;
  const prof = new THREE.Shape();
  prof.moveTo(-2.1, 0.34); prof.lineTo(-1.89, 0.34);
  prof.absarc(-1.35, 0.42, 0.54, PI, 0, true);
  prof.lineTo(-0.81, 0.3); prof.lineTo(0.81, 0.3);
  prof.absarc(1.35, 0.42, 0.54, PI, 0, true);
  prof.lineTo(1.89, 0.34); prof.lineTo(2.1, 0.38); prof.lineTo(2.15, 0.7); prof.lineTo(2.08, 0.86);   // bouclier
  prof.lineTo(1.2, 0.98); prof.lineTo(0.78, 1.02);       // capot
  prof.lineTo(-1.75, 1.04); prof.lineTo(-2.05, 0.98); prof.lineTo(-2.12, 0.6); prof.closePath(); // ceinture + hayon
  const shell = new THREE.Mesh(ext(prof, D, bt).rotateY(-PI / 2).translate(D / 2, 0, 0), [liveryMat, paint]);
  shell.castShadow = shell.receiveShadow = true; body.add(shell);

  // --- habitacle vitré plus étroit + toit + montants ---
  const cab = new THREE.Shape();
  cab.moveTo(0.88, 0.99); cab.lineTo(-0.06, 1.49); cab.lineTo(-1.2, 1.47); cab.lineTo(-1.84, 1.02); cab.closePath();
  const cb = 0.05, Dc = 1.54 - 2 * cb;
  put(ext(cab, Dc, cb).rotateY(-PI / 2).translate(Dc / 2, 0, 0), glass, 0, 0, 0);
  put(new THREE.BoxGeometry(1.5, 0.045, 1.2), paint, 0, 1.52, -0.63);   // toit
  put(new THREE.BoxGeometry(0.36, 0.1, 0.36), paint, 0, 1.59, -0.3);    // écope de toit
  put(new THREE.BoxGeometry(0.28, 0.06, 0.02), black, 0, 1.6, -0.115);
  put(new THREE.CylinderGeometry(0.008, 0.012, 0.5, 4), black, 0.4, 1.78, -1.0); // antenne
  bar(0, 0.14, 1.43, -0.04, 1.53, 1.36, 0.015, black);  // bandeau de pare-brise
  for (const s of [-1, 1]) {
    bar(s * 0.74, 0.9, 1.0, -0.06, 1.52, 0.08, 0.07, paint);      // montant A
    bar(s * 0.75, -1.2, 1.51, -1.86, 1.03, 0.08, 0.09, paint);    // montant C
    put(new THREE.BoxGeometry(0.07, 0.48, 0.12), paint, s * 0.755, 1.25, -0.5);  // montant B
    put(new THREE.BoxGeometry(0.12, 0.03, 0.05), black, s * 0.84, 1.06, 0.62);   // rétroviseurs
    put(new THREE.BoxGeometry(0.16, 0.1, 0.08), paint, s * 0.96, 1.09, 0.6);
    put(new THREE.BoxGeometry(0.13, 0.07, 0.01), glass, s * 0.96, 1.09, 0.555);
  }

  // --- kit rally : élargisseurs, bas de caisse, bavettes ---
  const flare = new THREE.TorusGeometry(0.53, 0.07, 6, 20, PI);
  for (const s of [-1, 1]) {
    for (const z of [1.35, -1.35]) put(flare, paint, s * 0.95, 0.42, z, 0, PI / 2, 0, 1, 1, 2.2);
    put(new THREE.BoxGeometry(0.08, 0.12, 1.5), black, s * 0.94, 0.36, 0);
    for (const z of [0.75, -1.95]) put(new THREE.BoxGeometry(0.34, 0.28, 0.02), white, s * 0.92, 0.27, z);
  }
  put(new THREE.BoxGeometry(1.7, 0.05, 3.9), black, 0, 0.33, 0);  // fond plat

  // --- avant : calandre, phares, rampe de 4 phares, lame, crochet ---
  put(new THREE.BoxGeometry(0.78, 0.15, 0.05), black, 0, 0.62, 2.18);
  put(new THREE.BoxGeometry(1.4, 0.13, 0.05), black, 0, 0.46, 2.17);
  put(new THREE.BoxGeometry(1.95, 0.035, 0.32), black, 0, 0.31, 2.16);
  put(new THREE.TorusGeometry(0.055, 0.016, 6, 12), red, 0.6, 0.4, 2.24, 0, PI / 2, 0);
  const hl = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 20).rotateX(PI / 2);
  for (const s of [-1, 1]) {
    put(hl, black, s * 0.6, 0.76, 2.16, -0.41, 0, 0, 1.45, 0.72, 1);
    put(hl, lightMat, s * 0.6, 0.765, 2.18, -0.41, 0, 0, 1.25, 0.56, 1);
  }
  put(new THREE.BoxGeometry(1.3, 0.22, 0.12), black, 0, 1.04, 1.86);
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.06, 0.12, 0.06), black, s * 0.4, 0.96, 1.84);
  const lampG = new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16).rotateX(PI / 2), ringG = new THREE.TorusGeometry(0.1, 0.014, 6, 16);
  for (const x of [-0.48, -0.16, 0.16, 0.48]) { put(lampG, lightMat, x, 1.04, 1.93); put(ringG, metal, x, 1.04, 1.94); }

  // --- arrière : aileron, feux, diffuseur, échappement ---
  for (const s of [-1, 1]) {
    put(new THREE.BoxGeometry(0.05, 0.36, 0.14), black, s * 0.42, 1.2, -1.9);
    put(new THREE.BoxGeometry(0.03, 0.28, 0.54), paint, s * 0.95, 1.34, -1.98);
    put(new THREE.BoxGeometry(0.38, 0.12, 0.04), tail, s * 0.66, 0.86, -2.14);
  }
  put(new THREE.BoxGeometry(1.9, 0.045, 0.44), paint, 0, 1.39, -1.98, 0.08);
  put(new THREE.BoxGeometry(1.9, 0.05, 0.02), black, 0, 1.42, -2.19);
  put(new THREE.BoxGeometry(1.5, 0.1, 0.32), black, 0, 0.36, -2.08);
  for (const x of [-0.5, -0.17, 0.17, 0.5]) put(new THREE.BoxGeometry(0.02, 0.14, 0.34), black, x, 0.38, -2.1);
  put(new THREE.CylinderGeometry(0.065, 0.065, 0.22, 12).rotateX(PI / 2), metal, 0.55, 0.45, -2.17);
  put(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 12).rotateX(PI / 2), black, 0.55, 0.45, -2.285);

  for (const [mat, list] of parts) {
    const g = mergeGeometries(list); if (!g) continue;
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; body.add(m);
  }

  // flamme de boost / nitro à l'échappement (cachée hors boost)
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.0, 3.0), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1, 10).rotateX(-PI / 2).translate(0, 0, -0.5), flameMat);
  flame.position.set(0.55, 0.45, -2.29); flame.visible = false; body.add(flame);
  // pétarade orange quand on lâche l'accélérateur à haut régime
  const popMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.3, 0.35), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const pop = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8).scale(1, 1, 2.4), popMat);
  pop.position.set(0.55, 0.45, -2.5); pop.visible = false; body.add(pop);
  carFx.flame = flame; carFx.pop = pop;

  // numéro sur les portières
  const numTex = makeTex(128, 128, (ctx) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(64, 64, 60, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.font = 'bold 72px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('27', 64, 68);
  });
  const numMat = new THREE.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), numMat);
    n.position.set(s * 0.937, 0.7, 0.02); n.rotation.y = s * PI / 2; body.add(n);
  }

  // --- roues : pneus à crampons, jantes blanches 5 branches, disque + étrier ---
  const treadTex = makeTex(256, 64, (ctx, w) => {
    ctx.fillStyle = '#1d1d1f'; ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#121214'; ctx.fillRect(0, 19, w, 26);
    ctx.fillStyle = '#050506';
    for (let x = 0; x < w; x += 12) { ctx.fillRect(x, 19, 3, 12); ctx.fillRect(x + 6, 33, 3, 12); }
    ctx.fillRect(0, 31, w, 2);
    for (let i = 0; i < 500; i++) { ctx.fillStyle = dust(0.1 + Math.random() * 0.3); ctx.fillRect(Math.random() * w, Math.random() * 64, 2, 2); }
  });
  const tireMat = new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.92, side: THREE.DoubleSide });
  const tireG = new THREE.LatheGeometry([[0.28, -0.15], [0.36, -0.16], [0.39, -0.145], [0.4, -0.12], [0.405, -0.04], [0.405, 0.04], [0.4, 0.12], [0.39, 0.145], [0.36, 0.16], [0.28, 0.15]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateZ(PI / 2);
  const face = new THREE.Shape(); face.absarc(0, 0, 0.28, 0, PI * 2, false);
  for (let k = 0; k < 5; k++) {
    const a0 = k * PI * 2 / 5 + 0.22, a1 = (k + 1) * PI * 2 / 5 - 0.22, hole = new THREE.Path();
    hole.absarc(0, 0, 0.235, a0, a1, false); hole.absarc(0, 0, 0.085, a1, a0, true); face.holes.push(hole);
  }
  const faceG = new THREE.ExtrudeGeometry(face, { depth: 0.03, bevelEnabled: false, curveSegments: 20 }).rotateY(PI / 2).translate(-0.015, 0, 0);
  const barrelG = new THREE.CylinderGeometry(0.28, 0.28, 0.26, 24, 1, true).rotateZ(PI / 2);
  const hubG = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12).rotateZ(PI / 2);
  const rimFor = s => mergeGeometries([barrelG.toNonIndexed(), faceG.clone().translate(s * 0.12, 0, 0), hubG.toNonIndexed().translate(s * 0.14, 0, 0)]);
  const rims = { '-1': rimFor(-1), '1': rimFor(1) };
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, metalness: 0.35, roughness: 0.35, side: THREE.DoubleSide });
  const discG = new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24).rotateZ(PI / 2), calG = new THREE.BoxGeometry(0.06, 0.1, 0.17);
  for (const [x, z, front] of [[0.92, 1.35, true], [-0.92, 1.35, true], [0.92, -1.35, false], [-0.92, -1.35, false]]) {
    const s = Math.sign(x);
    const pivot = new THREE.Group(); pivot.position.set(x, 0.4, z); car.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    const tire = new THREE.Mesh(tireG, tireMat); tire.castShadow = true; spin.add(tire);
    spin.add(new THREE.Mesh(rims[s], rimMat));
    const disc = new THREE.Mesh(discG, metal); disc.position.x = s * 0.02; spin.add(disc);
    const cal = new THREE.Mesh(calG, red); cal.position.set(s * 0.04, 0.12, -0.12); cal.rotation.x = -PI / 4; pivot.add(cal);
    wheels.push({ pivot, spin, front });
  }
  if (T.night) {
    tail.emissiveIntensity = 4;
    // phares + rampe de toit : vraies lumières qui éclairent la forêt
    const spot = (x, y, z, int, ang, tz, shadow) => {
      const L = new THREE.SpotLight(0xfff1dc, int, 150, ang, 0.55, 1.5);
      L.position.set(x, y, z); L.target.position.set(x * 0.5, 0, tz);
      car.add(L, L.target);
      if (shadow && Q.shadow >= 2048) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.0004; L.shadow.camera.near = 0.5; L.shadow.camera.far = 150; }
      return L;
    };
    spot(-0.6, 0.77, 2.22, 130, 0.5, 22, false);
    spot(0.6, 0.77, 2.22, 130, 0.5, 22, false);
    spot(0, 1.04, 2.0, 260, 0.3, 70, true); // rampe de 4 phares sur le capot
    // faisceaux visibles dans la brume
    if (Q.beams) {
      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){
          float f = abs(dot(normalize(vN), normalize(vV)));
          float a = pow(f, 2.0) * pow(1.0 - vUv.y, 1.6) * 0.11;
          gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * a, 1.0); }`
      });
      const bg = new THREE.CylinderGeometry(4.2, 0.12, 28, 24, 1, true).translate(0, 14, 0).rotateX(Math.PI / 2);
      for (const x of [-0.6, 0.6]) { const b = new THREE.Mesh(bg, beamMat); b.position.set(x, 0.77, 2.22); b.rotation.x = 0.05; b.frustumCulled = false; car.add(b); }
    }
  }
  scene.add(car);
}

// copie de la voiture du joueur (adversaire en ligne, pilotes IA, fantôme du record)
export function cloneCar(color, label, bg = 'rgba(8,30,70,.75)', fg = '#9fd0ff', ghost = false) {
  const g = car.clone(true), ws = [];
  for (const w of wheels) {
    const p = g.children[car.children.indexOf(w.pivot)];
    if (p) ws.push({ pivot: p, spin: p.children[0], front: w.front });
  }
  const rm = [];
  g.traverse(o => { if (o.isLight || (o.isMesh && o.material && o.material.isShaderMaterial)) rm.push(o); });
  rm.forEach(o => o.parent && o.parent.remove(o));
  const mats = new Map();
  const conv = m => {
    if (mats.has(m)) return mats.get(m);
    let c = m;
    if (ghost) {
      c = m.clone(); c.transparent = true; c.opacity = 0.3; c.depthWrite = false;
      if ('map' in c) c.map = null;
      if (c.color) c.color.set(color);
      if (c.emissive) c.emissive.set(0x123a55);
    } else if (m.isMeshPhysicalMaterial) { c = m.clone(); c.map = null; c.color.set(color); }
    mats.set(m, c); return c;
  };
  g.traverse(o => {
    if (!o.isMesh || !o.material) return;
    if (!Array.isArray(o.material) && o.material.blending === THREE.AdditiveBlending) { o.visible = false; return; } // pas de flamme
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    if (ghost) o.castShadow = false;
  });
  if (label) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 8, 256, 48);
    x.fillStyle = fg; x.font = 'italic 900 32px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 128, 33);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(3.2, 0.8, 1); sp.position.y = 2.9; g.add(sp);
  }
  g.visible = false;
  scene.add(g);
  return { g, wheels: ws };
}
