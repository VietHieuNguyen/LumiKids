import { describe, expect, it } from 'vitest';
import {
  nextAdaptiveState,
  type AdaptiveEvidence,
  type PreviousAdaptiveState,
} from './adaptive-state.js';

const at = new Date('2026-11-30T10:00:00Z');
const day = (n: number) => new Date(+at - n * 86_400_000);

function session(
  id: string,
  score: number,
  daysAgo: number,
  difficulty: AdaptiveEvidence['difficulty'] = 'EASY',
): AdaptiveEvidence {
  return { sessionId: id, score, completedAt: day(daysAgo), difficulty };
}

describe('ADAPT-1 nextAdaptiveState', () => {
  it.each([
    {scores:[39,40],decision:'LOWER',targetDifficulty:'EASY'},
    {scores:[39,41],decision:'KEEP',targetDifficulty:'MEDIUM'},
    {scores:[84,85,85],decision:'KEEP',targetDifficulty:'MEDIUM'},
    {scores:[84,85,86],decision:'RAISE',targetDifficulty:'HARD'},
    {scores:[100,100],decision:'KEEP',targetDifficulty:'MEDIUM'},
  ])('uses the exact BR-18 boundary for $scores',({scores,decision,targetDifficulty})=>{
    const evidence=scores.map((score,i)=>session(String(i),score,i+1,'MEDIUM'));
    expect(nextAdaptiveState({targetDifficulty:'MEDIUM',changedAt:null},evidence,at))
      .toMatchObject({decision,targetDifficulty});
  });
  it('starts at EASY with no evidence', () => {
    expect(nextAdaptiveState(null, [], at)).toMatchObject({
      targetDifficulty: 'EASY',
      previousDifficulty: null,
      changedAt: null,
      decision: 'INITIAL',
      sessionIds: [],
      ruleVersion: 'adapt-v1',
    });
  });

  it('raises one step after three recent sessions averaging at least 85%', () => {
    const result = nextAdaptiveState(
      null,
      [
        session('a', 80, 4),
        session('b', 90, 3),
        session('c', 85, 2),
        session('d', 95, 1),
      ],
      at,
    );
    expect(result).toMatchObject({
      targetDifficulty: 'MEDIUM',
      previousDifficulty: 'EASY',
      changedAt: at,
      decision: 'RAISE',
      sessionIds: ['d', 'c', 'b'],
    });
    expect(result.reason).toContain('Tăng từ Dễ lên Trung bình');
  });

  it('keeps the target when the three latest average just below 85%', () => {
    expect(
      nextAdaptiveState(
        null,
        [session('a', 84, 3), session('b', 85, 2), session('c', 85, 1)],
        at,
      ),
    ).toMatchObject({ targetDifficulty: 'EASY', decision: 'INITIAL' });
  });

  it('lowers one step after two recent sessions averaging below 40%', () => {
    const previous: PreviousAdaptiveState = {
      targetDifficulty: 'HARD',
      changedAt: day(10),
    };
    expect(
      nextAdaptiveState(
        previous,
        [session('a', 30, 2, 'HARD'), session('b', 45, 1, 'HARD')],
        at,
      ),
    ).toMatchObject({
      targetDifficulty: 'MEDIUM',
      previousDifficulty: 'HARD',
      decision: 'LOWER',
      sessionIds: ['b', 'a'],
    });
  });

  it('never goes above HARD or below EASY', () => {
    expect(
      nextAdaptiveState(
        { targetDifficulty: 'HARD', changedAt: null },
        [session('a', 100, 3, 'HARD'), session('b', 100, 2, 'HARD'), session('c', 100, 1, 'HARD')],
        at,
      ),
    ).toMatchObject({ targetDifficulty: 'HARD', decision: 'KEEP' });
    expect(
      nextAdaptiveState(null, [session('a', 0, 2), session('b', 0, 1)], at),
    ).toMatchObject({ targetDifficulty: 'EASY', decision: 'INITIAL' });
  });

  it('only counts sessions at the current target and after the last change, so it cannot oscillate', () => {
    const previous: PreviousAdaptiveState = {
      targetDifficulty: 'MEDIUM',
      changedAt: day(2),
    };
    const evidence = [
      // Before the raise to MEDIUM: these earned it and must not count again.
      session('old-1', 100, 5, 'MEDIUM'),
      session('old-2', 100, 4, 'MEDIUM'),
      session('old-3', 100, 3, 'MEDIUM'),
      // Other difficulties are ignored.
      session('easy', 10, 1, 'EASY'),
      session('new', 20, 1, 'MEDIUM'),
    ];
    expect(nextAdaptiveState(previous, evidence, at)).toMatchObject({
      targetDifficulty: 'MEDIUM',
      decision: 'KEEP',
      changedAt: day(2),
      sessionIds: ['new'],
    });
  });

  it('ignores sessions outside the 30-day window, in the future, or duplicated', () => {
    expect(
      nextAdaptiveState(
        null,
        [
          session('old', 100, 31),
          session('a', 100, 2),
          session('a', 100, 2),
          session('b', 100, 1),
          { ...session('future', 100, 0), completedAt: new Date(+at + 1) },
        ],
        at,
      ),
    ).toMatchObject({ decision: 'INITIAL', sessionIds: ['b', 'a'] });
  });

  it('is deterministic regardless of input order', () => {
    const evidence = [session('a', 90, 3), session('b', 90, 2), session('c', 90, 1)];
    expect(nextAdaptiveState(null, [...evidence].reverse(), at)).toEqual(
      nextAdaptiveState(null, evidence, at),
    );
  });
});
