import { TelemetrySample } from '../core/captcha-models';
import { Vec2 } from './math';

/**
 * Records the cursor path during the match, for the server's movement analysis.
 * Physics runs at 120 Hz; we keep every 2nd step (60 Hz), which is plenty for the
 * analysis and keeps the upload small.
 */
export class TelemetryRecorder {
  readonly samples: TelemetrySample[] = [];
  private elapsedMs = 0;
  private steps = 0;

  constructor(
    private readonly everyNthStep = 2,
    private readonly maxSamples = 60 * 60 * 5, // five minutes; matches the server's limit
  ) {}

  /** Call once per physics step while the match is being played. */
  record(dt: number, cursor: Vec2): void {
    this.elapsedMs += dt * 1000;
    if (this.steps++ % this.everyNthStep !== 0 || this.samples.length >= this.maxSamples) return;
    this.samples.push({ t: round1(this.elapsedMs), x: round1(cursor.x), y: round1(cursor.y) });
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10;
