import { BotBrain, BotSettings } from './bot-brain';
import { CursorTracker } from './cursor-tracker';
import { COURT, PHYSICS, WORLD } from './game-config';
import { Vec2, clamp } from './math';
import { aimAt, computeHitVelocity, playerShotFlightTime, speedToCarry } from './physics';
import { PointReason, Side, isKitchenVolley, judgeLanding, opponentOf } from './rules';

export type Phase = 'ready' | 'serving' | 'rally' | 'over';

/** Anything that moves: current position plus the position one step ago (for interpolation and sweeps). */
export interface Body {
  pos: Vec2;
  prev: Vec2;
}

export interface Ball extends Body {
  vel: Vec2; // velocity across the court (top-down view)
  z: number; // height above the court
  prevZ: number;
  airTime: number; // seconds since the last hit or bounce
  flightTime: number; // how long the current hop lasts
  peak: number; // highest point of the current hop
  bounces: number; // bounces since the last hit
  landing: Vec2; // where the last shot first touches down
  lastHitBy: Side | null;
}

export interface GameEvents {
  onPoint(winner: Side, reason: PointReason, score: Readonly<Record<Side, number>>): void;
  onHit(by: Side, speed: number, rallyLength: number): void;
  onMatchOver(winner: Side, score: Readonly<Record<Side, number>>): void;
}

const PADDLE_REACH = PHYSICS.ballRadius + PHYSICS.paddleHeight / 2;
const BOT_Y = COURT.top + 12;
const CENTER_X = (COURT.left + COURT.right) / 2;

/**
 * Game rules and simulation. Knows nothing about Angular or the canvas,
 * which keeps it easy to unit-test and to reason about.
 */
export class GameEngine {
  readonly ball: Ball = {
    ...body(CENTER_X, BOT_Y),
    vel: { x: 0, y: 0 },
    z: 0,
    prevZ: 0,
    airTime: 0,
    flightTime: 1,
    peak: 0,
    bounces: 0,
    landing: { x: 0, y: 0 },
    lastHitBy: null,
  };
  readonly player: Body = body(CENTER_X, COURT.bottom - 12);
  readonly bot: Body = body(CENTER_X, BOT_Y);

  phase: Phase = 'ready';
  readonly score: Record<Side, number> = { player: 0, bot: 0 };
  rallyLength = 0;
  winner: Side | null = null;

  /** For the renderer: where the last shot touched down, and how the last point ended. */
  lastBounce: { pos: Vec2; good: boolean } | null = null;
  lastPoint: { winner: Side; reason: PointReason } | null = null;
  /** The most recent hit, with its age in seconds (for the "Hard · 812" pop-up). */
  lastShot: { by: Side; speed: number; at: Vec2; age: number } | null = null;

  private readonly brain: BotBrain;
  private serveTimer = 0;

  constructor(
    private readonly cursor: CursorTracker,
    private readonly events: GameEvents,
    botSettings: BotSettings,
    readonly pointsToWin = 2,
  ) {
    this.brain = new BotBrain(botSettings);
    this.holdBallAtBot();
  }

  /** Called on click: starts the first serve. */
  start(): void {
    if (this.phase === 'ready') this.beginServe();
  }

  /** Advance the simulation by exactly one fixed timestep. */
  update(dt: number): void {
    savePrev(this.ball);
    this.ball.prevZ = this.ball.z;
    savePrev(this.player);
    savePrev(this.bot);

    if (this.lastShot) this.lastShot.age += dt;

    this.cursor.step(dt);
    this.movePlayer();
    this.moveBot(dt);

    if (this.phase === 'rally') {
      this.stepBall(dt);
    } else {
      this.holdBallAtBot();
      if (this.phase === 'serving') {
        this.serveTimer -= dt;
        if (this.serveTimer <= 0) this.serve();
      }
    }
  }

  private movePlayer(): void {
    // The paddle is glued to the cursor, but can't cross the net.
    this.player.pos.x = clamp(this.cursor.position.x, 0, WORLD.width);
    this.player.pos.y = clamp(this.cursor.position.y, COURT.netY + PADDLE_REACH, WORLD.height);
  }

