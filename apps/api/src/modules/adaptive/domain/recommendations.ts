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

export interface CandidateActivity {
  versionId: string;
  activityId: string;
  gameName: string;
  gameType: GameType;
  difficulty: AdaptiveDifficulty;
  /** The criterion the version is scored on. */
  criterionCode: string;
  /** Latest time this child started the version; null when never played. */
  lastPlayedAt: Date | null;
  /** The child can already play it (open assignment or family pick). */
  alreadyAssigned: boolean;
}

export interface RecommendationDraft {
  versionId: string;
  activityId: string;
  gameName: string;
  gameType: GameType;
  difficulty: AdaptiveDifficulty;
  criterionCode: string;
  level: CriterionLevel;
  scoreCS: number | null;
  reason: string;
  evidenceSessionIds: string[];
  alreadyAssigned: boolean;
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
 * Up to three approved activities at each criterion's ADAPT-1 target difficulty, weakest criterion
 * first, one per criterion before any criterion gets a second. Games the child does not already
 * have come first, then games not played for 30 days. Deterministic for the same input.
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
    const options = candidates
      .filter(
        (candidate) =>
          candidate.criterionCode === standing.criterionCode &&
          candidate.difficulty === difficulty,
      )
      .sort((a, b) => {
        const aPlayed = a.lastPlayedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
        const bPlayed = b.lastPlayedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
        return (
          // Something new to the adult first: not already assigned, then not played recently.
          Number(a.alreadyAssigned) - Number(b.alreadyAssigned) ||
          Number(aPlayed >= freshBefore) - Number(bPlayed >= freshBefore) ||
          aPlayed - bPlayed ||
          a.gameName.localeCompare(b.gameName, 'vi') ||
          a.versionId.localeCompare(b.versionId)
        );
      });
    const reason = `${standingText(standing)} Độ khó gợi ý: ${difficultyLabels[difficulty]}. ${target?.reason ?? ''}`.trim();
    return { standing, target, options, reason };
  });

  const picked: RecommendationDraft[] = [];
  for (let round = 0; picked.length < rules.maxRecommendations; round += 1) {
    let added = false;
    for (const { standing, target, options, reason } of queues) {
      const option = options[round];
      if (!option || picked.length >= rules.maxRecommendations) continue;
      picked.push({
        versionId: option.versionId,
        activityId: option.activityId,
        gameName: option.gameName,
        gameType: option.gameType,
        difficulty: option.difficulty,
        criterionCode: standing.criterionCode,
        level: standing.level,
        scoreCS: standing.scoreCS,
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
