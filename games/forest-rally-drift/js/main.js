import * as THREE from 'three';
import { TRACKS, QUALITIES, DIFFS, nightOf } from './config.js';
import { G } from './state.js';
import { $, fmt, rng, mulberry32, clamp } from './utils.js';
import { renderer, scene, camera, composer, bloomPass, gradePass, applyQuality, autoResolution } from './core/renderer.js';
import { HD, loadHD } from './core/assets.js';
import { windU, boostTex } from './core/textures.js';
import { W, buildTrack, buildTVCams } from './world/track.js';
import { buildAtmosphere, tuneMaterials, buildWater, buildNightLamps } from './world/environment.js';
import { buildGround, buildRoad, buildJumps, buildBoosts } from './world/terrain.js';
import { buildCrowds, updateCrowd, buildDecor, buildForestLegacy, splitInstanced } from './world/decor.js';
import { buildForest, updateForest } from './world/forest.js';
import { buildWeather, updateWeather } from './fx/particles.js';
import { buildCar } from './car/car.js';
import { initAudio, beep } from './audio.js';
import { initInput, readInput } from './game/input.js';
import { physics, resetCar } from './game/physics.js';
import { AI, buildAI, updateAI } from './game/ai.js';
import { buildBestGhost, updateBestGhost } from './game/ghost.js';
import { gameLogic, renderResults } from './game/logic.js';
import { buildNotes, updateNotes } from './game/copilot.js';
import { visuals } from './game/visuals.js';
import { showMsg, setLights, drawTacho, buildMinimap, drawMinimap } from './ui/hud.js';
import { NET, initNet, netTrySetup, netLoaded, netUpdate } from './net/multiplayer.js';

// =====================================================================
//  MENU
// =====================================================================
TRACKS.forEach((t, i) => {
  const b = parseFloat(localStorage.getItem('frd_best_' + t.id)), bn = parseFloat(localStorage.getItem('frd_best_' + t.id + '_nuit'));
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = `<div class="sw" style="background:${t.sw}"></div><h3>${t.name}<span class="key">${i + 1}</span></h3><p>${t.desc}</p><p>Record ☀ <b>${b ? fmt(b) : '--'}</b> · ☾ <b>${bn ? fmt(bn) : '--'}</b></p>`;
  d.onclick = () => { if (!NET.client) choose(i); };
  $('cards').appendChild(d);
});

// boutons mode / difficulté / qualité / ambiance
function drawOpts() {
  const mk = (row, label, on, click) => { const b = document.createElement('button'); b.className = 'opt' + (on ? ' on' : ''); b.textContent = label; b.onclick = click; $(row).appendChild(b); };
  for (const r of ['mRow', 'dRow', 'qRow', 'nRow']) $(r).querySelectorAll('.opt').forEach(e => e.remove());
  for (const [lbl, v] of [['🏁 Course (3 pilotes IA)', 'course'], ['⏱ Contre-la-montre + fantôme', 'libre']])
    mk('mRow', lbl, G.MODE === v, () => { G.MODE = v; localStorage.setItem('frd_mode', v); drawOpts(); });
  for (const k in DIFFS) mk('dRow', DIFFS[k].name, G.DIFF === k, () => { G.DIFF = k; localStorage.setItem('frd_diff', k); drawOpts(); });
  $('dRow').style.display = G.MODE === 'course' ? '' : 'none';
  for (const k in QUALITIES) mk('qRow', QUALITIES[k].name, k === G.QK, () => { G.QK = k; G.Q = QUALITIES[k]; localStorage.setItem('frd_q', k); drawOpts(); });
  for (const [lbl, v] of [['☀ Jour', false], ['☾ Nuit', true]]) mk('nRow', lbl, v === G.NIGHT, () => { G.NIGHT = v; localStorage.setItem('frd_night', v ? '1' : '0'); drawOpts(); });
  $('qHint').textContent = (G.MODE === 'course' ? '3 tours contre 3 pilotes IA. ' : 'Tours libres : bats le fantôme de ton record. ') + G.Q.hint + (G.NIGHT ? ' · Nuit : phares, lampadaires, étoiles et lucioles.' : '');
}
drawOpts();

// =====================================================================
//  LANCEMENT D'UN CIRCUIT
// =====================================================================
let choosing = false;
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

async function choose(i) {
  if (choosing) return; choosing = true;
  G.curTrack = i;
  if (NET.host) { NET.track = i; netTrySetup(); }
  initAudio();
  $('cards').style.display = 'none'; $('controls').style.display = 'none'; $('opts').style.display = 'none'; $('online').style.display = 'none'; $('loading').style.display = 'block';
  applyQuality();
  try { await loadHD(TRACKS[i].id, G.NIGHT); } catch (e) { console.warn('Assets HD ignorés :', e); }
  await new Promise(r => setTimeout(r, 50));
  buildWorld(i);

  // OPTIM : préparation de tous les shaders AVANT le départ (plus de saccade au GO).
  // On compile pour la cible du post-processing (mêmes réglages que pendant la course).
  try {
    if (renderer.compileAsync) {
      const sub = $('loadSub'); sub.style.display = 'block'; sub.textContent = 'Préparation des shaders…';
      renderer.setRenderTarget(composer.readBuffer);
      const p = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await withTimeout(p, 8000);
    }
  } catch (e) { renderer.setRenderTarget(null); console.warn('Précompilation ignorée :', e); }

  $('menu').style.display = 'none';
  if (NET.on) netLoaded(); else { G.state = 'countdown'; G.countdown = 3.99; G.lastCd = 4; }
}

