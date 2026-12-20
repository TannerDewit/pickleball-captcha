import { COURT, PHYSICS } from './game-config';
import { Vec2 } from './math';
import { computeHitVelocity, playerShotFlightTime } from './physics';
import { judgeLanding } from './rules';

/** Where a player's shot from `from` would first bounce. */
function landingOf(from: Vec2, vel: Vec2): Vec2 {
  const t = playerShotFlightTime(from, vel);
  return { x: from.x + vel.x * t, y: from.y + vel.y * t };
}

describe('player shot depth', () => {
  const midX = (COURT.left + COURT.right) / 2;
  const fromBaseline = { x: midX, y: COURT.bottom - 10 };
  const fromKitchenLine = { x: midX, y: COURT.netY + COURT.kitchenDepth + 5 };
  const smash = computeHitVelocity(0, { x: 0, y: -1e6 }, { x: 0, y: -1e8 });
  const block = computeHitVelocity(0, { x: 0, y: 0 }, { x: 0, y: 0 });

  it('keeps even the hardest straight shot inside the baseline', () => {
    expect(judgeLanding(landingOf(fromBaseline, smash), 'player')).toBe('in');
    expect(judgeLanding(landingOf(fromKitchenLine, smash), 'player')).toBe('in');
  });

  it('lands soft shots closer to the net than hard ones', () => {
    expect(landingOf(fromBaseline, block).y).toBeGreaterThan(landingOf(fromBaseline, smash).y);
  });

  it('can still go out wide with a bad angle', () => {
    const wideAngle = computeHitVelocity(1, { x: 3000, y: -2000 }, { x: 0, y: 0 });
    const nearSideline = { x: COURT.right - 20, y: COURT.bottom - 10 };
    expect(judgeLanding(landingOf(nearSideline, wideAngle), 'player')).toBe('out');
  });
});

const still: Vec2 = { x: 0, y: 0 };
const speedOf = (v: Vec2) => Math.hypot(v.x, v.y);

describe('computeHitVelocity', () => {
  it('sends the ball toward the bot (negative y)', () => {
    expect(computeHitVelocity(0, still, still).y).toBeLessThan(0);
  });

  it('returns the minimum speed for a still paddle (a block)', () => {
    expect(speedOf(computeHitVelocity(0, still, still))).toBeCloseTo(PHYSICS.minHitSpeed);
  });

  it('hits harder with a faster swing toward the net', () => {
    const slow = computeHitVelocity(0, { x: 0, y: -300 }, still);
    const fast = computeHitVelocity(0, { x: 0, y: -900 }, still);
    expect(speedOf(fast)).toBeGreaterThan(speedOf(slow));
  });

  it('adds power when still accelerating through contact, at the same velocity', () => {
    const v = { x: 0, y: -600 };
    const coasting = computeHitVelocity(0, v, still);
    const snapping = computeHitVelocity(0, v, { x: 0, y: -40_000 });
    expect(speedOf(snapping)).toBeGreaterThan(speedOf(coasting));
  });

  it('adds no power when swinging away from the net', () => {
    const backward = computeHitVelocity(0, { x: 0, y: 800 }, { x: 0, y: 30_000 });
    expect(speedOf(backward)).toBeCloseTo(PHYSICS.minHitSpeed);
  });

  it('never exceeds the maximum speed', () => {
    const huge = computeHitVelocity(0, { x: 0, y: -1e6 }, { x: 0, y: -1e8 });
    expect(speedOf(huge)).toBeCloseTo(PHYSICS.maxHitSpeed);
  });

  it('angles the ball right when it hits the right edge of the paddle', () => {
    expect(computeHitVelocity(1, still, still).x).toBeGreaterThan(0);
  });
});
