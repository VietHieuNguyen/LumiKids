import { describe, expect, it } from 'vitest';
import { replayAdaptiveState } from './adaptive-replay.js';
import type { AdaptiveEvidence } from './adaptive-state.js';

const at = new Date('2026-11-30T10:00:00Z');
const hour = (n: number) => new Date(+at - n * 3_600_000);
const s = (
  id: string,
  score: number,
  hoursAgo: number,
  difficulty: AdaptiveEvidence['difficulty'],
): AdaptiveEvidence => ({
  sessionId: id,
  score,
  completedAt: hour(hoursAgo),
  difficulty,
});

describe('replayAdaptiveState', () => {
  it('reports the raise itself when nothing has been played since', () => {
    expect(
      replayAdaptiveState(
        [s('a', 90, 30, 'EASY'), s('b', 90, 20, 'EASY'), s('c', 90, 10, 'EASY')],
        at,
      ),
    ).toMatchObject({
      targetDifficulty: 'MEDIUM',
      previousDifficulty: 'EASY',
      decision: 'RAISE',
      changedAt: hour(10),
      sessionIds: ['c', 'b', 'a'],
    });
  });

  it('walks up one step at a time and keeps the change point for later sessions', () => {
    const evidence = [
      s('e1', 100, 60, 'EASY'),
      s('e2', 100, 50, 'EASY'),
      s('e3', 100, 40, 'EASY'),
      s('m1', 100, 30, 'MEDIUM'),
      s('m2', 100, 20, 'MEDIUM'),
      s('m3', 100, 10, 'MEDIUM'),
      s('h1', 70, 5, 'HARD'),
    ];
    expect(replayAdaptiveState(evidence, at)).toMatchObject({
      targetDifficulty: 'HARD',
      decision: 'KEEP',
      changedAt: hour(10),
      sessionIds: ['h1'],
    });
  });

  it('lowers again after a raise when the harder sessions go badly', () => {
    const evidence = [
      s('e1', 90, 50, 'EASY'),
      s('e2', 90, 40, 'EASY'),
      s('e3', 90, 30, 'EASY'),
      s('m1', 20, 20, 'MEDIUM'),
      s('m2', 30, 10, 'MEDIUM'),
    ];
    expect(replayAdaptiveState(evidence, at)).toMatchObject({
      targetDifficulty: 'EASY',
      previousDifficulty: 'MEDIUM',
      decision: 'LOWER',
    });
  });

  it('gives the same result whatever the input order', () => {
    const evidence = [
      s('a', 90, 30, 'EASY'),
      s('b', 95, 20, 'EASY'),
      s('c', 88, 10, 'EASY'),
      s('d', 40, 5, 'MEDIUM'),
    ];
    expect(replayAdaptiveState([...evidence].reverse(), at)).toEqual(
      replayAdaptiveState(evidence, at),
    );
  });
});