function buildWorld(i) {
  const T = G.T = G.NIGHT ? nightOf(TRACKS[i]) : TRACKS[i];
  rng.fn = mulberry32(T.seed); // même forêt à chaque partie
  buildAtmosphere();
  buildTrack();
  buildGround();
  buildRoad();
  buildJumps();
  buildTVCams();
  buildNotes();
  buildBoosts();
  buildCrowds();
  buildDecor();
  // forêt réaliste (LOD + impostors) ; en cas de problème on retombe sur l'ancienne forêt
  try { buildForest(); } catch (e) { console.warn('Forêt réaliste indisponible, forêt simple utilisée :', e); buildForestLegacy(); }
  buildWater();
  buildWeather();
  buildNightLamps();
  splitInstanced();
  buildCar();
  buildAI();
  buildBestGhost();
  buildMinimap();
  tuneMaterials();
  gradePass.uniforms.uNight.value = T.night ? 1 : 0;
  if (T.night) { bloomPass.strength = 0.55; bloomPass.threshold = 0.75; }
  rng.fn = Math.random;
  G.best = parseFloat(localStorage.getItem('frd_best_' + T.id)) || 0;
  $('best').textContent = G.best ? fmt(G.best) : '--';
  $('trackName').textContent = T.name.toUpperCase() + (AI.length ? ' · ' + DIFFS[G.DIFF].name.toUpperCase() : '');
  $('posLine').style.display = AI.length ? 'inline' : 'none';
  resetCar(true);
  camera.position.set(Math.sin(0), 0, 0);
}

initInput({ choose });
initNet({ choose });

// =====================================================================
//  BOUCLE PRINCIPALE
// =====================================================================
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!G.T) return;
  G.elapsed += dt;
  readInput();
  if (G.state === 'countdown') {
    G.countdown -= dt;
    const n = Math.floor(G.countdown);
    if (n !== G.lastCd) {
      G.lastCd = n;
      if (n > 0) { showMsg(String(n), 0.9, '#ffcf3a'); setLights(4 - n); beep(440, 0.18); }
      else { showMsg('GO !', 1, '#5aff7a'); G.state = 'race'; G.lapTime = 0; setLights('go'); beep(880, 0.5); G.lightsT = 1.3; }
    }
  }
  if (G.lightsT > 0) { G.lightsT -= dt; if (G.lightsT <= 0) $('lights').style.display = 'none'; }
  for (let k = 0; k < 3; k++) physics(dt / 3);
  const info = gameLogic(dt);
  updateAI(dt);
  updateBestGhost();
  updateNotes(dt, info.speed);
  visuals(dt, info);
  updateCrowd(G.elapsed);
  updateWeather(G.elapsed);
  netUpdate(dt);
  drawMinimap();
  drawTacho();
  if (G.state === 'done' && $('results').style.display === 'block') { G.resT -= dt; if (G.resT <= 0) { G.resT = 0.5; renderResults(); } }
  if (G.msgTimer > 0) { G.msgTimer -= dt; if (G.msgTimer <= 0) $('msg').style.opacity = 0; }
  windU.value = G.elapsed;
  boostTex.offset.y = -((G.elapsed * 1.4) % 1); // les chevrons défilent vers l'avant
  W.sky.position.copy(camera.position);
  W.sky.material.uniforms.time.value = G.elapsed;
  if (W.water) W.water.material.uniforms.time.value = G.elapsed;
  gradePass.uniforms.uSpeed.value = Math.max(clamp((info.speed - 15) / 30, 0, 1), Math.min(1, S_boostK()));
  gradePass.uniforms.uTime.value = G.elapsed % 100;
  updateForest(); // vrais arbres seulement près de la caméra
  composer.render();
  perfTick();
}
// intensité du flou pendant boost / nitro
import { S } from './state.js';
function S_boostK() { return Math.min(1, S.boost / 0.4) * (S.nitroOn ? 1.1 : 0.9); }

// mesure des FPS (affichage avec F) + ajustement automatique de la résolution
let pfStart = performance.now(), pfN = 0, showFps = false;
function perfTick() {
  pfN++;
  const now = performance.now(), el = (now - pfStart) / 1000;
  if (el < 2) return;
  const fps = pfN / el; pfStart = now; pfN = 0;
  if (G.state === 'race' || G.state === 'done') autoResolution(fps);
  if (showFps) $('fps').textContent = `${fps.toFixed(0)} FPS · ${G.Q.name} · rés. ${Math.round(G.prCur * 100)} %` + (HD.hdri || HD.ground ? ' · HD' : '');
}
addEventListener('keydown', e => { if (e.code === 'KeyF') { showFps = !showFps; $('fps').style.display = showFps ? 'block' : 'none'; } });

// "Rejouer" depuis l'écran de résultats : on relance directement le même circuit
const RS = sessionStorage.getItem('frd_restart');
if (RS !== null) { sessionStorage.removeItem('frd_restart'); const i = +RS; if (i >= 0 && i < TRACKS.length) choose(i); }
loop();
