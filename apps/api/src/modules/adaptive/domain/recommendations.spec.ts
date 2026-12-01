import { describe, expect, it } from 'vitest';
import type { AdaptiveStateDraft } from './adaptive-state.js';
import {
  recommendActivities,
  type CandidateActivity,
  type CriterionStanding,
} from './recommendations.js';

const now = new Date('2026-11-30T10:00:00Z');
const daysAgo = (n: number) => new Date(+now - n * 86_400_000);

const standing = (
  criterionCode: string,
  level: CriterionStanding['level'],
  scoreCS: number | null,
  lastPracticedAt: Date | null = null,
): CriterionStanding => ({ criterionCode, level, scoreCS, lastPracticedAt });

let next = 0;
const game = (
  criterionCode: string,
  difficulty: CandidateActivity['difficulty'] = 'EASY',
  lastPlayedAt: Date | null = null,
  activityName = `Trò ${criterionCode}`,
  alreadyAssigned = false,
  activityId?: string,
): CandidateActivity => {
  next += 1;
  const id = `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`;
  return {
    versionId: id,
    activityId: activityId ?? id,
    activityName,
    gameType: 'COUNTING',
    difficulty,
    criterionCode,
    lastPlayedAt,
    alreadyAssigned,
  };
};

const target = (
  difficulty: AdaptiveStateDraft['targetDifficulty'],
): AdaptiveStateDraft => ({
  targetDifficulty: difficulty,
  previousDifficulty: null,
  changedAt: null,
  decision: 'KEEP',
  reason: `Giữ độ khó.`,
  sessionIds: ['s1'],
  ruleVersion: 'adapt-v1',
  computedAt: now,
});

describe('recommendActivities', () => {
  it('puts LEVEL_1 before LEVEL_2 before the lowest score, and criteria without evidence last', () => {
    const result = recommendActivities(
      [
        standing('42', 'LEVEL_0', null),
        standing('43', 'LEVEL_3', 70),
        standing('44', 'LEVEL_2', 55),
        standing('45', 'LEVEL_1', 30),
        standing('46', 'LEVEL_4', 90),
      ],
      new Map(),
      ['42', '43', '44', '45', '46'].map((code) => game(code)),
      now,
    );
    expect(result.map((item) => item.criterionCode)).toEqual(['45', '44', '43']);
    expect(result[0].reason).toContain('Chỉ số 45 đang ở Mức 1');
  });

  it('breaks ties by the criterion practised longest ago, then by code', () => {
    const result = recommendActivities(
      [
        standing('47', 'LEVEL_2', 50, daysAgo(1)),
        standing('46', 'LEVEL_2', 50, daysAgo(1)),
        standing('48', 'LEVEL_2', 50, daysAgo(9)),
        standing('49', 'LEVEL_2', 50, null),
      ],
      new Map(),
      ['46', '47', '48', '49'].map((code) => game(code)),
      now,
    );
    expect(result.map((item) => item.criterionCode)).toEqual(['49', '48', '46']);
  });

  it('suggests an activity only when it has a version at the target difficulty', () => {
    const pattern = '00000000-0000-4000-8000-0000000000a6';
    const result = recommendActivities(
      [standing('46', 'LEVEL_4', 90)],
      new Map([['46', target('MEDIUM')]]),
      [
        game('46', 'EASY', null, 'Quy tắc', false, pattern),
        game('46', 'MEDIUM', null, 'Quy tắc', false, pattern),
        game('46', 'MEDIUM', null, 'Quy tắc', false, pattern),
        game('46', 'HARD', null, 'Quy tắc', false, pattern),
      ],
      now,
    );
    expect(result).toEqual([
      expect.objectContaining({
        activityId: pattern,
        targetDifficulty: 'MEDIUM',
        versionCount: 2,
        evidenceSessionIds: ['s1'],
      }),
    ]);
    expect(result[0].reason).toContain('Độ khó luyện: Trung bình');
    // Only EASY and HARD versions: nothing at the MEDIUM target, so nothing is suggested.
    expect(
      recommendActivities(
        [standing('46', 'LEVEL_4', 90)],
        new Map([['46', target('MEDIUM')]]),
        [game('46', 'EASY'), game('46', 'HARD')],
        now,
      ),
    ).toEqual([]);
  });

  it('gives each criterion one activity before a second, never more than three, fresh games first', () => {
    const recent = game('45', 'EASY', daysAgo(2), 'A gần đây');
    const fresh = game('45', 'EASY', daysAgo(40), 'Z lâu rồi');
    const never = game('45', 'EASY', null, 'M chưa chơi');
    const result = recommendActivities(
      [standing('45', 'LEVEL_1', 20), standing('46', 'LEVEL_2', 50)],
      new Map(),
      [recent, fresh, never, game('46')],
      now,
    );
    expect(result.map((item) => item.activityId)).toEqual([
      never.activityId,
      result[1].activityId,
      fresh.activityId,
    ]);
    expect(result[1].criterionCode).toBe('46');
  });

  it('puts games the child already has after new ones and flags them', () => {
    const assigned = game('46', 'EASY', null, 'A đã giao', true);
    const fresh = game('46', 'EASY', daysAgo(5), 'Z chưa giao');
    const result = recommendActivities(
      [standing('46', 'LEVEL_1', 10)],
      new Map(),
      [assigned, fresh],
      now,
    );
    expect(result.map((item) => [item.activityId, item.alreadyAssigned])).toEqual([
      [fresh.activityId, false],
      [assigned.activityId, true],
    ]);
  });

  it('returns nothing when no saved activity fits', () => {
    expect(
      recommendActivities([standing('42', 'LEVEL_1', 10)], new Map(), [], now),
    ).toEqual([]);
  });
});
