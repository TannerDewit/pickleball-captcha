/**
 * All tunable numbers live here so the game can be balanced without touching logic.
 * World units are "court pixels": the canvas is drawn at WORLD size and scaled by CSS.
 */
export const PX_PER_FT = 14;

/** Out-of-bounds space around the court, where players can still move and balls can land out. */
const SIDE_RUNOFF = 80;
const END_RUNOFF = 70;

/** Regulation pickleball court: 20 ft × 44 ft, with a 7 ft non-volley zone ("kitchen") each side of the net. */
export const COURT = {
  left: SIDE_RUNOFF,
  right: SIDE_RUNOFF + 20 * PX_PER_FT,
  top: END_RUNOFF,
  bottom: END_RUNOFF + 44 * PX_PER_FT,
  netY: END_RUNOFF + 22 * PX_PER_FT,
  kitchenDepth: 7 * PX_PER_FT,
} as const;

/** The whole playing area: court plus run-off (440 × 756). */
export const WORLD = {
  width: COURT.right + SIDE_RUNOFF,
  height: COURT.bottom + END_RUNOFF,
} as const;

export const PHYSICS = {
  dt: 1 / 120, // physics always runs at 120 Hz, whatever the screen's refresh rate
  maxFrameTime: 0.25, // seconds; longer gaps (e.g. a hidden tab) are ignored

  ballRadius: 5,
  paddleWidth: 52,
  paddleHeight: 8,

  serveSpeed: 320, // px/s
  serveDelay: 1.5, // seconds between points
  minHitSpeed: 280, // a "block" with a still paddle
  maxHitSpeed: 1100,
  velocityGain: 0.35, // extra ball speed per px/s of forward swing speed
  accelGain: 0.004, // extra ball speed per px/s² of forward acceleration at contact
  // Direction (kept forgiving: a mishit shouldn't automatically go wide)
  maxAngleDeg: 35,
  edgeAngleFactor: 0.5, // fraction of maxAngle from hitting off the very edge of the paddle
  sideSwingGain: 0.00015, // radians of angle per px/s of sideways swing

  // Ball flight (the ball has a height so we know where shots land)
  gravity: 448, // px/s² (32 ft/s² at 14 px/ft); sets how high arcs are
  flightTimeAtMinSpeed: 1.05, // bot shots: seconds in the air for a soft shot; harder ones fly flatter
  // Your shots: power sets depth. Soft drops just past the net, hard goes deep but stays in.
  minShotDepth: 30, // px past the net for the softest shot
  maxShotDepth: 22 * PX_PER_FT - 30, // px past the net for the hardest (30 px inside the baseline)
  minFlightTime: 0.35, // seconds; even a smash has a visible arc
  bounceTimeFactor: 0.7, // the hop after a bounce lasts this fraction of the one before…
  minBounceTime: 0.5, // …but never less than this, so there's time to reach short balls
  bounceSpeedFactor: 0.8, // fraction of its speed the ball keeps after bouncing

  velocitySmoothingMs: 40, // EMA time constants for cursor kinematics
  accelSmoothingMs: 60,

  // Bot (its difficulty knobs come from the database; see bot-brain.ts)
  botMaxShotSpeed: 480,
  botSetback: 30, // stands this far behind the bounce, so it plays the ball after it
} as const;
