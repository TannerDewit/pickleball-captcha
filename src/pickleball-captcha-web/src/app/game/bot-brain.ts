import { COURT, PHYSICS } from './game-config';
import { Vec2 } from './math';

/** The difficulty knobs, loaded from the database (BotProfiles table) through the API. */
export interface BotSettings {
  reactionDelayMs: number;
  maxPaddleSpeed: number;
  aimErrorPx: number;
  missChance: number;
}

/**
 * The bot's decision making: plain, fast code that runs every physics step (no AI model
 * in the loop). Its weaknesses are deliberate and tunable, so difficulty is just data:
 *  - it reacts late,
 *  - it can only run so fast,
 *  - its aim wanders (sometimes out), and
 *  - now and then it misreads your shot completely and whiffs.
 */
export class BotBrain {
  private reactTimer = 0;
  private readError = 0; // px sideways from where the ball will really be

  constructor(readonly settings: BotSettings) {}

  get speed(): number {
    return this.settings.maxPaddleSpeed;
  }

  /** You just hit the ball: start the reaction delay, and decide how well this shot is read. */
  onPlayerShot(): void {
    this.reactTimer = this.settings.reactionDelayMs / 1000;
    const side = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < this.settings.missChance) {
      // A misread wide enough that the paddle can't touch the ball.
      const reach = PHYSICS.paddleWidth / 2 + PHYSICS.ballRadius;
      this.readError = side * (reach + 8 + Math.random() * 25);
    } else {
      this.readError = (Math.random() - 0.5) * this.settings.aimErrorPx * 0.4; // small: still a hit
    }
  }

  /** Counts down the reaction delay; returns true once the bot may move. */
  tick(dt: number): boolean {
    if (this.reactTimer > 0) {
      this.reactTimer -= dt;
      return false;
    }
    return true;
  }

  /** Sideways error to add to the predicted intercept point. */
  get interceptError(): number {
    return this.readError;
  }

  /** Where to aim a return: a random spot in your court, plus aim error (which can send it out). */
  pickTarget(): Vec2 {
    const inset = 30;
    const error = () => (Math.random() * 2 - 1) * this.settings.aimErrorPx;
    const nearY = COURT.netY + inset;
    return {
      x: COURT.left + inset + Math.random() * (COURT.right - COURT.left - 2 * inset) + error(),
      y: nearY + Math.random() * (COURT.bottom - inset - nearY) + error(),
    };
  }
}
