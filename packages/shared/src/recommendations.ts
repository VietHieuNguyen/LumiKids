import { z } from "zod";
import { criterionLevelSchema } from "./assessment.js";
import { gameTypeSchema } from "./game-content/common.js";
import { gameDifficultySchema } from "./game-content/authoring.js";

/** ADAPT-1 target difficulty of one criterion and why (FR-4.2). */
const adaptiveTargetSchema = z.object({
  criterionCode: z.string(),
  targetDifficulty: gameDifficultySchema,
  /** INITIAL: no evidence yet (EASY). KEEP: unchanged. RAISE/LOWER: the latest step changed it. */
  decision: z.enum(["INITIAL", "KEEP", "RAISE", "LOWER"]),
  /** Difficulty before the latest change; null for INITIAL and KEEP. */
  previousDifficulty: gameDifficultySchema.nullable(),
  /** When the target last changed; null when it never changed. */
  changedAt: z.iso.datetime().nullable(),
  reason: z.string(),
  /** Sessions the decision rests on, newest first. */
  evidenceSessionIds: z.array(z.uuid()),
});

/**
 * An activity suggested for the child (FR-4.2). It has at least one approved version at the
 * criterion's target difficulty; the version is chosen when an adult assigns it at the child's
 * level (adaptive allocation), and the adult confirms before the child plays.
 */
const recommendationSchema = z.object({
  activityId: z.uuid(),
  activityName: z.string(),
  gameType: gameTypeSchema,
  criterionCode: z.string(),
  level: criterionLevelSchema,
  scoreCS: z.number().min(0).max(100).nullable(),
  /** ADAPT-1 target difficulty of the criterion. */
  targetDifficulty: gameDifficultySchema,
  /** Versions at that difficulty for the child's age group. */
  versionCount: z.number().int().positive(),
  reason: z.string(),
  /** Sessions the difficulty decision rests on. */
  evidenceSessionIds: z.array(z.uuid()),
  /** The child can already play a version of it (an open class assignment or a family pick). */
  alreadyAssigned: z.boolean(),
});

export const recommendationsResponseSchema = z.object({
  childId: z.uuid(),
  /** Age group of the child today; null when no group accepts the child's age. */
  ageGroup: z.enum(["3-4", "4-5", "5-6"]).nullable(),
  ruleVersion: z.string(),
  generatedAt: z.iso.datetime(),
  /** Contexts the suggestions draw on (SCHOOL only when the viewer may not see home practice). */
  contexts: z.array(z.enum(["SCHOOL", "HOME"])),
  recommendations: z.array(recommendationSchema).max(3),
  targets: z.array(adaptiveTargetSchema),
});

export type AdaptiveTarget = z.infer<typeof adaptiveTargetSchema>;
export type Recommendation = z.infer<typeof recommendationSchema>;
export type RecommendationsResponse = z.infer<typeof recommendationsResponseSchema>;
