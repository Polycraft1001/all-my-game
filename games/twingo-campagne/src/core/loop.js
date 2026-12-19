// Boucle de jeu à pas fixe (accumulateur).
// update(dt) est appelé 0..n fois par frame avec dt = fixedDt.
// render(frameDt, alpha) est appelé une fois par frame ; alpha ∈ [0,1[ sert à interpoler.
export class FixedStepLoop {
  constructor({ fixedDt, maxSubSteps, update, render }) {
    this.fixedDt = fixedDt;
    this.maxSubSteps = maxSubSteps;
    this.update = update;
    this.render = render;
    this.accumulator = 0;
    this.lastTime = null;
    this.stepsLastFrame = 0;
  }

  start(renderer) {
    renderer.setAnimationLoop((timeMs) => this.#frame(timeMs));
  }

  stop(renderer) {
    renderer.setAnimationLoop(null);
    this.lastTime = null;
  }

  #frame(timeMs) {
    const now = timeMs / 1000;
    if (this.lastTime === null) this.lastTime = now;
    const rawDt = now - this.lastTime;
    this.lastTime = now;

    // Après un onglet inactif, on ne rattrape pas des secondes de simulation.
    this.accumulator += Math.min(rawDt, this.fixedDt * this.maxSubSteps);

    let steps = 0;
    while (this.accumulator >= this.fixedDt) {
      this.update(this.fixedDt);
      this.accumulator -= this.fixedDt;
      steps++;
    }
    this.stepsLastFrame = steps;

    this.render(rawDt, this.accumulator / this.fixedDt);
  }
}
