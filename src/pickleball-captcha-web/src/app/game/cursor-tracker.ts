import { PHYSICS } from './game-config';
import { Vec2 } from './math';

/**
 * Turns raw, jittery pointer events into stable kinematics.
 *
 * Pointer events arrive at irregular times (60–1000 Hz depending on the mouse),
 * so we only *store* the latest position when an event fires, and *measure* it
 * once per fixed physics step. Velocity and acceleration are then smoothed with
 * an exponential moving average (EMA) so single-step spikes don't dominate.
 */
export class CursorTracker {
  readonly position: Vec2 = { x: 0, y: 0 };
  readonly velocity: Vec2 = { x: 0, y: 0 }; // smoothed, world px/s
  readonly acceleration: Vec2 = { x: 0, y: 0 }; // smoothed, world px/s²
  peakAcceleration = 0;

  private readonly raw: Vec2 = { x: 0, y: 0 };
  private hasInput = false;

  /** Called from pointer events. Cheap on purpose: no math here. */
  setRawPosition(x: number, y: number): void {
    this.raw.x = x;
    this.raw.y = y;
    if (!this.hasInput) {
      this.position.x = x;
      this.position.y = y;
      this.hasInput = true;
    }
  }

  /** Called once per fixed physics step. */
  step(dt: number): void {
    if (!this.hasInput) return;
    const vAlpha = smoothingFactor(dt, PHYSICS.velocitySmoothingMs);
    const aAlpha = smoothingFactor(dt, PHYSICS.accelSmoothingMs);

    // 1. Raw velocity: how far the cursor moved during this step.
    const rawVx = (this.raw.x - this.position.x) / dt;
    const rawVy = (this.raw.y - this.position.y) / dt;
    this.position.x = this.raw.x;
    this.position.y = this.raw.y;

    // 2. Smooth the velocity, remembering the previous smoothed value.
    const oldVx = this.velocity.x;
    const oldVy = this.velocity.y;
    this.velocity.x += (rawVx - oldVx) * vAlpha;
    this.velocity.y += (rawVy - oldVy) * vAlpha;

    // 3. Acceleration = change in the *smoothed* velocity, then smoothed again.
    this.acceleration.x += ((this.velocity.x - oldVx) / dt - this.acceleration.x) * aAlpha;
    this.acceleration.y += ((this.velocity.y - oldVy) / dt - this.acceleration.y) * aAlpha;

    this.peakAcceleration = Math.max(
      this.peakAcceleration,
      Math.hypot(this.acceleration.x, this.acceleration.y),
    );
  }
}

/** EMA weight for a time constant τ, independent of step size: 1 − e^(−dt/τ). */
function smoothingFactor(dt: number, tauMs: number): number {
  return 1 - Math.exp(-dt / (tauMs / 1000));
}
