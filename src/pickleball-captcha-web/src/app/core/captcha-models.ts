// TypeScript mirrors of the API's DTOs (ASP.NET serializes property names as camelCase).

export interface BotProfile {
  id: number;
  name: string;
  reactionDelayMs: number;
  maxPaddleSpeed: number;
  aimErrorPx: number;
  missChance: number;
}

export interface StartSessionResponse {
  sessionId: string;
  profile: BotProfile;
  pointsToWin: number;
}

/** One cursor position: t in ms since the match started, x/y in court pixels. */
export interface TelemetrySample {
  t: number;
  x: number;
  y: number;
}

export interface CompleteSessionRequest {
  playerPoints: number;
  botPoints: number;
  longestRally: number;
  samples: TelemetrySample[];
}

export interface MovementCheck {
  name: string;
  passed: boolean;
  value: number;
  detail: string;
}

export interface CompleteSessionResponse {
  passed: boolean;
  wonMatch: boolean;
  humanScore: number;
  checks: MovementCheck[];
  token: string | null;
}

export interface VerifyTokenResponse {
  valid: boolean;
  reason: string | null;
}
