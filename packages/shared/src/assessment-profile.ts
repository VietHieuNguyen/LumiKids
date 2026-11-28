import { z } from "zod";
import { criterionLevelSchema } from "./assessment.js";
import { gameDifficultySchema } from "./game-content/authoring.js";

const ageGroupSchema = z.enum(["3-4", "4-5", "5-6"]);
const contextSchema = z.enum(["SCHOOL", "HOME"]);
const scoreSchema = z.number().min(0).max(100).nullable();
const countSchema = z.number().int().nonnegative();
const snapshotSchema = z.object({
  ruleVersion: z.string(),
  level: criterionLevelSchema,
  computedAt: z.iso.datetime(),
  windowEnd: z.iso.date().nullable(),
  insufficientEvidenceReasons: z.array(z.string()),
});

const criterionStateViewSchema = snapshotSchema.extend({
  criterionCode: z.string(),
  scoreCS: scoreSchema,
  evidenceSessionCount: countSchema,
  evidenceDayCount: countSchema,
  evidenceContentSetCount: countSchema,
  evidenceTaskCount: countSchema,
  evidenceExclusionReasons: z.array(z.string()),
});

const skillStateViewSchema = snapshotSchema.extend({
  skillCode: z.string(),
  scoreSS: scoreSchema,
  criterionCount: countSchema,
});

const childDevelopmentProfileViewSchema = snapshotSchema.extend({
  ageGroup: ageGroupSchema,
  context: contextSchema,
  difficulty: gameDifficultySchema,
  scopeVersion: z.string(),
  scoreCDP: scoreSchema,
  criteria: z.array(criterionStateViewSchema),
  skills: z.array(skillStateViewSchema),
});

export const assessmentProfileResponseSchema = z.object({
  childId: z.uuid(),
  contexts: z.array(contextSchema),
  scopeVersion: z.string(),
  ruleVersions: z.object({
    criterionState: z.string(),
    skillState: z.string(),
    childDevelopmentProfile: z.string(),
  }),
  profiles: z.array(childDevelopmentProfileViewSchema),
});

export type AssessmentContext = z.infer<typeof contextSchema>;
export type CriterionStateView = z.infer<typeof criterionStateViewSchema>;
export type ChildDevelopmentProfileView = z.infer<typeof childDevelopmentProfileViewSchema>;
export type AssessmentProfileResponse = z.infer<typeof assessmentProfileResponseSchema>;
