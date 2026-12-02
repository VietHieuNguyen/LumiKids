import { z } from "zod";
import { criterionLevelSchema } from "./assessment.js";
import { gameDifficultySchema } from "./game-content/authoring.js";
import { gameTypeSchema } from "./game-content/common.js";

const ageGroupSchema = z.enum(["3-4", "4-5", "5-6"]);
const contextSchema = z.enum(["SCHOOL", "HOME"]);
const scoreSchema = z.number().min(0).max(100).nullable();
const countSchema = z.number().int().nonnegative();
/**
 * The latest result of the same layer that had enough evidence, kept for a profile whose current
 * result is LEVEL_0 ("lần đánh giá gần nhất"). Null when there was none, or the viewer may not see it.
 */
const lastSufficientSchema = z
  .object({
    level: criterionLevelSchema,
    score: z.number().min(0).max(100),
    computedAt: z.iso.datetime(),
  })
  .nullable();

const snapshotSchema = z.object({
  ruleVersion: z.string(),
  level: criterionLevelSchema,
  computedAt: z.iso.datetime(),
  windowEnd: z.iso.date().nullable(),
  insufficientEvidenceReasons: z.array(z.string()),
  lastSufficient: lastSufficientSchema,
});

/** Evidence sessions per context and per difficulty (v2 combines them into one profile). */
const evidenceBreakdownSchema = z.object({
  context: z.object({ SCHOOL: countSchema, HOME: countSchema }),
  difficulty: z.object({ EASY: countSchema, MEDIUM: countSchema, HARD: countSchema }),
});

/** Distinct game version played within a criterion's evidence window, for visual summaries. */
export const evidenceGameSchema = z.object({
  versionId: z.uuid(),
  name: z.string(),
  gameType: gameTypeSchema,
  difficulty: gameDifficultySchema,
  sessionCount: countSchema,
  coverAssetId: z.uuid().nullable(),
});

const criterionStateViewSchema = snapshotSchema.extend({
  criterionCode: z.string(),
  scoreCS: scoreSchema,
  evidenceSessionCount: countSchema,
  evidenceDayCount: countSchema,
  evidenceContentSetCount: countSchema,
  evidenceTaskCount: countSchema,
  evidenceExclusionReasons: z.array(z.string()),
  evidenceBreakdown: evidenceBreakdownSchema,
  evidenceGames: z.array(evidenceGameSchema).default([]),
});

const skillStateViewSchema = snapshotSchema.extend({
  skillCode: z.string(),
  scoreSS: scoreSchema,
  criterionCount: countSchema,
});

const childDevelopmentProfileViewSchema = snapshotSchema.extend({
  ageGroup: ageGroupSchema,
  scopeVersion: z.string(),
  scoreCDP: scoreSchema,
  criteria: z.array(criterionStateViewSchema),
  skills: z.array(skillStateViewSchema),
});

export const assessmentProfileResponseSchema = z.object({
  childId: z.uuid(),
  /** Contexts the profiles draw on: both, or SCHOOL only when the viewer may not see home practice. */
  contexts: z.array(contextSchema),
  scopeVersion: z.string(),
  ruleVersions: z.object({
    criterionState: z.string(),
    skillState: z.string(),
    childDevelopmentProfile: z.string(),
  }),
  profiles: z.array(childDevelopmentProfileViewSchema),
});

/**
 * FR-4.1 AC-03: the profile over time, one point per day with play: each layer as it stood at the
 * end of that day, computed with the current rules from the contexts the viewer may see.
 */
const trendSessionSchema = z.object({
  sessionId: z.string(),
  criterionCode: z.string(),
  versionId: z.string(),
  gameName: z.string(),
  gameType: z.string().nullable().optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).nullable(),
  context: contextSchema.nullable(),
  score: scoreSchema,
  scoredTaskCount: countSchema.nullable(),
  completedAt: z.iso.datetime(),
});
const trendPointSchema = z.object({
  day: z.iso.date(),
  sessionCount: countSchema,
  criteria: z.array(z.object({ criterionCode: z.string(), scoreCS: scoreSchema, level: criterionLevelSchema })),
  skills: z.array(z.object({ skillCode: z.string(), scoreSS: scoreSchema, level: criterionLevelSchema })),
  profile: z.object({ scoreCDP: scoreSchema, level: criterionLevelSchema }),
  /** Completed sessions on that Vietnam calendar day, in viewer-visible contexts. */
  sessions: z.array(trendSessionSchema).optional(),
});
export const assessmentTrendResponseSchema = z.object({
  childId: z.uuid(),
  contexts: z.array(contextSchema),
  ruleVersions: z.object({
    criterionState: z.string(),
    skillState: z.string(),
    childDevelopmentProfile: z.string(),
  }),
  scopeVersion: z.string(),
  /** Days covered back from today. */
  horizonDays: z.number().int().positive(),
  trends: z.array(z.object({ ageGroup: ageGroupSchema, points: z.array(trendPointSchema) })),
});

export type AssessmentContext = z.infer<typeof contextSchema>;
export type AssessmentTrendSession = z.infer<typeof trendSessionSchema>;
export type AssessmentTrendPoint = z.infer<typeof trendPointSchema>;
export type AssessmentTrendResponse = z.infer<typeof assessmentTrendResponseSchema>;
export type LastSufficientResult = z.infer<typeof lastSufficientSchema>;
export type EvidenceBreakdown = z.infer<typeof evidenceBreakdownSchema>;
export type EvidenceGame = z.infer<typeof evidenceGameSchema>;
export type CriterionStateView = z.infer<typeof criterionStateViewSchema>;
export type ChildDevelopmentProfileView = z.infer<typeof childDevelopmentProfileViewSchema>;
export type AssessmentProfileResponse = z.infer<typeof assessmentProfileResponseSchema>;
