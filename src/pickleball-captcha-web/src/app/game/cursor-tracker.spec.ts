import { CursorTracker } from './cursor-tracker';

const dt = 1 / 120;

describe('CursorTracker', () => {
  it('converges to the true velocity for steady motion', () => {
    const tracker = new CursorTracker();
    for (let i = 0; i <= 120; i++) {
      tracker.setRawPosition(i * 10, 0); // 10 px per step = 1200 px/s
      tracker.step(dt);
    }
    expect(tracker.velocity.x).toBeCloseTo(1200, -1);
    expect(Math.abs(tracker.acceleration.x)).toBeLessThan(50);
  });

  it('smooths uneven event timing (mouse reports slower than physics runs)', () => {
    const tracker = new CursorTracker();
    // 60 Hz mouse, 120 Hz physics: the position only changes every other step,
    // so the raw per-step velocity alternates 2400 / 0 px/s.
    for (let i = 0; i <= 240; i++) {
      tracker.setRawPosition(Math.floor(i / 2) * 20, 0);
      tracker.step(dt);
    }
    expect(tracker.velocity.x).toBeGreaterThan(1000);
    expect(tracker.velocity.x).toBeLessThan(1400);
  });

  it('records the peak acceleration of a sudden swing', () => {
    const tracker = new CursorTracker();
    for (let i = 0; i < 10; i++) {
      tracker.setRawPosition(0, 500);
      tracker.step(dt);
    }
    for (let i = 1; i <= 10; i++) {
      tracker.setRawPosition(0, 500 - i * 15); // sudden upward flick
      tracker.step(dt);
    }
    expect(tracker.peakAcceleration).toBeGreaterThan(10_000);
  });
});
