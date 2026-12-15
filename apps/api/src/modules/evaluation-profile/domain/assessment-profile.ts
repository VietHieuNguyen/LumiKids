import type {
  CriterionLevel,
  GameDifficulty,
  PlaySessionStatus,
} from '@lumikids/shared';
import { MIN_SCORED_ITEMS } from '../../gameplay/domain/criterion-evaluation.js';
import {
  assessmentProfileRules as rules,
  levelForScore,
  type AssessmentAgeGroup,
} from './assessment-profile-rules.js';

export type AssessmentContext = 'SCHOOL' | 'HOME';

/** v2: one profile per child and age group; contexts and difficulties are combined. */
interface AssessmentProfileScope {
  childId: string;
  ageGroup: AssessmentAgeGroup;
}

export interface AssessmentProfileTarget extends AssessmentProfileScope {
  computedAt: Date;
}

type CriterionTarget = AssessmentProfileTarget & { criterionCode: string };
type SkillTarget = AssessmentProfileTarget & { skillCode: string };

/** A server-scored evaluation joined to the immutable configuration and performance of its session. */
export interface CriterionEvaluationEvidence {
  sessionId: string;
  childId: string;
  criterionCode: string;
  versionId: string;
  ageGroup: string | null;
  context: AssessmentContext | null;
  difficulty: GameDifficulty | null;
  status: PlaySessionStatus;
  /** The recorded session end (PlaySession.endedAt). */
  completedAt: Date | null;
  ruleVersion: string;
  level: CriterionLevel | null;
  score: number | null;
  minimumItemsMet: boolean;
  scoredTaskCount: number | null;
}

interface AssessmentSnapshot extends AssessmentProfileTarget {
  ruleVersion: string;
  scopeVersion: string;
  level: CriterionLevel;
  /** Inclusive local calendar date (YYYY-MM-DD). */
  windowEnd: string | null;
  insufficientEvidenceReasons: string[];
}

/** Evidence sessions counted per context and per difficulty, for tracing and for Adaptive. */
export type EvidenceBreakdown = {
  context: Record<AssessmentContext, number>;
  difficulty: Record<GameDifficulty, number>;
};

export interface CriterionState extends AssessmentSnapshot {
  criterionCode: string;
  evidenceBreakdown: EvidenceBreakdown;
  scoreCS: number | null;
  evidenceSessionCount: number;
  evidenceDayCount: number;
  evidenceContentSetCount: number;
  evidenceTaskCount: number;
  sessionIds: string[];
  evidenceExclusionReasons: string[];
}

export interface SkillState extends AssessmentSnapshot {
  skillCode: string;
  scoreSS: number | null;
  /** Number of in-scope criteria with sufficient evidence. */
  criterionCount: number;
}

