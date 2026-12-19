// Moteur + boîte de vitesses : régime, courbe de couple, rapports, embrayage simplifié, rupteur.
// Entrée : pédale 0..1 et vitesse du véhicule. Sortie : force aux roues motrices + frein moteur (N).
// Embrayage fermé : le régime suit les roues. Exceptions : démarrage en 1re / R (patinage d'embrayage),
// passage de rapport (aucun couple pendant shiftTime) et point mort.
const RPM_TO_RAD = (2 * Math.PI) / 60;
const AUTO_DOWN_RPM = 1700; // boîte auto : rétrograde sous ce régime
const AUTO_MIN_UP_RPM = 1800; // boîte auto : ne monte pas si le rapport suivant tombe sous ce régime
const AUTO_LIGHT_UP_RPM = 2800; // boîte auto : régime de passage à faible charge

// Couple (N·m) interpolé dans une courbe [[tr/min, N·m], …].
export function torqueAt(curve, rpm) {
  if (rpm <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [r1, t1] = curve[i];
    if (rpm <= r1) {
      const [r0, t0] = curve[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return curve[curve.length - 1][1];
}

export class Gearbox {
  constructor(prep) {
    this.auto = true; // boîte automatique (sinon séquentielle manuelle)
    this.gear = 1;    // -1 = marche arrière, 0 = point mort, 1..n
    this.setPrep(prep);
  }

  // Change de moteur/boîte (préparation). Garde le rapport engagé si possible.
  setPrep(prep) {
    this.engine = prep.engine;
    this.box = prep.gearbox;
    this.gear = Math.min(this.gear, this.box.ratios.length);
    this.rpm = this.engine.idle;
    this.shiftTimer = 0;  // s restantes de passage de rapport
    this.limiter = false; // rupteur actif (coupure d'injection)
    this.load = 0;        // charge moteur 0..1 (son)
    this.torque = 0;      // couple moteur actuel (N·m)
    this.speed = 0;
    this.wheelRadius = 0.3;
  }

  get gearCount() { return this.box.ratios.length; }
  get shifting() { return this.shiftTimer > 0; }
  get label() {
    if (this.gear === -1) return 'R';
    return this.gear === 0 ? 'N' : String(this.gear);
  }

  // Rapport total (boîte × pont) du rapport donné.
  ratio(gear = this.gear) {
    if (gear === 0) return 0;
    return (gear === -1 ? this.box.reverse : this.box.ratios[gear - 1]) * this.box.final;
  }

  // Régime imposé par les roues sur un rapport donné (tr/min).
  wheelRpm(gear = this.gear) {
    return (Math.abs(this.speed) / this.wheelRadius) * this.ratio(gear) / RPM_TO_RAD;
  }

  shiftUp() {
    if (this.shifting) return false;
    if (this.gear < 1) return this.#shiftTo(1);
    return this.gear < this.gearCount ? this.#shiftTo(this.gear + 1) : false;
  }

  // Rétrogradage refusé s'il ferait dépasser le rupteur (protection moteur).
  shiftDown() {
    if (this.shifting || this.gear <= 1) return false;
    if (this.wheelRpm(this.gear - 1) > this.engine.limiter) return false;
    return this.#shiftTo(this.gear - 1);
  }

  // 1re et marche arrière : engagées automatiquement à l'arrêt, même en mode manuel.
  engage(gear) {
    if (this.gear !== gear) this.#shiftTo(gear);
  }

  // Un pas physique. speed = vitesse avant signée (m/s).
  // Retourne { force (N, + = vers l'avant), drag (N ≥ 0, frein moteur à appliquer comme freinage) }.
  update(dt, pedal, speed, wheelRadius) {
    const e = this.engine;
    this.speed = speed;
    this.wheelRadius = wheelRadius;
    if (this.auto) this.#autoShift(pedal);
    this.shiftTimer = Math.max(0, this.shiftTimer - dt);

    const ratio = this.ratio();
    const coupled = ratio !== 0 && !this.shifting;
    const wheelRpm = this.wheelRpm();

    if (coupled) {
      // Patinage d'embrayage au démarrage : le moteur monte vers launchRpm selon la pédale.
      const launch = this.gear === 1 || this.gear === -1;
      const slipTarget = launch ? e.idle + pedal * (e.launchRpm - e.idle) : e.idle;
      const slipRpm = this.rpm + (slipTarget - this.rpm) * Math.min(1, dt * 8);
      this.rpm = Math.max(wheelRpm, slipRpm);
    } else {
      // Débrayé : pendant un passage, le régime rejoint celui du nouveau rapport ; au point mort il suit la pédale.
      const free = e.idle + (this.limiter ? 0 : pedal) * (e.limiter + 300 - e.idle);
      const target = ratio !== 0 ? Math.max(wheelRpm, e.idle) : free;
      this.rpm += (target - this.rpm) * Math.min(1, dt * 12);
    }

    // Rupteur avec hystérésis : coupe à limiter, réinjecte sous limiter - limiterDrop (« rebond » au rupteur).
    if (this.rpm >= e.limiter) this.limiter = true;
    else if (this.rpm < e.limiter - e.limiterDrop) this.limiter = false;

    const throttle = this.limiter ? 0 : pedal;
    this.load = coupled ? throttle : 0;
    this.torque = coupled ? torqueAt(e.torque, this.rpm) * throttle : 0;
    const dir = this.gear === -1 ? -1 : 1;
    const force = (dir * this.torque * ratio * this.box.efficiency) / wheelRadius;

    // Frein moteur : frottements internes (N·m = a + b × tr/min / 1000) ramenés aux roues.
    let drag = 0;
    if (coupled && throttle === 0 && Math.abs(speed) > 1) {
      drag = ((e.friction[0] + (e.friction[1] * this.rpm) / 1000) * ratio) / wheelRadius;
    }
    return { force, drag };
  }

  // Boîte auto : à fond, monte au régime de passage (shiftRpm) ; à mi-pédale, plus tôt.
  // Rétrograde sous AUTO_DOWN_RPM, ou sous kickdownRpm pied au plancher. Ne touche pas à R.
  #autoShift(pedal) {
    if (this.shifting || this.gear < 1) return;
    const e = this.engine;
    if (Math.abs(this.speed) < 1.5 && this.gear > 1) {
      this.#shiftTo(1);
      return;
    }
    const upRpm = AUTO_LIGHT_UP_RPM + pedal * (e.shiftRpm - AUTO_LIGHT_UP_RPM);
    if (pedal > 0 && this.gear < this.gearCount && this.rpm >= upRpm
        && this.wheelRpm(this.gear + 1) > AUTO_MIN_UP_RPM) {
      this.#shiftTo(this.gear + 1);
      return;
    }
    const downRpm = pedal > 0.8 ? e.kickdownRpm : AUTO_DOWN_RPM;
    if (this.gear > 1 && this.rpm < downRpm && this.wheelRpm(this.gear - 1) < e.shiftRpm - 400) {
      this.#shiftTo(this.gear - 1);
    }
  }

  #shiftTo(gear) {
    this.gear = gear;
    this.shiftTimer = this.box.shiftTime;
    return true;
  }
}
