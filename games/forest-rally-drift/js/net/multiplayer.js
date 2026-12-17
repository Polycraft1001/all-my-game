import { TRACKS, LAPS } from '../config.js';
import { G, S } from '../state.js';
import { $, fmt } from '../utils.js';
import { initAudio } from '../audio.js';
import { cloneCar } from '../car/car.js';
import { showMsg } from '../ui/hud.js';
import { myProg } from '../game/logic.js';

// =====================================================================
//  MULTIJOUEUR EN LIGNE (PeerJS / WebRTC : connexion directe entre les 2 navigateurs)
//  L'hôte crée une partie -> code à 4 caractères ; l'autre joueur tape le code.
//  L'hôte choisit le circuit + jour/nuit, les 2 chargent, puis départ synchronisé.
// =====================================================================
export const NET = {
  on: false, host: false, client: false, joining: false, peer: null, conn: null, code: '', track: -1,
  setupSent: false, meLoaded: false, otherLoaded: false, started: false, lost: false,
  ghost: null, gWheels: [], snap: null, gSeen: false, gh: 0, gp: 0, gr: 0,
  oLap: 1, oProg: -1e9, sendT: 0, raceTime: 0, finished: false, oFinished: false, oTime: 0, boxTxt: ''
};
// main.js fournit "choose" (charger un circuit)
const hooks = { choose: null };
export function initNet(h) {
  Object.assign(hooks, h);
  $('btnHost').onclick = netHost;
  $('btnJoin').onclick = netJoin;
  $('codeIn').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
  addEventListener('beforeunload', () => { if (NET.peer) NET.peer.destroy(); });
}

const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PEER_PREFIX = 'forest-rally-drift-pc1001-';
const netNum = v => (typeof v === 'number' && isFinite(v)) ? v : 0;
const netInfo = (txt, color = '#fff') => { const e = $('onlineInfo'); e.textContent = txt; e.style.color = color; };
const netLock = on => { $('btnHost').disabled = $('btnJoin').disabled = $('codeIn').disabled = on; };
const netSend = m => { if (NET.conn && NET.conn.open) { try { NET.conn.send(m); } catch (e) { console.warn(e); } } };

function loadPeerJS() {
  if (window.Peer) return Promise.resolve();
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = ok; s.onerror = () => ko(new Error('PeerJS non chargé'));
    document.head.appendChild(s);
  });
}
function netErrText(err) {
  const t = err && err.type;
  if (t === 'peer-unavailable') return 'Code introuvable : vérifie le code (ton pote doit avoir créé la partie et rester sur la page).';
  if (t === 'browser-incompatible') return 'Ton navigateur ne gère pas WebRTC (essaie Chrome, Edge ou Firefox).';
  if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(t)) return 'Impossible de joindre le serveur de connexion (réseau filtré ?). Réessaie plus tard ou sur un autre réseau.';
  return 'Erreur de connexion (' + (t || 'inconnue') + ').';
}

