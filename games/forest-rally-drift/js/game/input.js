import { CAM_NAMES } from '../config.js';
import { G, inp } from '../state.js';
import { clamp } from '../utils.js';
import { resumeAudio } from '../audio.js';
import { showMsg } from '../ui/hud.js';
import { toggleCopilot } from './copilot.js';
import { resetCar } from './physics.js';
import { NET, netJoin } from '../net/multiplayer.js';

// =====================================================================
//  COMMANDES (clavier + première manette branchée)
// =====================================================================
const keys = {};
const hooks = { choose: null };

export function cycleCam() { G.camMode = (G.camMode + 1) % 4; showMsg(CAM_NAMES[G.camMode], 0.8, '#9fe3ff'); }
export function restart() { sessionStorage.setItem('frd_restart', String(G.curTrack)); location.reload(); }

// main.js fournit la fonction "choose" (lancer un circuit) pour les touches 1 à 4
export function initInput(h) {
  Object.assign(hooks, h);
  addEventListener('keydown', e => {
    resumeAudio();
    if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter' || e.code === 'NumpadEnter') netJoin(); return; }
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (G.state === 'menu' && !NET.client && /^Digit[1-4]$/.test(e.code) && hooks.choose) hooks.choose(+e.code.slice(5) - 1);
    if (!G.T) return;
    if (e.code === 'KeyR') resetCar(false);
    if (e.code === 'KeyC') cycleCam();
    if (e.code === 'KeyM') { G.muted = !G.muted; if (G.muted && window.speechSynthesis) speechSynthesis.cancel(); }
    if (e.code === 'KeyN') toggleCopilot();
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && G.state === 'done') restart();
    if (e.code === 'Escape') location.reload();
  });
  addEventListener('keyup', e => keys[e.code] = false);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}

const kUp = () => keys.KeyW || keys.ArrowUp, kDown = () => keys.KeyS || keys.ArrowDown;
const kLeft = () => keys.KeyA || keys.ArrowLeft, kRight = () => keys.KeyD || keys.ArrowRight;

// état des commandes, lu une fois par image
const gpPrev = {};
export function readInput() {
  let thr = kUp() ? 1 : 0, brk = kDown() ? 1 : 0, steer = (kLeft() ? 1 : 0) - (kRight() ? 1 : 0);
  let hb = !!keys.Space, nitro = !!(keys.ShiftLeft || keys.ShiftRight);
  let gp = null;
  try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected) { gp = g; break; } } catch (e) { gp = null; }
  if (gp) {
    const b = k => { const x = gp.buttons[k]; return x ? (x.value || (x.pressed ? 1 : 0)) : 0; };
    const ax = gp.axes[0] || 0;
    if (Math.abs(ax) > 0.12) steer -= Math.sign(ax) * (Math.abs(ax) - 0.12) / 0.88;
    if (b(14) > 0.5) steer += 1;
    if (b(15) > 0.5) steer -= 1;
    if (b(7) > 0.05) thr = Math.max(thr, b(7));
    if (b(6) > 0.05) brk = Math.max(brk, b(6));
    if (b(0) > 0.5) hb = true;
    if (b(1) > 0.5 || b(2) > 0.5 || b(5) > 0.5) nitro = true;
    const edge = k => { const on = b(k) > 0.5, was = gpPrev[k]; gpPrev[k] = on; return on && !was; };
    if (edge(3) && G.T) cycleCam();
    if (edge(8) && G.T) resetCar(false);
    if (edge(9) && G.state === 'done') restart();
    if (edge(4) && G.T) toggleCopilot();
  }
  inp.thr = thr; inp.brk = brk; inp.steer = clamp(steer, -1, 1); inp.hb = hb; inp.nitro = nitro;
}
