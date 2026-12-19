// Panneau debug (étape 0.5). Touche configurable dans CONFIG.debug.toggleKey.
// Exposé dans window.__debug pour inspection depuis la console.
export class DebugPanel {
  constructor({ toggleKey, startVisible }) {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', top: '12px', right: '12px',
      color: '#0f0', font: '12px/1.4 ui-monospace, monospace',
      background: 'rgba(0, 0, 0, 0.6)', padding: '8px 10px', borderRadius: '6px',
      whiteSpace: 'pre', pointerEvents: 'none', minWidth: '180px',
    });
    document.body.appendChild(this.el);

    this.visible = startVisible;
    this.#applyVisibility();
    window.addEventListener('keydown', (e) => {
      if (e.code === toggleKey && !e.repeat) {
        this.visible = !this.visible;
        this.#applyVisibility();
      }
    });

    this.frames = 0;
    this.elapsed = 0;
    this.fps = 0;
    window.__debug = this;
  }

  // info : objet { libellé: valeur } fourni par le jeu à chaque frame.
  update(frameDt, info) {
    this.frames++;
    this.elapsed += frameDt;
    if (this.elapsed < 0.25) return; // rafraîchi 4 fois par seconde

    this.fps = this.frames / this.elapsed;
    const frameMs = (this.elapsed / this.frames) * 1000;
    this.frames = 0;
    this.elapsed = 0;
    if (!this.visible) return;

    const lines = { FPS: this.fps.toFixed(0), 'Frame (ms)': frameMs.toFixed(1), ...info };
    this.el.textContent = Object.entries(lines).map(([k, v]) => `${k}: ${v}`).join('\n');
  }

  #applyVisibility() {
    this.el.style.display = this.visible ? 'block' : 'none';
  }
}
