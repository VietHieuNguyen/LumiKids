import { z } from "zod";
import { gameContentSchema } from "./game-content/game-content.schema.js";
import { gameTypeSchema } from "./game-content/common.js";
import { matchingColorCoverSchema } from "./game-content/matching.schema.js";
import { gameDifficultySchema } from "./game-content/authoring.js";

export const activityScopeSchema = z.enum(["LIBRARY", "FAMILY"]);

export const assessmentCriterionSchema = z.object({
  criterionCode: z.string(),
  description: z.string(),
  skillCode: z.string(),
});
export const skillSchema = z.object({
  skillCode: z.string(),
  name: z.string(),
  description: z.string(),
  criterions: z.array(assessmentCriterionSchema),
});
export const curriculumSchema = z.array(skillSchema);
export const saveGameSchema = z
  .object({
    saveRequestId: z.uuid(),
    /**
     * Version note shown with the version ("Ghi chú phiên bản"). The name and the assessed criterion
     * come from the built-in Activity of the game type (ACTIVITY_CATALOG); the adult picks neither.
     */
    description: z.string().trim().max(1000).default(""),
    difficulty: gameDifficultySchema,
    /** Target age group of this version (FR-5.1 AC-01): e.g. AGE_5_6. */
    ageGroupId: z.string().min(1).max(20),
    content: gameContentSchema,
    previewToken: z.string().min(1).max(20000),
    reviewConfirmed: z.literal(true),
  })
  .strict();
export const gameLibraryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(48).default(12),
    search: z.string().trim().max(200).default(""),
    gameType: gameTypeSchema.optional(),
    difficulty: gameDifficultySchema.optional(),
    skillCode: z
      .string()
      .regex(/^\d{2}$/)
      .optional(),
    criterionCode: z
      .string()
      .regex(/^\d{2}$/)
      .optional(),
    ageGroupId: z.string().max(20).optional(),
    mine: z.enum(["true", "false"]).default("false"),
    status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
    scope: activityScopeSchema.default("LIBRARY"),
  })
  .strict();
export const gameStatusSchema = z
  .object({ status: z.enum(["ACTIVE", "ARCHIVED"]) })
  .strict();
/** Owner or admin sets the age group of a saved game (activity metadata, not the versioned content). */
export const gameAgeGroupSchema = z.object({ ageGroupId: z.string().min(1).max(20) }).strict();
export const savedGameSchema = z.object({
  activityId: z.uuid(),
  versionId: z.uuid(),
  versionNumber: z.number().int().positive(),
  /** Base name of the built-in Activity ("Xem giờ"). */
  activityName: z.string(),
  /** Display name of this version: activity name + version number ("Xem giờ (v3)"). */
  name: z.string(),
  /** Version note written by its creator. */
  description: z.string(),
  gameType: gameTypeSchema,
  difficulty: gameDifficultySchema,
  /** Null for games saved before age groups were required; they cannot be assigned until set. */
  ageGroup: z.object({ ageGroupId: z.string(), name: z.string(), minAge: z.number().int(), maxAge: z.number().int() }).nullable(),
  status: z.enum(["ACTIVE", "ARCHIVED"]),
  scope: activityScopeSchema.default("LIBRARY"),
  createdBy: z.uuid(),
  creatorName: z.string(),
  createdAt: z.iso.datetime(),
  criterions: z.array(assessmentCriterionSchema),
  coverAssetIds: z.array(z.uuid()),
  /** Colour matching has no library picture: its cover is drawn from the board. */
  coverBoard: matchingColorCoverSchema.optional(),
});
export const savedGameDetailSchema = savedGameSchema.extend({
  content: gameContentSchema,
});
export const gameLibraryPageSchema = z.object({
  items: z.array(savedGameSchema),
  pagination: z.object({
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});
export type ActivityScope = z.infer<typeof activityScopeSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type AssessmentCriterion = z.infer<typeof assessmentCriterionSchema>;
export type SaveGameInput = z.infer<typeof saveGameSchema>;
export type GameLibraryQuery = z.infer<typeof gameLibraryQuerySchema>;
export type SavedGame = z.infer<typeof savedGameSchema>;
export type SavedGameDetail = z.infer<typeof savedGameDetailSchema>;
export type GameLibraryPage = z.infer<typeof gameLibraryPageSchema>;
