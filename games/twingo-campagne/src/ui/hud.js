// HUD minimal (bas droite) : rapport, vitesse, compte-tours, préparation, mode de boîte, sol.
// Version provisoire de l'étape 7.1 (le vrai HUD viendra avec le score de chaos).
export class Hud {
  constructor() {
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'fixed', right: '16px', bottom: '16px', minWidth: '210px',
      color: '#fff', font: '14px/1.3 system-ui, sans-serif', textAlign: 'right',
      background: 'rgba(0, 0, 0, 0.45)', padding: '10px 14px', borderRadius: '8px', pointerEvents: 'none',
    });
    el.innerHTML = `
      <div data-k="gear" style="font-size:44px;font-weight:700;line-height:1">1</div>
      <div data-k="speed" style="font-size:20px"></div>
      <div style="height:8px;background:#333;border-radius:4px;margin:6px 0;overflow:hidden">
        <div data-k="bar" style="height:100%;width:0;background:#4caf50"></div>
      </div>
      <div data-k="rpm"></div>
      <div data-k="info" style="opacity:0.8;font-size:12px"></div>`;
    document.body.appendChild(el);
    this.f = {};
    el.querySelectorAll('[data-k]').forEach((n) => { this.f[n.dataset.k] = n; });
  }

  update({ gear, speedKmh, rpm, shiftRpm, limiter, auto, prep, surface, sound }) {
    const f = this.f;
    f.gear.textContent = gear;
    f.speed.textContent = `${Math.round(Math.abs(speedKmh))} km/h`;
    f.bar.style.width = `${Math.min(100, (rpm / limiter) * 100).toFixed(1)}%`;
    f.bar.style.background = rpm >= shiftRpm ? '#e53935' : '#4caf50';
    f.rpm.textContent = `${Math.round(rpm / 50) * 50} tr/min`;
    f.info.textContent = `${prep} · boîte ${auto ? 'auto' : 'manuelle'} · ${surface}${sound ? '' : ' · son coupé'}`;
  }
}