// --- créer une partie (hôte) ---
export async function netHost() {
  if (NET.on || NET.joining) return;
  initAudio();
  NET.joining = true; netLock(true); netInfo('Connexion au serveur…');
  try { await loadPeerJS(); } catch (e) { NET.joining = false; netLock(false); return netInfo('Impossible de charger PeerJS : vérifie ta connexion internet.', '#ff7a5a'); }
  const open = n => {
    const code = Array.from({ length: 4 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
    const peer = new Peer(PEER_PREFIX + code);
    peer.on('open', () => {
      if (G.state !== 'menu') { peer.destroy(); return; } // le joueur a lancé une partie solo entre-temps
      NET.peer = peer; NET.code = code; NET.on = NET.host = true; NET.joining = false;
      $('codeBig').textContent = code; $('codeBig').style.display = 'block';
      netInfo('Donne ce code à ton pote, puis choisis le circuit ci-dessous (il le recevra automatiquement).', '#9fe3ff');
    });
    peer.on('connection', c => {
      if (NET.conn || NET.started) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
      netBind(c);
    });
    peer.on('error', err => {
      if (err.type === 'unavailable-id' && n < 5) { peer.destroy(); open(n + 1); return; }
      console.warn('PeerJS', err);
      if (!NET.on) { NET.joining = false; peer.destroy(); netLock(false); netInfo(netErrText(err), '#ff7a5a'); }
    });
  };
  open(0);
}

// --- rejoindre une partie avec un code ---
export async function netJoin() {
  if (NET.on || NET.joining) return;
  const code = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 4) return netInfo('Le code fait 4 caractères (ex. X7K2).', '#ff7a5a');
  initAudio();
  NET.joining = true; netLock(true); netInfo('Connexion à la partie ' + code + '…');
  const fail = txt => {
    NET.joining = false; NET.conn = null;
    if (NET.peer) { NET.peer.destroy(); NET.peer = null; }
    netLock(false); netInfo(txt, '#ff7a5a');
  };
  try { await loadPeerJS(); } catch (e) { return fail('Impossible de charger PeerJS : vérifie ta connexion internet.'); }
  const peer = new Peer(); NET.peer = peer;
  peer.on('open', () => {
    netBind(peer.connect(PEER_PREFIX + code, { reliable: true }));
    setTimeout(() => { if (NET.joining && !NET.on && NET.peer === peer) fail("Pas de réponse de l'hôte : vérifiez le code, ou le réseau bloque la connexion directe (Wi-Fi d'école…)."); }, 15000);
  });
  peer.on('error', err => { console.warn('PeerJS', err); if (!NET.on && NET.peer === peer) fail(netErrText(err)); });
}

function netBind(c) {
  c.on('open', () => {
    NET.conn = c; NET.lost = false;
    if (NET.host) {
      if (G.state === 'menu') netInfo('Ton pote est connecté ✔ Choisis le circuit !', '#5aff7a');
      netTrySetup();
    } else {
      NET.on = NET.client = true; NET.joining = false;
      $('cards').style.display = 'none';
      netInfo("Connecté ✔ L'hôte choisit le circuit…", '#5aff7a');
      netSend({ t: 'hello' });
    }
  });
  c.on('data', m => netMsg(c, m));
  c.on('close', () => netLost(c));
  c.on('error', e => { console.warn('Connexion', e); netLost(c); });
}

function netMsg(c, m) {
  if (c !== NET.conn || !m || typeof m !== 'object') return;
  switch (m.t) {
    case 's': // état de la voiture adverse
      NET.snap = { x: netNum(m.x), y: netNum(m.y), z: netNum(m.z), h: netNum(m.h), p: netNum(m.p), r: netNum(m.r), vx: netNum(m.vx), vz: netNum(m.vz), st: netNum(m.st), v: netNum(m.v), t: performance.now() };
      NET.oLap = netNum(m.l); NET.oProg = netNum(m.pg);
      break;
    case 'setup': // le client reçoit le circuit choisi par l'hôte
      if (NET.client && NET.track < 0) {
        const i = Math.max(0, Math.min(TRACKS.length - 1, Math.floor(netNum(m.track))));
        NET.track = i; G.NIGHT = !!m.night;
        netInfo('Circuit : ' + TRACKS[i].name + (G.NIGHT ? ' (nuit)' : '') + ' · chargement…', '#5aff7a');
        if (hooks.choose) hooks.choose(i);
      }
      break;
    case 'ready': if (NET.host) { NET.otherLoaded = true; netTryGo(); } break;
    case 'go': if (NET.client && !NET.started) netStart(); break;
    case 'fin':
      if (!NET.oFinished) {
        NET.oFinished = true; NET.oTime = netNum(m.time);
        if (NET.finished) netResult(); else showMsg("L'ADVERSAIRE A FINI ! " + fmt(NET.oTime), 2.5, '#ff7a5a');
      }
      break;
    case 'full': netInfo('Cette partie est déjà complète ou a déjà commencé.', '#ff7a5a'); break;
  }
}

function netLost(c) {
  if (c !== NET.conn) return;
  NET.conn = null; NET.setupSent = false; NET.otherLoaded = false; NET.snap = null; NET.gSeen = false;
  if (NET.ghost) NET.ghost.visible = false;
  if (G.state === 'menu') {
    if (NET.host) netInfo("Ton pote s'est déconnecté. Il peut revenir avec le même code.", '#ff7a5a');
    else { // le client revient à l'état de départ
      NET.on = NET.client = false; NET.track = -1;
      if (NET.peer) { NET.peer.destroy(); NET.peer = null; }
      $('cards').style.display = ''; netLock(false); netInfo("Connexion perdue avec l'hôte.", '#ff7a5a');
    }
  } else { NET.lost = true; showMsg('ADVERSAIRE DÉCONNECTÉ', 2.5, '#ff7a5a'); }
}

export function netTrySetup() {
  if (NET.host && NET.conn && NET.track >= 0 && !NET.setupSent) { netSend({ t: 'setup', track: NET.track, night: G.NIGHT }); NET.setupSent = true; }
}
// appelé quand le circuit est construit chez moi
export function netLoaded() {
  NET.meLoaded = true; G.state = 'waiting';
  buildGhost();
  if (NET.client) netSend({ t: 'ready' });
  netTryGo();
}
function netTryGo() {
  if (NET.host && NET.meLoaded && NET.otherLoaded && !NET.started && NET.conn) { netSend({ t: 'go' }); netStart(); }
}
function netStart() { NET.started = true; NET.raceTime = 0; G.state = 'countdown'; G.countdown = 3.99; G.lastCd = 4; }
export function netFinish() {
  NET.finished = true;
  netSend({ t: 'fin', time: NET.raceTime });
  if (NET.oFinished) netResult(); else showMsg('🏆 1er ! ' + fmt(NET.raceTime), 3, '#5aff7a');
}
function netResult() {
  const win = NET.raceTime <= NET.oTime;
  showMsg((win ? '🏆 VICTOIRE ! ' : '2e PLACE · ') + fmt(NET.raceTime), 4, win ? '#5aff7a' : '#ffcf3a');
}

// voiture de l'adversaire : copie de la nôtre, peinte en bleu, sans phares (performances)
function buildGhost() {
  if (NET.ghost) return;
  const { g, wheels: ws } = cloneCar(0x2a7bff, 'ADVERSAIRE');
  NET.gWheels = ws;
  NET.ghost = g;
}

export function netUpdate(dt) {
  if (!NET.on) return;
  if (G.state === 'race' && NET.started && !NET.finished) NET.raceTime += dt;
  // envoi de mon état ~20 fois par seconde
  NET.sendT -= dt;
  if (NET.meLoaded && NET.sendT <= 0) {
    NET.sendT = 0.05;
    const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
    netSend({ t: 's', x: r2(S.x), y: r2(S.y), z: r2(S.z), h: r3(S.h), p: r3(S.pitch), r: r3(S.roll), vx: r2(S.vx), vz: r2(S.vz), st: r2(S.steer), v: r2(S.vF), l: G.lap, pg: Math.round(myProg() * 100) / 100 });
  }
  // voiture adverse : extrapolation courte + lissage
  const g = NET.ghost, s = NET.snap;
  if (g && s && NET.conn) {
    const k = Math.min(0.25, (performance.now() - s.t) / 1000);
    const tx = s.x + s.vx * k, tz = s.z + s.vz * k;
    if (!NET.gSeen || Math.hypot(tx - g.position.x, tz - g.position.z) > 25) {
      g.position.set(tx, s.y, tz); NET.gh = s.h; NET.gp = s.p; NET.gr = s.r; NET.gSeen = true;
    }
    const a = 1 - Math.exp(-dt * 14);
    g.position.x += (tx - g.position.x) * a; g.position.y += (s.y - g.position.y) * a; g.position.z += (tz - g.position.z) * a;
    NET.gh += Math.atan2(Math.sin(s.h - NET.gh), Math.cos(s.h - NET.gh)) * a;
    NET.gp += (s.p - NET.gp) * a; NET.gr += (s.r - NET.gr) * a;
    g.rotation.set(NET.gp, NET.gh, NET.gr, 'YXZ');
    for (const w of NET.gWheels) { if (w.front) w.pivot.rotation.y = s.st * 0.5; w.spin.rotation.x += s.v * dt / 0.4; }
    g.visible = true;
  }
  // bandeau d'info en haut de l'écran
  let txt = '';
  if (G.state !== 'menu') {
    if (NET.lost && !NET.conn) txt = '👥 Adversaire déconnecté · Échap = menu';
    else if (!NET.started) txt = NET.host ? (NET.conn ? '👥 Ton pote charge le circuit…' : '👥 Code ' + NET.code + ' · en attente de ton pote…') : '👥 En attente du départ…';
    else {
      const first = myProg() >= NET.oProg;
      txt = '👥 ' + (first ? '1er' : '2e') + ' / 2 · Adversaire : tour ' + Math.max(1, Math.min(NET.oLap, LAPS)) + '/' + LAPS + (NET.oFinished ? ' (arrivé)' : '');
    }
  }
  if (txt !== NET.boxTxt) { NET.boxTxt = txt; const b = $('netBox'); b.textContent = txt; b.style.display = txt ? 'block' : 'none'; }
}
