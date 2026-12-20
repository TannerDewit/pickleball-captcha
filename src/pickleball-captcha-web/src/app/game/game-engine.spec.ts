import { afterEach, beforeEach, vi } from 'vitest';
import { BotSettings } from './bot-brain';
import { CursorTracker } from './cursor-tracker';
import { COURT, PHYSICS, WORLD } from './game-config';
import { GameEngine } from './game-engine';
import { PointReason, Side } from './rules';

const testBot: BotSettings = { reactionDelayMs: 300, maxPaddleSpeed: 250, aimErrorPx: 0, missChance: 0 };

/** Runs points headlessly: no canvas, no browser, just the simulation. */
function setup(cursorX: number, cursorY: number) {
  const cursor = new CursorTracker();
  cursor.setRawPosition(cursorX, cursorY);
  const points: { winner: Side; reason: PointReason }[] = [];
  let matchWinner: Side | null = null;
  const engine = new GameEngine(
    cursor,
    {
      onPoint: (winner, reason) => points.push({ winner, reason }),
      onHit: () => {},
      onMatchOver: winner => (matchWinner = winner),
    },
    testBot,
    2,
  );
  engine.start();
  const runUntil = (done: () => boolean, maxSeconds = 30) => {
    for (let t = 0; t < maxSeconds && !done(); t += PHYSICS.dt) engine.update(PHYSICS.dt);
  };
  return { engine, points, runUntil, matchWinner: () => matchWinner };
}

describe('GameEngine', () => {
  beforeEach(() => vi.spyOn(Math, 'random').mockReturnValue(0.5)); // serve goes straight down the middle
  afterEach(() => vi.restoreAllMocks());

  it('gives the bot the point when the player never reaches the serve', () => {
    const { points, runUntil } = setup(0, WORLD.height); // paddle parked in the far corner
    runUntil(() => points.length > 0);
    expect(points[0].winner).toBe('bot');
    expect(['doubleBounce', 'missed']).toContain(points[0].reason);
  });

  it('faults a volley from the kitchen', () => {
    const midX = (COURT.left + COURT.right) / 2;
    const { points, runUntil } = setup(midX, COURT.netY + 40); // standing in the kitchen, in the ball's path
    runUntil(() => points.length > 0);
    expect(points[0]).toEqual({ winner: 'bot', reason: 'kitchen' });
  });

  it('ends the match when someone reaches the points needed', () => {
    const { engine, points, runUntil, matchWinner } = setup(0, WORLD.height);
    runUntil(() => engine.phase === 'over');
    expect(points.length).toBe(2);
    expect(matchWinner()).toBe('bot');
    expect(engine.score).toEqual({ player: 0, bot: 2 });
  });
});
