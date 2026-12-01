import { z } from "zod";

/**
 * Assessment contracts. One ActivityVersion is assessed for exactly one AssessmentCriterion,
 * so a COMPLETED PlaySession produces at most one CriterionEvaluation.
 * The score is computed by the server only (InteractionEvent replay); LEVEL and summary come later.
 */
export const criterionLevelSchema = z.enum([
  "LEVEL_0",
  "LEVEL_1",
  "LEVEL_2",
  "LEVEL_3",
  "LEVEL_4",
]);

/** Item counts for the session's single criterion. F, R and H are mutually exclusive. */
export const criterionPerformanceSchema = z.object({
  /** N: scored items of the criterion, taken from the version content (not from events). */
  totalScoredItems: z.number().int().min(0),
  finalizedScoredItems: z.number().int().min(0),
  /** F: items solved on the first attempt. */
  firstAttemptCorrectCount: z.number().int().min(0),
  /** R: items answered wrong first, then corrected without a hint (all retries together). */
  retryCorrectCount: z.number().int().min(0),
  /** R₂: of R, items correct on the second answer (rule ce-score-v3; absent in older evaluations). */
  secondAttemptCorrectCount: z.number().int().min(0).optional(),
  /** R₃: of R, items correct on the third answer (ce-score-v3). R₄₊ = R − R₂ − R₃ score nothing. */
  thirdAttemptCorrectCount: z.number().int().min(0).optional(),
  /** H: items solved after the child asked for a hint (rule ce-score-v2; 0 in older evaluations). */
  hintCorrectCount: z.number().int().min(0).default(0),
  /** Hints requested in the session (at most one per item). */
  hintCount: z.number().int().min(0).default(0),
  attemptCount: z.number().int().min(0),
});

/** SHAPE_RECOGNITION: the questions of one kind (plane shapes or solids) in a session. */
export const shapeModeResultSchema = z.object({
  questionMode: z.enum(["FLAT_SHAPE", "SOLID_SHAPE"]),
  total: z.number().int().min(0),
  /** Right on the first pick. */
  firstTry: z.number().int().min(0),
  /** Right after at least one wrong pick. */
  retried: z.number().int().min(0),
  /** Never answered correctly. */
  unfinished: z.number().int().min(0),
});

/** TIME_SEQUENCE: the stages of one kind (week train or three-day diary) in a session. */
export const timeSequenceModeResultSchema = z.object({
  mode: z.enum(["WEEK_TRAIN", "DAILY_TIMELINE"]),
  total: z.number().int().min(0),
  /** Right on the first confirmation. */
  firstTry: z.number().int().min(0),
  /** Right after at least one wrong confirmation. */
  retried: z.number().int().min(0),
  /** Never confirmed correctly. */
  unfinished: z.number().int().min(0),
});

/** NON_STANDARD_MEASUREMENT: one confirmed stage of the session (recorded only, never scored apart). */
export const measurementStageResultSchema = z.object({
  stageId: z.string(),
  kind: z.enum(["HORIZONTAL_LENGTH", "VERTICAL_HEIGHT", "CAPACITY"]),
  /** Confirmations of this stage. */
  attempts: z.number().int().min(0),
  /** Board adjustments (place, move, remove, pour, undo) summed over its confirmations. */
  adjustmentCount: z.number().int().min(0),
  /** Overflowing pours reported with its confirmations (capacity only). */
  overflowCount: z.number().int().min(0),
  /** F: right on the first confirmation; R: right later; UNFINISHED: never right. */
  outcome: z.enum(["F", "R", "UNFINISHED"]),
  /** Amount chosen at the last confirmation; null when never confirmed. */
  finalAnswer: z.number().int().nullable(),
});

/** Value object of a PlaySession, derived from its InteractionEvents. Not used for the score. */
export const sessionPerformanceSchema = z.object({
  totalItemCount: z.number().int().min(0),
  finalizedItemCount: z.number().int().min(0),
  attemptCount: z.number().int().min(0),
  /** Wall-clock seconds from session start to completion, pauses included. */
  completionDurationSeconds: z.number().min(0).nullable(),
  /**
   * Seconds the game was on screen with the sync rhythm (FR-3.6 AC-05): paused or hidden time and
   * lost-connection gaps are left out. Absent on sessions recorded before it was measured.
   */
  activeDurationSeconds: z.number().min(0).optional(),
  /** Whether the interaction record is complete; absent on older sessions. */
  dataCompleteness: z.enum(["COMPLETE", "INTERRUPTED"]).optional(),
  criterionCode: z.string().nullable(),
  criterionPerformance: criterionPerformanceSchema,
  /**
   * Parts of the criterion the game actually assessed, when it covers only part of it
   * (NON_STANDARD_MEASUREMENT: LENGTH, HEIGHT, CAPACITY for Chỉ số 44). Absent for other games.
   */
  measuredAspects: z.array(z.enum(["LENGTH", "HEIGHT", "CAPACITY"])).optional(),
  /** NON_STANDARD_MEASUREMENT: each stage separately. */
  measurementStages: z.array(measurementStageResultSchema).optional(),
  /**
   * SHAPE_RECOGNITION (Chỉ số 45): which parts were asked — PLANE (hình phẳng), SOLID (hình khối).
   * A game with only one of them does not cover the whole criterion.
   */
  shapeAspects: z.array(z.enum(["PLANE", "SOLID"])).optional(),
  /** SHAPE_RECOGNITION: results per question kind. */
  shapeModes: z.array(shapeModeResultSchema).optional(),
  /** TIME_SEQUENCE (Chỉ số 48): results per stage kind. */
  timeSequenceModes: z.array(timeSequenceModeResultSchema).optional(),
});

export const criterionEvaluationViewSchema = z.object({
  criterionCode: z.string(),
  criterionDescription: z.string(),
  /** Unrounded percentage 0–100; round only for display. Null when the version has no item. */
  score: z.number().min(0).max(100).nullable(),
  /** Not computed yet (AI/RAG phase). */
  level: criterionLevelSchema.nullable(),
  summary: z.string().nullable(),
  /** Trial rule: a valid session needs at least this many scored items (otherwise LEVEL_0 later). */
  minimumItemsMet: z.boolean(),
  ruleVersion: z.string(),
  performance: criterionPerformanceSchema,
});

export type CriterionLevel = z.infer<typeof criterionLevelSchema>;
export type CriterionPerformance = z.infer<typeof criterionPerformanceSchema>;
export type SessionPerformance = z.infer<typeof sessionPerformanceSchema>;
export type MeasurementStageResult = z.infer<typeof measurementStageResultSchema>;
export type ShapeModeResult = z.infer<typeof shapeModeResultSchema>;
export type TimeSequenceModeResult = z.infer<typeof timeSequenceModeResultSchema>;
export type CriterionEvaluationView = z.infer<
  typeof criterionEvaluationViewSchema
>;
