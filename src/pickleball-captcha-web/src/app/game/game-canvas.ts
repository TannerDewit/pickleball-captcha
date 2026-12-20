import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CompleteSessionRequest } from '../core/captcha-models';
import { BotSettings } from './bot-brain';
import { CursorTracker } from './cursor-tracker';
import { PHYSICS, WORLD } from './game-config';
import { GameEngine } from './game-engine';
import { GameLoop } from './game-loop';
import { GameRenderer, speedColor } from './game-renderer';
import { shotPower } from './physics';
import { TelemetryRecorder } from './telemetry';

/**
 * Angular's only job here: host the <canvas>, forward mouse input, and show the HUD.
 * The game itself runs in plain TypeScript classes outside Angular's change detection.
 *
 * Inputs/outputs are how a parent component talks to this one:
 *   <app-game-canvas [bot]="profile" [pointsToWin]="2" (matchOver)="onDone($event)" />
 */
@Component({
  selector: 'app-game-canvas',
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas implements AfterViewInit, OnDestroy {
  readonly bot = input.required<BotSettings>();
  readonly pointsToWin = input(2);
  readonly matchOver = output<CompleteSessionRequest>();

  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('court');

  readonly aspectRatio = `${WORLD.width} / ${WORLD.height}`;

  // HUD signals: updated on hits/points only, never every frame.
  readonly score = signal({ player: 0, bot: 0 });
  readonly rallyLength = signal(0);
  readonly longestRally = signal(0);
  readonly lastHitSpeed = signal<number | null>(null);
  readonly lastHitPower = signal<{ fraction: number; label: string; color: string } | null>(null);

  private readonly cursor = new CursorTracker();
  private readonly telemetry = new TelemetryRecorder();
  private engine?: GameEngine;
  private loop?: GameLoop;

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; // e.g. a unit-test DOM without canvas support

    const renderer = new GameRenderer(canvas, ctx);
    const engine = new GameEngine(
      this.cursor,
      {
        onPoint: (_winner, _reason, score) => {
          this.score.set({ ...score });
          this.rallyLength.set(0);
        },
        onHit: (by, speed, rally) => {
          this.rallyLength.set(rally);
          this.longestRally.update(best => Math.max(best, rally));
          if (by === 'player') {
            this.lastHitSpeed.set(Math.round(speed));
            this.lastHitPower.set({ ...shotPower(speed), color: speedColor(speed) });
          }
        },
        onMatchOver: (_winner, score) => {
          this.matchOver.emit({
            playerPoints: score.player,
            botPoints: score.bot,
            longestRally: this.longestRally(),
            samples: this.telemetry.samples,
          });
        },
      },
      this.bot(),
      this.pointsToWin(),
    );

    this.engine = engine;
    this.loop = new GameLoop(
      PHYSICS.dt,
      dt => {
        engine.update(dt);
        // Record the cursor only while the match is actually being played.
        if (engine.phase === 'serving' || engine.phase === 'rally') {
          this.telemetry.record(dt, this.cursor.position);
        }
      },
      alpha => renderer.draw(engine, this.cursor, alpha),
    );

    // Listen on window so a fast swing that leaves the canvas is still tracked.
    window.addEventListener('pointermove', this.onPointerMove);
    this.loop.start();
  }

  ngOnDestroy(): void {
    this.loop?.stop();
    window.removeEventListener('pointermove', this.onPointerMove);
  }

  onClick(): void {
    this.engine?.start();
  }

  /** Convert screen pixels to world units (CSS may scale the canvas). */
  private readonly onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvasRef().nativeElement.getBoundingClientRect();
    this.cursor.setRawPosition(
      (e.clientX - rect.left) * (WORLD.width / rect.width),
      (e.clientY - rect.top) * (WORLD.height / rect.height),
    );
  };
}