export interface ChildDevelopmentProfile extends AssessmentSnapshot {
  scoreCDP: number | null;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
export const EXPIRED_EVIDENCE = 'hết cửa sổ bằng chứng';
const localDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: rules.evidence.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Vietnam calendar date (YYYY-MM-DD) of an instant, the unit of evidence days. */
export function localDay(at: Date | number): string {
  return localDate.format(at);
}

export function evidenceWindowExpired(
  windowEnd: string | null,
  at: Date,
): boolean {
  return windowEnd !== null && windowEnd < localDate.format(at);
}

export function evidenceWindowStart(at: Date): number {
  return Date.parse(`${localDay(at)}T00:00:00+07:00`) - (rules.evidence.windowDays - 1) * MILLISECONDS_PER_DAY;
}

/** Last inclusive calendar day on which the play counts. */
function evidenceExpiration(completion: number): string {
  const day = new Date(`${localDate.format(completion)}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + rules.evidence.windowDays - 1);
  return day.toISOString().slice(0, 10);
}

const scoreLevel = (score: number | null): CriterionLevel =>
  levelForScore(score);

function meanScore(scores: readonly number[]): number {
  // A stable order and compensated sum keep floating-point error away from LEVEL cutoffs.
  let sum = 0;
  let correction = 0;
  for (const score of [...scores].sort((a, b) => a - b)) {
    const next = sum + score;
    correction += sum >= score ? sum - next + score : score - next + sum;
    sum = next;
  }
  return (sum + correction) / scores.length;
}

function isScore(score: number | null): score is number {
  return score !== null && score >= 0 && score <= 100;
}

function isScoredTaskCount(count: number | null): count is number {
  return count !== null && Number.isInteger(count) && count >= MIN_SCORED_ITEMS;
}

function matchesScope(
  candidate: Pick<CriterionEvaluationEvidence, 'childId' | 'ageGroup'>,
  scope: AssessmentProfileScope,
): boolean {
  return (
    candidate.childId === scope.childId &&
    candidate.ageGroup === scope.ageGroup
  );
}

export const ALL_CONTEXTS: readonly AssessmentContext[] = ['SCHOOL', 'HOME'];

/**
 * @param contexts Contexts that may supply evidence. The stored profile uses both; a viewer who
 * may not see home practice gets a profile recomputed from SCHOOL sessions only.
 */
export function calculateCriterionState(
  target: CriterionTarget,
  evaluations: readonly CriterionEvaluationEvidence[],
  contexts: readonly AssessmentContext[] = ALL_CONTEXTS,
): CriterionState | null {
  const criteriaBySkill: Readonly<Record<string, readonly string[]>> =
    rules.criteriaByAgeGroup[target.ageGroup];
  if (
    !Object.values(criteriaBySkill).some((codes) =>
      codes.includes(target.criterionCode),
    )
  ) {
    return null;
  }

  const thresholds = rules.evidence;
  const computedAt = target.computedAt.getTime();
  const cutoff = evidenceWindowStart(target.computedAt);
  const sessionIds = new Set<string>();
  const days = new Set<string>();
  const contentSets = new Set<string>();
  const scores: number[] = [];
  const breakdown: EvidenceBreakdown = {
    context: { SCHOOL: 0, HOME: 0 },
    difficulty: { EASY: 0, MEDIUM: 0, HARD: 0 },
  };
  let latestCompletion: number | null = null;
  let oldestInWindow: number | null = null;
  let taskCount = 0;
  let missingAgeGroup = false;
  let missingConfiguration = false;

  for (const evaluation of evaluations) {
    const completion = evaluation.completedAt?.getTime();
    if (
      evaluation.childId !== target.childId ||
      evaluation.criterionCode !== target.criterionCode ||
      evaluation.status !== 'COMPLETED' ||
      completion === undefined ||
      !Number.isFinite(completion) ||
      completion > computedAt ||
      (evaluation.context !== null && !contexts.includes(evaluation.context))
    )
      continue;

    if (
      evaluation.ageGroup === null ||
      !Object.hasOwn(rules.criteriaByAgeGroup, evaluation.ageGroup)
    ) {
      if (completion >= cutoff) missingAgeGroup = true;
      continue;
    }

    // Current server-scored evaluations can have null LEVEL. Explicit LEVEL_0 is ineligible.
    if (
      !matchesScope(evaluation, target) ||
      !rules.sourceCriterionRuleVersions.includes(evaluation.ruleVersion) ||
      evaluation.level === 'LEVEL_0' ||
      !evaluation.minimumItemsMet ||
      !isScore(evaluation.score) ||
      !isScoredTaskCount(evaluation.scoredTaskCount)
    )
      continue;

    // Sessions recorded before context and difficulty were stored cannot be traced.
    if (evaluation.context === null || evaluation.difficulty === null) {
      if (completion >= cutoff) missingConfiguration = true;
      continue;
    }

    latestCompletion = Math.max(latestCompletion ?? completion, completion);
    if (completion < cutoff || sessionIds.has(evaluation.sessionId)) continue;

    sessionIds.add(evaluation.sessionId);
    oldestInWindow = Math.min(oldestInWindow ?? completion, completion);
    breakdown.context[evaluation.context] += 1;
    breakdown.difficulty[evaluation.difficulty] += 1;
    days.add(localDate.format(completion));
    contentSets.add(evaluation.versionId);
    scores.push(evaluation.score);
    taskCount += evaluation.scoredTaskCount;
  }

  // The snapshot stays current until its oldest session leaves the 30-day window; the reader and
  // the sweeper recompute it after that day. With nothing left in the window, keep the last
  // session's expiry so the profile can say the evidence has expired.
  const windowEnd =
    oldestInWindow !== null
      ? evidenceExpiration(oldestInWindow)
      : latestCompletion === null
        ? null
        : evidenceExpiration(latestCompletion);
  const insufficientEvidenceReasons: string[] = [];
  if (evidenceWindowExpired(windowEnd, target.computedAt)) {
    insufficientEvidenceReasons.push(EXPIRED_EVIDENCE);
  } else {
    if (sessionIds.size < thresholds.minimumSessions) {
      insufficientEvidenceReasons.push(`chỉ có ${sessionIds.size} phiên`);
    }
    if (days.size < thresholds.minimumDays) {
      insufficientEvidenceReasons.push(`chỉ ${days.size} ngày`);
    }
    if (contentSets.size < thresholds.minimumContentSets) {
      insufficientEvidenceReasons.push(`chỉ ${contentSets.size} bộ nội dung`);
    }
    if (taskCount < thresholds.minimumTasks) {
      insufficientEvidenceReasons.push(
        `${taskCount}/${thresholds.minimumTasks} nhiệm vụ`,
      );
    }
  }

  const scoreCS =
    insufficientEvidenceReasons.length === 0 ? meanScore(scores) : null;
  return {
    ...target,
    ruleVersion: rules.ruleVersions.criterionState,
    scopeVersion: rules.scopeVersion,
    windowEnd,
    evidenceSessionCount: sessionIds.size,
    evidenceDayCount: days.size,
    evidenceContentSetCount: contentSets.size,
    evidenceTaskCount: taskCount,
    sessionIds: [...sessionIds].sort((a, b) => a.localeCompare(b, 'en')),
    scoreCS,
    level: scoreLevel(scoreCS),
    insufficientEvidenceReasons,
    evidenceExclusionReasons: [
      ...(missingAgeGroup ? ['thiếu nhóm tuổi'] : []),
      ...(missingConfiguration ? ['thiếu bối cảnh hoặc độ khó'] : []),
    ],
    evidenceBreakdown: breakdown,
  };
}

function summarizeRequiredScores<T extends AssessmentSnapshot>(
  target: AssessmentProfileTarget,
  requiredCodes: readonly string[],
  snapshots: readonly T[],
  inputRuleVersion: string,
  label: string,
  read: (snapshot: T) => { code: string; score: number | null },
) {
  const computedDay = localDate.format(target.computedAt);
  const latestByCode = new Map<string, { snapshot: T; score: number | null }>();
  for (const snapshot of snapshots) {
    if (
      !matchesScope(snapshot, target) ||
      snapshot.ruleVersion !== inputRuleVersion ||
      snapshot.scopeVersion !== rules.scopeVersion ||
      snapshot.computedAt > target.computedAt
    )
      continue;

    const { code, score } = read(snapshot);
    const previous = latestByCode.get(code);
    if (!previous || snapshot.computedAt > previous.snapshot.computedAt) {
      latestByCode.set(code, { snapshot, score });
    }
  }

  let windowEnd: string | null = null;
  const scores: number[] = [];
  const insufficientEvidenceReasons: string[] = [];

  for (const code of requiredCodes) {
    const entry = latestByCode.get(code);
    const expiry = entry?.snapshot.windowEnd ?? null;
    if (expiry !== null && expiry < computedDay) {
      insufficientEvidenceReasons.push(
        `${EXPIRED_EVIDENCE} cho ${label} ${code}`,
      );
      continue;
    }
    if (
      !entry ||
      expiry === null ||
      entry.snapshot.level === 'LEVEL_0' ||
      !isScore(entry.score)
    ) {
      insufficientEvidenceReasons.push(`thiếu bằng chứng cho ${label} ${code}`);
      continue;
    }

    scores.push(entry.score);
    if (windowEnd === null || expiry < windowEnd) windowEnd = expiry;
  }

  const complete = insufficientEvidenceReasons.length === 0;
  return {
    score: complete ? meanScore(scores) : null,
    windowEnd: complete ? windowEnd : null,
    count: scores.length,
    insufficientEvidenceReasons,
  };
}

export function calculateSkillState(
  target: SkillTarget,
  criteria: readonly CriterionState[],
): SkillState | null {
  const skillCode = rules.skillCodes.find((code) => code === target.skillCode);
  if (!skillCode) return null;

  const { score, count, windowEnd, insufficientEvidenceReasons } =
    summarizeRequiredScores(
      target,
      rules.criteriaByAgeGroup[target.ageGroup][skillCode],
      criteria,
      rules.ruleVersions.criterionState,
      'chỉ số',
      (state) => ({ code: state.criterionCode, score: state.scoreCS }),
    );

  return {
    ...target,
    ruleVersion: rules.ruleVersions.skillState,
    scopeVersion: rules.scopeVersion,
    scoreSS: score,
    level: scoreLevel(score),
    windowEnd,
    criterionCount: count,
    insufficientEvidenceReasons,
  };
}

export function calculateChildDevelopmentProfile(
  target: AssessmentProfileTarget,
  skills: readonly SkillState[],
): ChildDevelopmentProfile {
  const { score, windowEnd, insufficientEvidenceReasons } =
    summarizeRequiredScores(
      target,
      rules.skillCodes,
      skills,
      rules.ruleVersions.skillState,
      'chuẩn',
      (state) => ({ code: state.skillCode, score: state.scoreSS }),
    );

  return {
    ...target,
    ruleVersion: rules.ruleVersions.childDevelopmentProfile,
    scopeVersion: rules.scopeVersion,
    scoreCDP: score,
    level: scoreLevel(score),
    windowEnd,
    insufficientEvidenceReasons,
  };
}
