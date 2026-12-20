import { COURT, PHYSICS } from './game-config';
import { Vec2 } from './math';

export type Side = 'player' | 'bot';
export type Call = 'in' | 'out' | 'net';
export type PointReason = 'out' | 'net' | 'kitchen' | 'doubleBounce' | 'missed';

export const opponentOf = (side: Side): Side => (side === 'player' ? 'bot' : 'player');

/**
 * Non-volley zone rule: hitting the ball out of the air (before it bounces)
 * while standing in the kitchen is a fault. The kitchen line counts as kitchen.
 */
export function isKitchenVolley(side: Side, paddleY: number, bounces: number): boolean {
  if (bounces > 0) return false; // it bounced first: playing it from the kitchen is legal
  const distanceFromNet = side === 'player' ? paddleY - COURT.netY : COURT.netY - paddleY;
  return distanceFromNet <= COURT.kitchenDepth;
}

/**
 * Judge where a shot first touches down, from the hitter's point of view:
 *  - 'net': it never reached the opponent's side
 *  - 'out': it reached their side but landed outside the court
 *  - 'in':  a good shot. As in real pickleball, touching a line counts as in.
 */
export function judgeLanding(landing: Vec2, hitter: Side): Call {
  const crossedNet = hitter === 'player' ? landing.y < COURT.netY : landing.y > COURT.netY;
  if (!crossedNet) return 'net';

  const r = PHYSICS.ballRadius;
  const inside =
    landing.x >= COURT.left - r &&
    landing.x <= COURT.right + r &&
    landing.y >= COURT.top - r &&
    landing.y <= COURT.bottom + r;
  return inside ? 'in' : 'out';
}
