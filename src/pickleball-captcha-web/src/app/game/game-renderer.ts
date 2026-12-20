import { CursorTracker } from './cursor-tracker';
import { COURT, PHYSICS, WORLD } from './game-config';
import { Ball, Body, GameEngine } from './game-engine';
import { Vec2, lerp } from './math';
import { shotPower } from './physics';
import { PointReason, Side } from './rules';

/** Seconds of travel drawn as a streak behind the ball: faster ball = longer streak. */
const STREAK_SECONDS = 0.06;
/** How long the "Hard · 812" pop-up stays on screen. */
const LABEL_SECONDS = 0.9;
/** Shot power (0..1) at or below which soft-shot particles appear, and at or above which the hard-shot streak does. */
const SOFT_SHOT = 0.2;
const HARD_SHOT = 0.45;
const PARTICLE_SECONDS = 0.6;

/** How strongly height lifts the drawn ball off its shadow (a fake 3D effect). */
const HEIGHT_LIFT = 0.4;

const COLORS = {
  runoff: '#24553f',
  court: '#2f6fb3',
  kitchen: '#3a7fc6',
  line: '#f8fafc',
  net: '#e2e8f0',
  player: '#f97316',
  bot: '#e11d48',
  particle: '#e0f2fe',
  shadow: 'rgba(0, 0, 0, 0.35)',
  markIn: '#f8fafc',
  markOut: '#ef4444',
  text: '#f8fafc',
} as const;

