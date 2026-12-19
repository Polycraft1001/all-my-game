// Entrées clavier + manette → actions normalisées. Lu une fois par pas physique.
// KeyboardEvent.code = position physique de la touche : 'KeyW' = Z sur AZERTY (W sur QWERTY),
// 'KeyA' = Q sur AZERTY. ZQSD (AZERTY) et WASD (QWERTY) marchent donc sans réglage.
const BINDINGS = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
};
const BLOCKED = new Set(Object.values(BINDINGS).flat()); // empêche le défilement de la page
const DEADZONE = 0.12; // zone morte du stick
const PAD_ACTION_BUTTONS = [4, 5]; // LB, RB → codes virtuels 'Pad4', 'Pad5' (voir CONFIG.keys)

export class Input {
  constructor() {
    this.down = new Set();    // touches enfoncées
    this.pressed = new Set(); // appuis pas encore « consommés »
    this.padDown = new Set(); // boutons d'action manette enfoncés (détection d'appui)
    this.state = { throttle: 0, brake: 0, steer: 0, handbrake: false, gamepad: false };

    window.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  // steer : -1 (gauche) … +1 (droite). throttle / brake : 0 … 1.
  update() {
    const on = (action) => BINDINGS[action].some((code) => this.down.has(code));
    const s = this.state;
    s.throttle = on('throttle') ? 1 : 0;
    s.brake = on('brake') ? 1 : 0;
    s.steer = (on('right') ? 1 : 0) - (on('left') ? 1 : 0);
    s.handbrake = on('handbrake');

    const pad = readGamepad();
    s.gamepad = !!pad;
    if (pad) {
      s.throttle = Math.max(s.throttle, pad.throttle);
      s.brake = Math.max(s.brake, pad.brake);
      if (Math.abs(pad.steer) > Math.abs(s.steer)) s.steer = pad.steer;
      s.handbrake = s.handbrake || pad.handbrake;
      for (const b of PAD_ACTION_BUTTONS) {
        const isDown = !!pad.buttons[b];
        if (isDown && !this.padDown.has(b)) this.pressed.add(`Pad${b}`);
        if (isDown) this.padDown.add(b);
        else this.padDown.delete(b);
      }
    }
    return s;
  }

  // Vrai une seule fois par appui (touches d'action : caméra, remise sur roues…). codes : code ou tableau.
  consume(codes) {
    const hits = [].concat(codes).map((code) => this.pressed.delete(code));
    return hits.includes(true);
  }
}

// Manette (disposition « standard » Xbox/PlayStation) : stick gauche = direction,
// RT = accélérer, LT = freiner, A ou B = frein à main, LB/RB = rapports.
function readGamepad() {
  if (!navigator.getGamepads) return null;
  const gp = Array.from(navigator.getGamepads()).find((p) => p && p.connected);
  if (!gp) return null;
  const x = gp.axes[0] ?? 0;
  const steer = Math.abs(x) < DEADZONE ? 0 : (x - Math.sign(x) * DEADZONE) / (1 - DEADZONE);
  return {
    steer,
    throttle: gp.buttons[7]?.value ?? 0,
    brake: gp.buttons[6]?.value ?? 0,
    handbrake: !!(gp.buttons[0]?.pressed || gp.buttons[1]?.pressed),
    buttons: gp.buttons.map((b) => b.pressed),
  };
}
