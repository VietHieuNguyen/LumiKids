import { describe, expect, it } from 'vitest';
import type { CriterionEvaluationEvidence } from './assessment-profile.js';
import { assessmentTrend } from './assessment-trend.js';

const scope = { childId: 'child-1', ageGroup: '3-4' as const };
const now = new Date('2026-11-25T05:00:00Z');

function session(
  id: string,
  completedAt: string,
  score: number,
  overrides: Partial<CriterionEvaluationEvidence> = {},
): CriterionEvaluationEvidence {
  return {
    sessionId: id,
    childId: scope.childId,
    criterionCode: '42',
    versionId: 'version-1',
    ageGroup: scope.ageGroup,
    context: 'SCHOOL',
    difficulty: 'EASY',
    status: 'COMPLETED',
    completedAt: new Date(completedAt),
    level: null,
    ruleVersion: 'ce-score-v2',
    minimumItemsMet: true,
    scoredTaskCount: 5,
    score,
    ...overrides,
  };
}

const evidence = [
  // 20/11 (Vietnam): two sessions of one game; not enough evidence yet.
  session('a', '2026-11-20T03:00:00Z', 60),
  session('b', '2026-11-20T04:00:00Z', 70),
  // 21/11: a second day and a second game; 16 tasks in all, so CS 42 gets a level.
  session('c', '2026-11-21T03:00:00Z', 80, { versionId: 'version-2', scoredTaskCount: 6 }),
  // 22/11 at home.
  session('d', '2026-11-22T03:00:00Z', 10, { context: 'HOME' }),
  // Outside the 90-day horizon: no point of its own.
  session('old', '2026-08-01T03:00:00Z', 100),
];

describe('assessmentTrend (FR-4.1 AC-03)', () => {
  it('gives the profile as it stood at the end of each day with play', () => {
    const points = assessmentTrend(scope, evidence, now);
    expect(points.map((point) => [point.day, point.sessionCount])).toEqual([
      ['2026-11-20', 2],
      ['2026-11-21', 1],
      ['2026-11-22', 1],
    ]);
    const cs42 = points.map(
      (point) => point.criteria.find((row) => row.criterionCode === '42')!,
    );
    expect(cs42[0]).toMatchObject({ level: 'LEVEL_0', scoreCS: null });
    expect(cs42[1].level).toBe('LEVEL_3');
    expect(cs42[1].scoreCS).toBeCloseTo(70);
    expect(cs42[2].level).toBe('LEVEL_2');
    expect(cs42[2].scoreCS).toBeCloseTo(55);
    // Other criteria have no evidence, so the standard and the profile stay at LEVEL_0.
    expect(points[1].skills.find((row) => row.skillCode === '15')?.level).toBe('LEVEL_0');
    expect(points[1].profile).toEqual({ scoreCDP: null, level: 'LEVEL_0' });
  });

  it('leaves out home practice for a viewer who may see school sessions only', () => {
    const points = assessmentTrend(scope, evidence, now, ['SCHOOL']);
    expect(points.map((point) => point.day)).toEqual(['2026-11-20', '2026-11-21']);
    expect(points.at(-1)?.criteria.find((row) => row.criterionCode === '42')?.scoreCS).toBeCloseTo(70);
  });

  it('ignores other age groups and has no point without play', () => {
    expect(
      assessmentTrend(scope, [session('x', '2026-11-21T03:00:00Z', 90, { ageGroup: '4-5' })], now),
    ).toEqual([]);
  });

  it('attaches per-day chronological session details with resolved game names and respects viewer contexts', () => {
    const versions = new Map([
      ['version-1', { gameName: 'Tách, gộp số lượng (v1)', gameType: 'QUANTITY' }],
      ['version-2', { gameName: 'Tách, gộp số lượng (v2)', gameType: 'QUANTITY' }],
    ]);
    const points = assessmentTrend(scope, evidence, now, ['SCHOOL', 'HOME'], versions);
    expect(points[0].sessions).toEqual([
      expect.objectContaining({
        sessionId: 'a',
        criterionCode: '42',
        gameName: 'Tách, gộp số lượng (v1)',
        difficulty: 'EASY',
        context: 'SCHOOL',
        score: 60,
        scoredTaskCount: 5,
      }),
      expect.objectContaining({
        sessionId: 'b',
        criterionCode: '42',
        gameName: 'Tách, gộp số lượng (v1)',
        score: 70,
      }),
    ]);
    expect(points[1].sessions[0]).toMatchObject({
      sessionId: 'c',
      gameName: 'Tách, gộp số lượng (v2)',
      score: 80,
      scoredTaskCount: 6,
    });
    expect(points[2].sessions[0]).toMatchObject({ sessionId: 'd', context: 'HOME', score: 10 });
    const schoolOnly = assessmentTrend(scope, evidence, now, ['SCHOOL'], versions);
    expect(schoolOnly.flatMap((p) => p.sessions).some((s) => s.context === 'HOME')).toBe(false);
  });
});