  /** Run to balls the bot intends to play; otherwise recover to its baseline. */
  private moveBot(dt: number): void {
    if (this.phase === 'ready' || this.phase === 'over') return;
    if (!this.brain.tick(dt)) return; // still reacting to your shot

    const chasing =
      this.phase === 'rally' && this.ball.lastHitBy === 'player' && this.botWillPlay();
    const target = chasing ? this.botIntercept() : { x: CENTER_X, y: BOT_Y };

    // Move straight toward the target, capped at the bot's top speed.
    const dx = target.x - this.bot.pos.x;
    const dy = target.y - this.bot.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0) {
      const step = Math.min(dist, this.brain.speed * dt);
      this.bot.pos.x += (dx / dist) * step;
      this.bot.pos.y += (dy / dist) * step;
    }
  }

  /**
   * Stand a little behind where the ball will bounce: the ball reaches the paddle
   * after its first bounce (no kitchen volley) and before its second. The brain's
   * read error shifts this sideways, and a big misread means a whiff.
   */
  private botIntercept(): Vec2 {
    const { landing, vel } = this.ball;
    const y = clamp(landing.y - PHYSICS.botSetback, 10, COURT.netY - PADDLE_REACH);
    // Follow the ball's line of travel back to that y.
    const x = vel.y === 0 ? landing.x : landing.x + (vel.x / vel.y) * (y - landing.y);
    return { x: x + this.brain.interceptError, y };
  }

  /** The bot lets balls go that are going to land out. */
  private botWillPlay(): boolean {
    return this.ball.bounces > 0 || judgeLanding(this.ball.landing, 'player') === 'in';
  }

  private stepBall(dt: number): void {
    const { ball } = this;
    ball.pos.x += ball.vel.x * dt;
    ball.pos.y += ball.vel.y * dt;
    ball.airTime += dt;

    if (ball.airTime >= ball.flightTime) {
      this.bounce();
      if (this.phase !== 'rally') return; // the bounce ended the point
    }

    // Parabolic arc: 0 at take-off, `peak` halfway, 0 at touch-down.
    const u = ball.airTime / ball.flightTime;
    ball.z = 4 * ball.peak * u * (1 - u);

    // A side can't hit the ball twice in a row: it has to go back over the net first.
    if (ball.lastHitBy !== 'player' && this.crossedPaddle(this.player, 1)) {
      this.playerHit();
    } else if (ball.lastHitBy !== 'bot' && this.botWillPlay() && this.crossedPaddle(this.bot, -1)) {
      this.botHit();
    }
    if (this.phase !== 'rally') return; // the hit was a fault

    if (ball.pos.x < 0 || ball.pos.x > WORLD.width || ball.pos.y < 0 || ball.pos.y > WORLD.height) {
      const hitter = ball.lastHitBy ?? 'bot';
      if (ball.bounces === 0) {
        // It left the area before touching down, so it was going to land out.
        this.awardPoint(opponentOf(hitter), 'out');
      } else {
        // It landed in and the receiver didn't get to it.
        this.awardPoint(hitter, 'missed');
      }
    }
  }

  private bounce(): void {
    const { ball } = this;

    if (ball.bounces === 0) {
      const hitter = ball.lastHitBy ?? 'bot';
      const call = judgeLanding(ball.landing, hitter);
      this.lastBounce = { pos: { ...ball.landing }, good: call === 'in' };
      if (call !== 'in') {
        this.awardPoint(opponentOf(hitter), call);
        return;
      }
    } else {
      // Second bounce: the receiver didn't get to it in time.
      this.awardPoint(ball.lastHitBy ?? 'bot', 'doubleBounce');
      return;
    }

    // Bounce up again with a smaller, slower hop.
    ball.bounces++;
    ball.vel.x *= PHYSICS.bounceSpeedFactor;
    ball.vel.y *= PHYSICS.bounceSpeedFactor;
    this.startHop(Math.max(ball.flightTime * PHYSICS.bounceTimeFactor, PHYSICS.minBounceTime));
  }

  /**
   * Swept collision: did the ball pass the paddle's face between the previous
   * step and this one? Measuring the ball *relative to the paddle* catches fast
   * swings where both would otherwise skip past each other in a single step.
   *
   * @param facing +1 if the paddle faces up the screen (player), −1 if down (bot).
   */
  private crossedPaddle(paddle: Body, facing: 1 | -1): boolean {
    const before = (this.ball.prev.y - paddle.prev.y) * facing; // negative = ball in front of the face
    const after = (this.ball.pos.y - paddle.pos.y) * facing;
    const crossed = before <= -PADDLE_REACH && after > -PADDLE_REACH;
    const linedUp =
      Math.abs(this.ball.pos.x - paddle.pos.x) <= PHYSICS.paddleWidth / 2 + PHYSICS.ballRadius;
    return crossed && linedUp;
  }

  private playerHit(): void {
    if (isKitchenVolley('player', this.player.pos.y, this.ball.bounces)) {
      this.awardPoint('bot', 'kitchen');
      return;
    }
    const offset = clamp(
      (this.ball.pos.x - this.player.pos.x) / (PHYSICS.paddleWidth / 2),
      -1,
      1,
    );
    const vel = computeHitVelocity(offset, this.cursor.velocity, this.cursor.acceleration);
    this.ball.pos.y = this.player.pos.y - PADDLE_REACH; // put the ball back on the paddle face
    this.launch('player', vel, playerShotFlightTime(this.ball.pos, vel));
    this.registerHit('player', Math.hypot(vel.x, vel.y));
    this.brain.onPlayerShot();
  }

  private botHit(): void {
    if (isKitchenVolley('bot', this.bot.pos.y, this.ball.bounces)) {
      this.awardPoint('player', 'kitchen');
      return;
    }
    this.ball.pos.y = this.bot.pos.y + PADDLE_REACH;
    // Same physics as the player: short shots are soft and floaty, deep ones harder.
    const target = this.brain.pickTarget();
    const distance = Math.hypot(target.x - this.ball.pos.x, target.y - this.ball.pos.y);
    const speed = clamp(speedToCarry(distance), PHYSICS.minHitSpeed, PHYSICS.botMaxShotSpeed);
    const shot = aimAt(this.ball.pos, target, speed);
    this.launch('bot', shot.vel, shot.flightTime);
    this.registerHit('bot', speed);
  }

  /** Send the ball off from where it is now; also works out where it will land. */
  private launch(by: Side, vel: Vec2, flightTime: number): void {
    const { ball } = this;
    ball.vel = vel;
    ball.lastHitBy = by;
    ball.bounces = 0;
    ball.landing = { x: ball.pos.x + vel.x * flightTime, y: ball.pos.y + vel.y * flightTime };
    this.startHop(flightTime);
  }

  private startHop(flightTime: number): void {
    this.ball.airTime = 0;
    this.ball.flightTime = flightTime;
    this.ball.peak = (PHYSICS.gravity * flightTime * flightTime) / 8; // projectile apex height
  }

  private registerHit(by: Side, speed: number): void {
    this.rallyLength++;
    this.lastShot = { by, speed, at: { ...this.ball.pos }, age: 0 };
    this.events.onHit(by, speed, this.rallyLength);
  }

  private awardPoint(winner: Side, reason: PointReason): void {
    this.score[winner]++;
    this.lastPoint = { winner, reason };
    this.events.onPoint(winner, reason, { ...this.score });

    if (this.score[winner] >= this.pointsToWin) {
      this.phase = 'over';
      this.winner = winner;
      this.holdBallAtBot();
      this.events.onMatchOver(winner, { ...this.score });
    } else {
      this.beginServe();
    }
  }

  private beginServe(): void {
    this.phase = 'serving';
    this.serveTimer = PHYSICS.serveDelay;
    this.rallyLength = 0;
    this.holdBallAtBot();
  }

  private serve(): void {
    this.phase = 'rally';
    this.lastBounce = null;
    this.lastPoint = null;
    this.lastShot = null;
    const shot = aimAt(this.ball.pos, randomServeTarget(), PHYSICS.serveSpeed);
    this.launch('bot', shot.vel, shot.flightTime);
  }

  private holdBallAtBot(): void {
    const { ball } = this;
    ball.pos.x = this.bot.pos.x;
    ball.pos.y = this.bot.pos.y + PADDLE_REACH;
    ball.vel = { x: 0, y: 0 };
    ball.z = 0;
    ball.prevZ = 0;
    savePrev(ball); // no interpolation streak when the ball teleports back
  }
}

/** A random spot in the player's court beyond the kitchen, as the serve rules require. */
function randomServeTarget(): Vec2 {
  const inset = 24;
  const nearY = COURT.netY + COURT.kitchenDepth + inset;
  return {
    x: COURT.left + inset + Math.random() * (COURT.right - COURT.left - 2 * inset),
    y: nearY + Math.random() * (COURT.bottom - inset - nearY),
  };
}

function body(x: number, y: number): Body {
  return { pos: { x, y }, prev: { x, y } };
}

function savePrev(b: Body): void {
  b.prev.x = b.pos.x;
  b.prev.y = b.pos.y;
}
