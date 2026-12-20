import { Component, inject, signal } from '@angular/core';
import { CaptchaApi } from '../core/captcha-api';
import {
  BotProfile,
  CompleteSessionRequest,
  CompleteSessionResponse,
  StartSessionResponse,
} from '../core/captcha-models';
import { GameCanvas } from '../game/game-canvas';

type Step = 'choose' | 'playing' | 'analyzing' | 'result' | 'error';

/**
 * The CAPTCHA as a user sees it: pick a difficulty → play a best-of-3 match →
 * the server analyzes your movement → pass/fail (and a token if you passed).
 * A single `step` signal drives which part of the template is shown.
 */
@Component({
  selector: 'app-captcha-widget',
  imports: [GameCanvas],
  templateUrl: './captcha-widget.html',
  styleUrl: './captcha-widget.scss',
})
export class CaptchaWidget {
  private readonly api = inject(CaptchaApi);

  readonly step = signal<Step>('choose');
  readonly profiles = signal<BotProfile[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly session = signal<StartSessionResponse | null>(null);
  readonly result = signal<CompleteSessionResponse | null>(null);
  readonly score = signal<{ player: number; bot: number } | null>(null);
  readonly verifyMessage = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    this.loadProfiles();
  }

  async loadProfiles(): Promise<void> {
    try {
      const profiles = await this.api.getProfiles();
      this.profiles.set(profiles);
      // Default to the easiest bot so everyone has a fair chance.
      this.selectedId.set(profiles[0]?.id ?? null);
    } catch {
      this.fail('Could not load bot profiles. Is the API running?');
    }
  }

  async startMatch(): Promise<void> {
    const id = this.selectedId();
    if (id === null) return;
    try {
      this.session.set(await this.api.startSession(id));
      this.result.set(null);
      this.verifyMessage.set(null);
      this.step.set('playing');
    } catch {
      this.fail('Could not start a session.');
    }
  }

  async onMatchOver(match: CompleteSessionRequest): Promise<void> {
    const session = this.session();
    if (!session) return;
    this.score.set({ player: match.playerPoints, bot: match.botPoints });
    this.step.set('analyzing');
    try {
      this.result.set(await this.api.completeSession(session.sessionId, match));
      this.step.set('result');
    } catch {
      this.fail('The server could not check this match.');
    }
  }

  /** Demo of what a protected site's backend would do with the token. */
  async verifyToken(): Promise<void> {
    const token = this.result()?.token;
    if (!token) return;
    const response = await this.api.verifyToken(token);
    this.verifyMessage.set(
      response.valid ? 'Token accepted ✓ (it can’t be used again)' : `Token rejected: ${response.reason}`,
    );
  }

  playAgain(): void {
    this.step.set('choose');
  }

  describe(profile: BotProfile): string {
    return `reacts in ${profile.reactionDelayMs} ms · runs ${profile.maxPaddleSpeed} px/s · misreads ${Math.round(profile.missChance * 100)}% of shots`;
  }

  private fail(message: string): void {
    this.error.set(message);
    this.step.set('error');
  }
}
