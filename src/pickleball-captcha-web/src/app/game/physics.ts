import { COURT, PHYSICS } from './game-config';
import { Vec2, clamp, lerp } from './math';

/**
 * Turn the player's swing into an outgoing ball velocity (toward −y, the bot's side).
 *
 * - Speed grows with how fast the paddle moves toward the net (smoothed velocity)
 *   AND with how hard it is still accelerating at contact (smoothed acceleration),
 *   so a snappy swing beats a slow drift at the same speed.
 * - Direction depends on where the ball meets the paddle and on sideways paddle motion.
 *
 * @param contactOffset −1 (left edge of paddle) … +1 (right edge)
 */
export function computeHitVelocity(contactOffset: number, swingVel: Vec2, swingAcc: Vec2): Vec2 {
  // Only motion toward the net (negative y) adds power.
  const forwardSpeed = Math.max(0, -swingVel.y);
  const forwardAccel = Math.max(0, -swingAcc.y);

  const speed = clamp(
    PHYSICS.minHitSpeed + PHYSICS.velocityGain * forwardSpeed + PHYSICS.accelGain * forwardAccel,
    PHYSICS.minHitSpeed,
    PHYSICS.maxHitSpeed,
  );

  const maxAngle = (PHYSICS.maxAngleDeg * Math.PI) / 180;
  const angle = clamp(
    contactOffset * maxAngle * PHYSICS.edgeAngleFactor + swingVel.x * PHYSICS.sideSwingGain,
    -maxAngle,
    maxAngle,
  );

  return { x: Math.sin(angle) * speed, y: -Math.cos(angle) * speed };
}

/**
 * How long one of the player's shots stays in the air before its first bounce.
 *
 * Power sets the *depth*: a soft shot drops just past the net, a hard one lands deep
 * but still inside the baseline. So power alone never sends a ball long; only a bad
 * angle (hitting off the paddle's edge, or swinging sideways) can send it out wide.
 */
export function playerShotFlightTime(from: Vec2, vel: Vec2): number {
  const power = shotPower(Math.hypot(vel.x, vel.y)).fraction;
  const targetY = COURT.netY - lerp(PHYSICS.minShotDepth, PHYSICS.maxShotDepth, power);
  const towardNet = Math.max(-vel.y, 1); // px/s
  return Math.max((from.y - targetY) / towardNet, PHYSICS.minFlightTime);
}

/**
 * How long a bot shot stays in the air before its first bounce.
 * Harder shots fly flatter (like topspin), but still travel farther:
 * distance = speed × time grows with √speed, so over-hitting sends the ball long.
 */
export function flightTimeFor(speed: number): number {
  return PHYSICS.flightTimeAtMinSpeed * Math.sqrt(PHYSICS.minHitSpeed / Math.max(speed, 1));
}

/** The inverse of flightTimeFor: the speed at which a shot naturally carries `distance`. */
export function speedToCarry(distance: number): number {
  // distance = speed × flightTimeFor(speed) = T0 × √(minHitSpeed × speed)
  return (distance * distance) / (PHYSICS.flightTimeAtMinSpeed ** 2 * PHYSICS.minHitSpeed);
}

/** 0 (softest) … 1 (hardest), plus a word for it. Used to show players how hard a shot was. */
export function shotPower(speed: number): { fraction: number; label: string } {
  const fraction = clamp(
    (speed - PHYSICS.minHitSpeed) / (PHYSICS.maxHitSpeed - PHYSICS.minHitSpeed),
    0,
    1,
  );
  const label =
    fraction < 0.2 ? 'Soft' : fraction < 0.45 ? 'Medium' : fraction < 0.7 ? 'Hard' : 'Smash!';
  return { fraction, label };
}

/** Velocity and flight time for a shot that lands exactly on target at the given speed. */
export function aimAt(from: Vec2, target: Vec2, speed: number): { vel: Vec2; flightTime: number } {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  return {
    vel: { x: (dx / dist) * speed, y: (dy / dist) * speed },
    flightTime: dist / speed,
  };
}
