import { PHYSICS } from './game-config';

/**
 * Fixed-timestep game loop (the classic "Fix Your Timestep" pattern).
 *
 * The screen is redrawn once per animation frame (~60 FPS), but physics always
 * advances in identical dt-sized steps. Time left over between steps is carried
 * in an accumulator, and passed to render() as alpha (0..1) so drawing can
 * interpolate smoothly between the last two physics states.
 */
export class GameLoop {
  private rafId = 0;
  private lastTime = 0;
  private accumulator = 0;

  constructor(
    private readonly dt: number,
    private readonly update: (dt: number) => void,
    private readonly render: (alpha: number) => void,
  ) {}

  start(): void {
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  private readonly frame = (now: number): void => {
    // Clamp long frames so we never try to "catch up" on seconds of simulation.
    const frameTime = Math.min((now - this.lastTime) / 1000, PHYSICS.maxFrameTime);
    this.lastTime = now;
    this.accumulator += frameTime;

    while (this.accumulator >= this.dt) {
      this.update(this.dt);
      this.accumulator -= this.dt;
    }

    this.render(this.accumulator / this.dt);
    this.rafId = requestAnimationFrame(this.frame);
  };
}
