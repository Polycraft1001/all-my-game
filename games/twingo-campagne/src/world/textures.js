// Textures dessinées en canvas au chargement : aucun fichier, donc aucune question de licence.
import * as THREE from 'three';
import { rng } from './noise.js';

export const ROAD_TILE = 13; // m par répétition : trait d'axe 3 m + espace 10 m [estim. ligne type T1]
export const PATH_TILE = 6;  // m par répétition

function canvasTexture(w, h, draw, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8; // plafonné par Three.js au maximum de la carte graphique
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function speckle(g, x, w, h, r, count, colors) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(x + r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

// Route : u = travers (0..1), v = longueur. Lignes de rive + axe discontinu.
export function roadTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = '#55565a';
    g.fillRect(0, 0, w, h);
    speckle(g, 0, w, h, r, 3000, ['#4a4b4e', '#606164', '#3f4043', '#6b6b6d']);
    g.fillStyle = '#e6e6de';
    const line = 3;
    const edge = Math.round(w * 0.04);
    g.fillRect(edge, 0, line, h);
    g.fillRect(w - edge - line, 0, line, h);
    g.fillRect(w / 2 - line / 2, 0, line, Math.round((h * 3) / ROAD_TILE));
  }, true);
}

// Chemin de terre : deux ornières, bande d'herbe au milieu, bords fondus (alpha) dans l'herbe.
export function pathTexture() {
  return canvasTexture(64, 128, (g, w, h) => {
    const r = rng(12);
    g.fillStyle = '#8a6a45';
    g.fillRect(0, 0, w, h);
    speckle(g, 0, w, h, r, 900, ['#7a5c3a', '#9a7a52', '#6e5234', '#a58a62']);
    g.fillStyle = 'rgba(70, 50, 30, 0.35)';
    g.fillRect(w * 0.2, 0, w * 0.14, h);
    g.fillRect(w * 0.66, 0, w * 0.14, h);
    g.fillStyle = 'rgba(100, 130, 55, 0.85)';
    g.fillRect(w * 0.42, 0, w * 0.16, h);
    speckle(g, w * 0.4, w * 0.2, h, r, 150, ['#5f7f32', '#7a9a45']);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.12, 'rgba(0,0,0,1)');
    grad.addColorStop(0.88, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }, true);
}

// Blé : tiges dorées et épis sur fond transparent (bas de l'image = pied).
export function wheatTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const r = rng(21);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const lean = (r() - 0.5) * 14;
      const top = h * (0.05 + r() * 0.25);
      const hue = 40 + r() * 10;
      const light = 45 + r() * 20;
      g.strokeStyle = `hsl(${hue}, 55%, ${light}%)`;
      g.lineWidth = 1 + r();
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + lean * 0.3, (h + top) / 2, x + lean, top);
      g.stroke();
      g.fillStyle = `hsl(${hue - 4}, 60%, ${light - 8}%)`;
      g.beginPath();
      g.ellipse(x + lean, top + 5, 2, 7, lean * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// Maïs : tiges épaisses, longues feuilles retombantes, panicule au sommet.
export function maizeTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    const r = rng(22);
    for (let i = 0; i < 9; i++) {
      const x = 8 + r() * (w - 16);
      const top = h * (0.04 + r() * 0.12);
      g.strokeStyle = `hsl(${85 + r() * 15}, 45%, ${28 + r() * 10}%)`;
      g.lineWidth = 3 + r() * 2;
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + (r() - 0.5) * 6, top);
      g.stroke();
      for (let k = 0; k < 7; k++) {
        const y = h - ((k + 1) * (h - top)) / 8;
        const dir = r() < 0.5 ? -1 : 1;
        const len = 25 + r() * 30;
        g.strokeStyle = `hsl(${80 + r() * 20}, 50%, ${30 + r() * 15}%)`;
        g.lineWidth = 2 + r() * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + dir * len * 0.6, y - 18, x + dir * len, y + 10 + r() * 15);
        g.stroke();
      }
      g.strokeStyle = 'hsl(45, 40%, 65%)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x + (r() - 0.5) * 14, top - 6 - r() * 8);
        g.stroke();
      }
    }
  });
}
