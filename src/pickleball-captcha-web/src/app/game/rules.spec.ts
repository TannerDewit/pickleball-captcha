import { COURT } from './game-config';
import { flightTimeFor, speedToCarry } from './physics';
import { isKitchenVolley, judgeLanding } from './rules';

const midX = (COURT.left + COURT.right) / 2;

describe('judgeLanding', () => {
  it('calls a player shot into the bot court "in"', () => {
    expect(judgeLanding({ x: midX, y: COURT.top + 100 }, 'player')).toBe('in');
  });

  it('calls a shot past the baseline "out"', () => {
    expect(judgeLanding({ x: midX, y: COURT.top - 20 }, 'player')).toBe('out');
  });

  it('calls a shot wide of the sideline "out"', () => {
    expect(judgeLanding({ x: COURT.right + 20, y: COURT.top + 100 }, 'player')).toBe('out');
  });

  it('counts a ball touching the line as "in"', () => {
    expect(judgeLanding({ x: COURT.right + 2, y: COURT.top + 100 }, 'player')).toBe('in');
  });

  it('calls a shot that lands on the hitter\'s own side "net"', () => {
    expect(judgeLanding({ x: midX, y: COURT.netY + 30 }, 'player')).toBe('net');
  });

  it('mirrors the rules for the bot', () => {
    expect(judgeLanding({ x: midX, y: COURT.bottom - 50 }, 'bot')).toBe('in');
    expect(judgeLanding({ x: midX, y: COURT.bottom + 30 }, 'bot')).toBe('out');
  });
});

describe('isKitchenVolley', () => {
  const inKitchen = COURT.netY + COURT.kitchenDepth / 2;
  const onKitchenLine = COURT.netY + COURT.kitchenDepth;
  const atBaseline = COURT.bottom;

  it('faults a volley from inside the kitchen', () => {
    expect(isKitchenVolley('player', inKitchen, 0)).toBe(true);
  });

  it('faults a volley from the kitchen line', () => {
    expect(isKitchenVolley('player', onKitchenLine, 0)).toBe(true);
  });

  it('allows volleys from behind the kitchen', () => {
    expect(isKitchenVolley('player', atBaseline, 0)).toBe(false);
  });

  it('allows playing a bounced ball from the kitchen', () => {
    expect(isKitchenVolley('player', inKitchen, 1)).toBe(false);
  });

  it('applies to the bot on its side of the net', () => {
    expect(isKitchenVolley('bot', COURT.netY - 20, 0)).toBe(true);
    expect(isKitchenVolley('bot', COURT.top, 0)).toBe(false);
  });
});

describe('flightTimeFor', () => {
  it('makes slower shots land shorter (closer to the net)', () => {
    const distance = (speed: number) => speed * flightTimeFor(speed);
    expect(distance(300)).toBeLessThan(distance(600));
    expect(distance(600)).toBeLessThan(distance(1000));
  });

  it('makes harder shots fly flatter (less time in the air)', () => {
    expect(flightTimeFor(1000)).toBeLessThan(flightTimeFor(300));
  });

  it('speedToCarry is the inverse: that speed carries exactly that distance', () => {
    const speed = speedToCarry(400);
    expect(speed * flightTimeFor(speed)).toBeCloseTo(400);
  });
});
