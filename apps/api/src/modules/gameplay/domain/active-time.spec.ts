import { describe, expect, it } from 'vitest';
import {
  activeSeconds,
  advanceClock,
  dataCompleteness,
  type ActivityClock,
} from './active-time.js';

const start = new Date('2026-12-01T08:00:00.000Z');
const at = (seconds: number) => new Date(start.getTime() + seconds * 1000);
const fresh: ActivityClock = {
  activeMs: 0,
  syncGapCount: 0,
  lastSyncAt: start,
  presence: 'ACTIVE',
};

function run(steps: [number, 'ACTIVE' | 'PAUSED'][]) {
  return steps.reduce(
    (clock, [seconds, state]) => advanceClock(clock, at(seconds), state),
    fresh,
  );
}

describe('active play time (FR-3.6 AC-05)', () => {
  it('counts the intervals kept by heartbeats', () => {
    const clock = run([
      [10, 'ACTIVE'],
      [20, 'ACTIVE'],
      [25, 'ACTIVE'],
    ]);
    expect(activeSeconds(clock)).toBe(25);
    expect(dataCompleteness(clock, true)).toBe('COMPLETE');
  });

  it('leaves out the time the page was hidden', () => {
    const clock = run([
      [10, 'ACTIVE'],
      [15, 'PAUSED'], // hidden after 15 s
      [315, 'ACTIVE'], // back five minutes later
      [325, 'ACTIVE'],
    ]);
    expect(activeSeconds(clock)).toBe(25);
    expect(clock.syncGapCount).toBe(0);
    expect(dataCompleteness(clock, true)).toBe('COMPLETE');
  });

  it('treats a long silence while active as a lost connection', () => {
    const clock = run([
      [10, 'ACTIVE'],
      [130, 'ACTIVE'], // two minutes without any sync
      [140, 'ACTIVE'],
    ]);
    expect(activeSeconds(clock)).toBe(20);
    expect(clock.syncGapCount).toBe(1);
    expect(dataCompleteness(clock, true)).toBe('INTERRUPTED');
  });

  it('accepts a gap up to the limit and ignores syncs that arrive out of order', () => {
    const clock = run([
      [30, 'ACTIVE'],
      [20, 'PAUSED'],
    ]);
    expect(activeSeconds(clock)).toBe(30);
    expect(clock.lastSyncAt).toEqual(at(30));
    expect(clock.presence).toBe('PAUSED');
  });

  it('marks an abnormal end as interrupted even without gaps', () => {
    expect(dataCompleteness(run([[10, 'ACTIVE']]), false)).toBe('INTERRUPTED');
  });
});
