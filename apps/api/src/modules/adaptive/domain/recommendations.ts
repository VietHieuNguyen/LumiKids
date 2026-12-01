import type { CriterionLevel, GameType } from '@lumikids/shared';
import {
  adaptiveRules as rules,
  type AdaptiveDifficulty,
} from './adaptive-rules.js';
import { difficultyLabels, type AdaptiveStateDraft } from './adaptive-state.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CriterionStanding {
  criterionCode: string;
  level: CriterionLevel;
  scoreCS: number | null;
  /** Latest valid session of the criterion; null when never practised. */
  lastPracticedAt: Date | null;
}

/** One saved version the child could be given; grouped into activities below. */
export interface CandidateActivity {
  versionId: string;
  activityId: string;
  activityName: string;
  gameType: GameType;
  difficulty: AdaptiveDifficulty;
  /** The criterion the version is scored on. */
  criterionCode: string;
  /** Latest time this child started the version; null when never played. */
  lastPlayedAt: Date | null;
  /** The child can already play it (open assignment or family pick). */
  alreadyAssigned: boolean;
}

/**
 * An activity to practise (FR-4.2). The version is not chosen here: assigning it at the child's
 * level runs the adaptive allocation, so suggestions and assignments follow one rule.
 */
export interface RecommendationDraft {
  activityId: string;
  activityName: string;
  gameType: GameType;
  criterionCode: string;
  level: CriterionLevel;
  scoreCS: number | null;
  /** ADAPT-1 target of the criterion: only activities with a version at it are suggested. */
  targetDifficulty: AdaptiveDifficulty;
  /** Versions at the target that fit the child's age group. */
  versionCount: number;
  reason: string;
  evidenceSessionIds: string[];
  /** The child can already play a version of it. */
  alreadyAssigned: boolean;
}

interface ActivityOption {
  activityId: string;
  activityName: string;
  gameType: GameType;
  versionCount: number;
  lastPlayedAt: number;
  alreadyAssigned: boolean;
}

/** Versions at one difficulty, grouped by activity. */
function activityOptions(versions: readonly CandidateActivity[]): ActivityOption[] {
  const byActivity = new Map<string, ActivityOption>();
  for (const version of versions) {
    const played = version.lastPlayedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
    const option = byActivity.get(version.activityId);
    if (!option) {
      byActivity.set(version.activityId, {
        activityId: version.activityId,
        activityName: version.activityName,
        gameType: version.gameType,
        versionCount: 1,
        lastPlayedAt: played,
        alreadyAssigned: version.alreadyAssigned,
      });
      continue;
    }
    option.versionCount += 1;
    option.lastPlayedAt = Math.max(option.lastPlayedAt, played);
    option.alreadyAssigned ||= version.alreadyAssigned;
  }
  return [...byActivity.values()];
}

/** LEVEL_1, then LEVEL_2, then the others by score; criteria without evidence come last. */
function priorityBucket(level: CriterionLevel): number {
  if (level === 'LEVEL_1') return 0;
  if (level === 'LEVEL_2') return 1;
  if (level === 'LEVEL_0') return 3;
  return 2;
}

function compareCriteria(a: CriterionStanding, b: CriterionStanding): number {
  return (
    priorityBucket(a.level) - priorityBucket(b.level) ||
    (a.scoreCS ?? Number.POSITIVE_INFINITY) -
      (b.scoreCS ?? Number.POSITIVE_INFINITY) ||
    // Practised longest ago (or never) first (FR-4.2 AC-02).
    (a.lastPracticedAt?.getTime() ?? Number.NEGATIVE_INFINITY) -
      (b.lastPracticedAt?.getTime() ?? Number.NEGATIVE_INFINITY) ||
    a.criterionCode.localeCompare(b.criterionCode, 'en', { numeric: true })
  );
}

const percent = (value: number) =>
  `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

function standingText(standing: CriterionStanding): string {
  const code = `Chỉ số ${standing.criterionCode}`;
  if (standing.level === 'LEVEL_0' || standing.scoreCS === null)
    return `${code} chưa đủ dữ liệu, cần thêm lượt chơi.`;
  return `${code} đang ở Mức ${standing.level.replace('LEVEL_', '')} (${percent(standing.scoreCS)}).`;
}

/**
 * Up to three activities for the weakest criteria, each with at least one version at the
 * criterion's ADAPT-1 target difficulty. One activity per criterion before any criterion gets a
 * second. Activities the child does not already have come first, then those not played for 30 days,
 * then the one played longest ago. Deterministic for the same input.
 */
export function recommendActivities(
  standings: readonly CriterionStanding[],
  targets: ReadonlyMap<string, AdaptiveStateDraft>,
  candidates: readonly CandidateActivity[],
  now: Date,
): RecommendationDraft[] {
  const freshBefore = now.getTime() - rules.freshDays * MILLISECONDS_PER_DAY;
  const ordered = [...standings].sort(compareCriteria);
  const queues = ordered.map((standing) => {
    const target = targets.get(standing.criterionCode);
    const difficulty = target?.targetDifficulty ?? rules.initial;
    const options = activityOptions(
      candidates.filter(
        (candidate) =>
          candidate.criterionCode === standing.criterionCode &&
          candidate.difficulty === difficulty,
      ),
    ).sort(
      (a, b) =>
        Number(a.alreadyAssigned) - Number(b.alreadyAssigned) ||
        Number(a.lastPlayedAt >= freshBefore) -
          Number(b.lastPlayedAt >= freshBefore) ||
        a.lastPlayedAt - b.lastPlayedAt ||
        a.activityName.localeCompare(b.activityName, 'vi') ||
        a.activityId.localeCompare(b.activityId),
    );
    const reason = `${standingText(standing)} Độ khó luyện: ${difficultyLabels[difficulty]}. ${target?.reason ?? ''}`.trim();
    return { standing, target, difficulty, options, reason };
  });

  const picked: RecommendationDraft[] = [];
  for (let round = 0; picked.length < rules.maxRecommendations; round += 1) {
    let added = false;
    for (const { standing, target, difficulty, options, reason } of queues) {
      const option = options[round];
      if (!option || picked.length >= rules.maxRecommendations) continue;
      picked.push({
        activityId: option.activityId,
        activityName: option.activityName,
        gameType: option.gameType,
        criterionCode: standing.criterionCode,
        level: standing.level,
        scoreCS: standing.scoreCS,
        targetDifficulty: difficulty,
        versionCount: option.versionCount,
        reason,
        evidenceSessionIds: target?.sessionIds ?? [],
        alreadyAssigned: option.alreadyAssigned,
      });
      added = true;
    }
    if (!added) break;
  }
  return picked;
}
