import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  BotProfile,
  CompleteSessionRequest,
  CompleteSessionResponse,
  StartSessionResponse,
  VerifyTokenResponse,
} from './captcha-models';

/**
 * Every call to the .NET API goes through this one service.
 * `providedIn: 'root'` makes it a singleton that any component can inject().
 * firstValueFrom turns each HTTP Observable into a Promise, so callers can use async/await.
 */
@Injectable({ providedIn: 'root' })
export class CaptchaApi {
  private readonly http = inject(HttpClient);

  getProfiles(): Promise<BotProfile[]> {
    return firstValueFrom(this.http.get<BotProfile[]>('/api/botprofiles'));
  }

  startSession(botProfileId: number): Promise<StartSessionResponse> {
    return firstValueFrom(
      this.http.post<StartSessionResponse>('/api/captcha/sessions', { botProfileId }),
    );
  }

  completeSession(sessionId: string, result: CompleteSessionRequest): Promise<CompleteSessionResponse> {
    return firstValueFrom(
      this.http.post<CompleteSessionResponse>(`/api/captcha/sessions/${sessionId}/complete`, result),
    );
  }

  /** Normally the protected website's *server* makes this call; exposed here for the demo. */
  verifyToken(token: string): Promise<VerifyTokenResponse> {
    return firstValueFrom(this.http.post<VerifyTokenResponse>('/api/captcha/verify', { token }));
  }
}