/** Draws the current game state. Read-only: it never changes the simulation. */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export class GameRenderer {
  private particles: Particle[] = [];
  private lastFrame = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
  ) {
    // Draw at device resolution so lines stay sharp on high-DPI screens.
    const dpr = window.devicePixelRatio || 1;
    canvas.width = WORLD.width * dpr;
    canvas.height = WORLD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** @param alpha how far (0..1) we are between the last two physics steps */
  draw(game: GameEngine, cursor: CursorTracker, alpha: number): void {
    this.drawCourt();
    if (game.lastBounce) this.drawLandingMark(game.lastBounce.pos, game.lastBounce.good);
    this.drawPaddle(game.bot, alpha, COLORS.bot);
    this.drawPaddle(game.player, alpha, COLORS.player);
    // Particles are purely cosmetic, so they live here and run on real frame time.
    const now = performance.now();
    const frameDt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, 0.05) : 0;
    this.lastFrame = now;
    this.drawParticles(frameDt);

    const ballSpeed = Math.hypot(game.ball.vel.x, game.ball.vel.y);
    this.drawBall(game.ball, alpha, game.lastShot?.speed ?? ballSpeed);
    if (game.lastShot) this.drawShotLabel(game.lastShot);
    this.drawOverlay(game, cursor);
  }

  private drawCourt(): void {
    const { ctx } = this;
    const width = COURT.right - COURT.left;
    const k = COURT.kitchenDepth;
    const centerX = (COURT.left + COURT.right) / 2;

    ctx.fillStyle = COLORS.runoff;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = COLORS.court;
    ctx.fillRect(COURT.left, COURT.top, width, COURT.bottom - COURT.top);
    ctx.fillStyle = COLORS.kitchen;
    ctx.fillRect(COURT.left, COURT.netY - k, width, 2 * k);

    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(COURT.left, COURT.top, width, COURT.bottom - COURT.top);
    this.line(COURT.left, COURT.netY - k, COURT.right, COURT.netY - k); // kitchen lines
    this.line(COURT.left, COURT.netY + k, COURT.right, COURT.netY + k);
    this.line(centerX, COURT.top, centerX, COURT.netY - k); // center lines
    this.line(centerX, COURT.netY + k, centerX, COURT.bottom);

    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 4;
    this.line(COURT.left - 8, COURT.netY, COURT.right + 8, COURT.netY);
  }

  private drawPaddle(paddle: Body, alpha: number, color: string): void {
    const { ctx } = this;
    const x = lerp(paddle.prev.x, paddle.pos.x, alpha);
    const y = lerp(paddle.prev.y, paddle.pos.y, alpha);
    const w = PHYSICS.paddleWidth;
    const h = PHYSICS.paddleHeight;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
  }

  /** The shadow shows where the ball is over the court; the ball itself is lifted by its height. */
  private drawBall(ball: Ball, alpha: number, shotSpeed: number): void {
    const { ctx } = this;
    const x = lerp(ball.prev.x, ball.pos.x, alpha);
    const y = lerp(ball.prev.y, ball.pos.y, alpha);
    const z = lerp(ball.prevZ, ball.z, alpha);
    const r = PHYSICS.ballRadius;

    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    const speed = Math.hypot(ball.vel.x, ball.vel.y);
    const color = speedColor(speed);
    const lifted = y - z * HEIGHT_LIFT;
    // Effects follow how hard the shot was *hit*, so they stay consistent after bounces.
    const power = shotPower(shotSpeed).fraction;

    if (speed > 0 && power >= HARD_SHOT) {
      // Hard shot: a bright streak behind the ball, longer and stronger the harder it was hit.
      const tailX = x - ball.vel.x * STREAK_SECONDS;
      const tailY = lifted - ball.vel.y * STREAK_SECONDS;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.2 + 0.3 * power;
      ctx.lineWidth = r * 2;
      this.line(x, lifted, tailX, tailY);
      ctx.globalAlpha = 0.5 + 0.4 * power;
      ctx.lineWidth = r * 0.8;
      this.line(x, lifted, (x + tailX) / 2, (lifted + tailY) / 2);
      ctx.restore();
    } else if (speed > 0 && power <= SOFT_SHOT && Math.random() < 0.6) {
      // Soft shot: little particles drifting off the ball.
      this.particles.push({
        x: x + (Math.random() - 0.5) * r,
        y: lifted + (Math.random() - 0.5) * r,
        vx: (Math.random() - 0.5) * 30,
        vy: -10 - Math.random() * 20,
        age: 0,
      });
    }

    // Size changes only slightly with height (at most +15%), so the ball stays easy to track.
    const radius = r * (1 + Math.min(z / 600, 0.15));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, lifted, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawParticles(frameDt: number): void {
    const { ctx } = this;
    this.particles = this.particles.filter(p => (p.age += frameDt) < PARTICLE_SECONDS);
    ctx.save();
    ctx.fillStyle = COLORS.particle;
    for (const p of this.particles) {
      p.x += p.vx * frameDt;
      p.y += p.vy * frameDt;
      const life = 1 - p.age / PARTICLE_SECONDS;
      ctx.globalAlpha = life * 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1 + 1.5 * life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Pop-up at the contact point saying how hard you hit it; floats up and fades out. */
  private drawShotLabel(shot: { by: Side; speed: number; at: Vec2; age: number }): void {
    if (shot.by !== 'player' || shot.age > LABEL_SECONDS) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 1 - shot.age / LABEL_SECONDS;
    ctx.fillStyle = speedColor(shot.speed);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 3;
    ctx.fillText(
      `${shotPower(shot.speed).label} · ${Math.round(shot.speed)}`,
      shot.at.x,
      shot.at.y - 16 - shot.age * 30,
    );
    ctx.restore();
  }

  /** A ring where a good shot landed, a red X where a bad one did. */
  private drawLandingMark(pos: Vec2, good: boolean): void {
    const { ctx } = this;
    const s = 6;
    ctx.lineWidth = 2;
    if (good) {
      ctx.strokeStyle = COLORS.markIn;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, s, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = COLORS.markOut;
      this.line(pos.x - s, pos.y - s, pos.x + s, pos.y + s);
      this.line(pos.x - s, pos.y + s, pos.x + s, pos.y - s);
    }
  }

  /** Live swing readout, handy while tuning the physics. */
  private drawOverlay(game: GameEngine, cursor: CursorTracker): void {
    const { ctx } = this;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.font = '11px system-ui, sans-serif';
    const speed = Math.round(Math.hypot(cursor.velocity.x, cursor.velocity.y));
    const accel = Math.round(Math.hypot(cursor.acceleration.x, cursor.acceleration.y) / 1000);
    ctx.fillText(`swing ${speed} px/s`, 6, WORLD.height - 20);
    ctx.fillText(`accel ${accel}k px/s²`, 6, WORLD.height - 6);

    let message: string | null = null;
    if (game.phase === 'ready') message = `Click to start · first to ${game.pointsToWin}`;
    else if (game.phase === 'serving' && game.lastPoint) message = describePoint(game.lastPoint);
    else if (game.phase === 'over') message = game.winner === 'player' ? 'You win the match!' : 'Bot wins the match';

    if (message) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 4;
      ctx.fillText(message, WORLD.width / 2, COURT.netY + COURT.kitchenDepth + 60);
      ctx.shadowBlur = 0;
    }
  }

  private line(x1: number, y1: number, x2: number, y2: number): void {
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }
}

/** Yellow for soft shots, through orange, to red for the hardest. */
export function speedColor(speed: number): string {
  const t = shotPower(speed).fraction;
  return `hsl(${Math.round(55 - 55 * t)}, 95%, ${Math.round(55 - 5 * t)}%)`;
}

function describePoint({ winner, reason }: { winner: Side; reason: PointReason }): string {
  const whose = winner === 'player' ? 'Your point' : "Bot's point";
  switch (reason) {
    case 'out':
      return `Out! ${whose}`;
    case 'net':
      return `Didn't clear the net. ${whose}`;
    case 'kitchen':
      return `Kitchen volley! ${whose}`;
    case 'doubleBounce':
      return `Two bounces! ${whose}`;
    case 'missed':
      return winner === 'player' ? `Winner! ${whose}` : `Missed it. ${whose}`;
  }
}
