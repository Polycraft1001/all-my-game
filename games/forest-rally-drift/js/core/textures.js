import * as THREE from 'three';
import { renderer } from './renderer.js';

// =====================================================================
//  TEXTURES PROCÉDURALES (dessinées dans un canvas)
// =====================================================================
export function makeTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export const smokeTex = makeTex(64, 64, (ctx) => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});
smokeTex.wrapS = smokeTex.wrapT = THREE.ClampToEdgeWrapping;

export const checkerTex = makeTex(256, 64, (ctx, w, h) => {
  const s = 16;
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { ctx.fillStyle = ((x + y) / s) % 2 ? '#111' : '#fff'; ctx.fillRect(x, y, s, s); }
  ctx.fillStyle = '#ff5a2a'; ctx.fillRect(64, 14, 128, 36);
  ctx.fillStyle = '#fff'; ctx.font = 'italic bold 26px Arial'; ctx.textAlign = 'center'; ctx.fillText('RALLY', 128, 42);
});

export const woodTex = makeTex(128, 128, (ctx, w, h) => {
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = `hsl(28,${45 + Math.random() * 15}%,${32 + Math.random() * 12}%)`; ctx.fillRect(0, y, w, 16);
    for (let i = 0; i < 25; i++) { ctx.fillStyle = 'rgba(40,20,5,0.25)'; ctx.fillRect(Math.random() * w, y + Math.random() * 14, Math.random() * 40, 1); }
    ctx.fillStyle = 'rgba(20,10,0,0.7)'; ctx.fillRect(0, y, w, 2);
  }
});

export const signTex = makeTex(256, 192, (ctx, w, h) => {
  ctx.fillStyle = '#ffcc00'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#111'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(128, 22); ctx.lineTo(178, 104); ctx.lineTo(78, 104); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffcc00'; ctx.font = 'bold 56px Arial'; ctx.textAlign = 'center'; ctx.fillText('!', 128, 98);
  ctx.fillStyle = '#111'; ctx.font = 'italic bold 46px Arial'; ctx.fillText('SAUT', 128, 160);
});

export const strawTex = makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#d9b44a'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { ctx.strokeStyle = `hsl(${40 + Math.random() * 12},${55 + Math.random() * 25}%,${45 + Math.random() * 25}%)`; ctx.beginPath(); const x = Math.random() * w, y = Math.random() * h; ctx.moveTo(x, y); ctx.lineTo(x + Math.random() * 10 - 5, y + Math.random() * 3); ctx.stroke(); }
});

export const bannerTex = (text, bg, fg) => makeTex(512, 128, (ctx, w, h) => {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg; ctx.fillRect(0, 0, w, 10); ctx.fillRect(0, h - 10, w, 10);
  ctx.font = 'italic 900 62px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2 + 4);
});

// pad de boost : chevrons lumineux qui défilent vers l'avant
export const boostTex = makeTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = 'rgba(5,30,60,0.6)'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#5ad1ff'; ctx.fillRect(0, 0, 10, h); ctx.fillRect(w - 10, 0, 10, h);
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  for (const y of [40, 104]) {
    ctx.strokeStyle = '#1a8fff'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(22, y + 18); ctx.lineTo(64, y - 22); ctx.lineTo(106, y + 18); ctx.stroke();
    ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(22, y + 18); ctx.lineTo(64, y - 22); ctx.lineTo(106, y + 18); ctx.stroke();
  }
});

// =====================================================================
//  MODIFICATEURS DE SHADERS
// =====================================================================
// vent : les arbres / herbes se balancent (calculé sur la carte graphique)
export const windU = { value: 0 };
export function addWind(mat, amount, baseY) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = windU;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sw = max(position.y - ${baseY.toFixed(2)}, 0.0) * ${amount.toFixed(3)};
      transformed.x += sin(uTime * 1.4 + ip.x * 0.07 + ip.z * 0.05) * sw;
      transformed.z += cos(uTime * 1.1 + ip.z * 0.07 - ip.x * 0.03) * sw * 0.7;`);
  };
}

// casse la répétition visible des textures photo : 2e lecture à une autre échelle, mélangée par un bruit
export function antiTile(mat) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 uvA = vMapUv;
        vec2 uvB = vMapUv * 0.217 + vec2(0.37, 0.71);
        float nb = sin(vMapUv.x * 0.31 + sin(vMapUv.y * 0.23) * 2.0) * cos(vMapUv.y * 0.27 + sin(vMapUv.x * 0.19) * 2.0);
        float blendK = smoothstep(-0.5, 0.5, nb);
 vec4 sampledDiffuseColor = mix(texture2D(map, uvA), texture2D(map, uvB), blendK * 0.75);
 diffuseColor *= sampledDiffuseColor;
      #endif`);
  };
}
