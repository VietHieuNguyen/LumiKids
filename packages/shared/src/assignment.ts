import { z } from "zod";
import { gameTypeSchema } from "./game-content/common.js";
import { gameDifficultySchema } from "./game-content/authoring.js";
import { playableGameSchema } from "./gameplay.js";

export const MAX_GAMES_PER_ASSIGNMENT = 10;
export const MAX_GROUP_MEMBERS = 100;

const childIdsSchema = z
  .array(z.uuid())
  .max(MAX_GROUP_MEMBERS)
  .refine((values) => new Set(values).size === values.length, "Duplicate children");

// ---------- Groups ----------

export const createClassGroupSchema = z
  .object({ name: z.string().trim().min(1).max(100), childIds: childIdsSchema })
  .strict();
export const updateClassGroupSchema = z
  .object({ name: z.string().trim().min(1).max(100).optional(), childIds: childIdsSchema.optional() })
  .strict();
export const classGroupSchema = z.object({
  groupId: z.uuid(),
  name: z.string(),
  /** Only children currently in the class; members who moved away are not listed. */
  childIds: z.array(z.uuid()),
});
export const classGroupListSchema = z.array(classGroupSchema);

// ---------- Assignments: teacher input ----------

export const assignmentTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("CLASS") }).strict(),
  z.object({ type: z.literal("GROUP"), groupId: z.uuid() }).strict(),
  z.object({ type: z.literal("CHILDREN"), childIds: childIdsSchema.min(1) }).strict(),
]);
const assignmentReview = {
  maxPlays: z.number().int().min(1).max(100).optional(),
  requestKey: z.uuid().optional(),
  expectedChildIds: z.array(z.uuid()).min(1).optional(),
  lesson: z.object({ lessonPlanId: z.uuid(), revision: z.number().int().positive() }).strict().optional(),
};
export const createAssignmentSchema = z
  .object({
    ...assignmentReview,
    title: z.string().trim().min(1).max(200),
    note: z.string().trim().max(1000).default(""),
    /** Defaults to now. */
    opensAt: z.iso.datetime().optional(),
    dueAt: z.iso.datetime().nullable().default(null),
    versionIds: z
      .array(z.uuid())
      .min(1)
      .max(MAX_GAMES_PER_ASSIGNMENT)
      .refine((values) => new Set(values).size === values.length, "Duplicate games"),
    target: assignmentTargetSchema,
  })
  .strict();
// ---------- Adaptive assignments: built-in activities, one version picked per child ----------

/** FIXED: every recipient plays the chosen versions. ADAPTIVE: one version per activity per child (ADAPT-1). */
export const assignmentAllocationSchema = z.enum(["FIXED", "ADAPTIVE"]);
const activityIdsSchema = z
  .array(z.uuid())
  .min(1)
  .max(MAX_GAMES_PER_ASSIGNMENT)
  .refine((values) => new Set(values).size === values.length, "Duplicate activities");
/** The adult replaces the system's pick for one child with another version of the same activity. */
export const allocationOverrideSchema = z
  .object({ childId: z.uuid(), activityId: z.uuid(), versionId: z.uuid() })
  .strict();
const overridesSchema = z
  .array(allocationOverrideSchema)
  .max(MAX_GROUP_MEMBERS * MAX_GAMES_PER_ASSIGNMENT)
  .default([])
  .refine(
    (values) => new Set(values.map((o) => `${o.childId}:${o.activityId}`)).size === values.length,
    "Duplicate overrides",
  );
export const adaptiveAssignmentPreviewSchema = z
  .object({
    activityIds: activityIdsSchema,
    target: assignmentTargetSchema,
    /** Age and evidence are read as of this instant; defaults to now. */
    opensAt: z.iso.datetime().optional(),
  })
  .strict();
export const createAdaptiveAssignmentSchema = z
  .object({
    ...assignmentReview,
    expectedRows: z.array(z.object({
      childId: z.uuid(), activityId: z.uuid(), versionId: z.uuid().nullable(), targetDifficulty: gameDifficultySchema,
    })).optional(),
    title: z.string().trim().min(1).max(200),
    note: z.string().trim().max(1000).default(""),
    opensAt: z.iso.datetime().optional(),
    dueAt: z.iso.datetime().nullable().default(null),
    activityIds: activityIdsSchema,
    target: assignmentTargetSchema,
    overrides: overridesSchema,
  })
  .strict();
export const adaptiveFamilyPreviewSchema = z.object({ activityIds: activityIdsSchema }).strict();
export const createAdaptiveFamilyActivitySchema = z
  .object({
    requestKey: z.uuid(),
    expectedRows: createAdaptiveAssignmentSchema.shape.expectedRows.unwrap().min(1),
    title: z.string().trim().min(1).max(200),
    activityIds: activityIdsSchema,
    dueAt: z.iso.datetime().nullable().default(null),
    overrides: overridesSchema,
  })
  .strict();

export const allocationChoiceSchema = z.object({
  versionId: z.uuid(),
  /** "Xem giờ (v3)". */
  name: z.string(),
  difficulty: gameDifficultySchema,
  creatorName: z.string(),
});
/** One child × one activity: the version given, or none when no version fits (listed for the adult). */
export const allocationRowSchema = z.object({
  childId: z.uuid(),
  fullName: z.string(),
  activityId: z.uuid(),
  activityName: z.string(),
  /** ADAPT-1 target difficulty for the activity's criterion (EASY without evidence). */
  targetDifficulty: gameDifficultySchema,
  versionId: z.uuid().nullable(),
  versionName: z.string().nullable(),
  difficulty: gameDifficultySchema.nullable(),
  chosenBy: z.enum(["SYSTEM", "ADULT"]),
  reason: z.string(),
});
export const allocationPreviewSchema = z.object({
  rows: z.array(allocationRowSchema),
  /** Versions the adult may switch to, per child and activity ("childId:activityId"). */
  choices: z.record(z.string(), z.array(allocationChoiceSchema)),
});

export const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    note: z.string().trim().max(1000).optional(),
    dueAt: z.iso.datetime().nullable().optional(),
    status: z.literal("CANCELLED").optional(),
  })
  .strict();
/** A teacher re-opens an assignment for some children until a new deadline ("giao lại"). */
export const extendAssignmentSchema = z
  .object({ childIds: childIdsSchema.min(1), until: z.iso.datetime() })
  .strict();
export const decideReplaySchema = z
  .object({ approve: z.boolean(), extraPlays: z.number().int().min(1).max(100).optional(), until: z.iso.datetime().optional() })
  .strict()
  .refine((value) => !value.approve || value.until !== undefined || value.extraPlays !== undefined, {
    message: "An approval needs a new deadline.",
    path: ["until"],
  });

// ---------- Assignments: responses ----------

export const assignmentStateSchema = z.enum(["UPCOMING", "OPEN", "CLOSED", "CANCELLED"]);
export const assignmentTargetTypeSchema = z.enum(["CLASS", "GROUP", "CHILDREN"]);
export const completionStatusSchema = z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]);
export const replayRequestStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const assignmentSummarySchema = z.object({
  maxPlays: z.number().nullable().optional(),
  assignmentId: z.uuid(),
  title: z.string(),
  note: z.string(),
  opensAt: z.iso.datetime(),
  dueAt: z.iso.datetime().nullable(),
  state: assignmentStateSchema,
  allocation: assignmentAllocationSchema,
  targetType: assignmentTargetTypeSchema,
  targetLabel: z.string(),
  createdByName: z.string(),
  gameCount: z.number().int(),
  recipientCount: z.number().int(),
  completedCount: z.number().int(),
  pendingReplayCount: z.number().int(),
});
export const assignmentSummaryListSchema = z.array(assignmentSummarySchema);
export const assignmentGameSchema = z.object({
  versionId: z.uuid(),
  name: z.string(),
  gameType: gameTypeSchema,
  difficulty: gameDifficultySchema,
  /** False once the game is archived: children can no longer start it. */
  available: z.boolean(),
});
const pendingReplaySchema = z.object({ versionId: z.uuid().nullable().optional(), completedPlays: z.number().optional(), requestId: z.uuid(), requestedAt: z.iso.datetime() });
export const assignmentRecipientSchema = z.object({
  childId: z.uuid(),
  fullName: z.string(),
  /** False when the child has moved to another class since. */
  inClass: z.boolean(),
  extendedUntil: z.iso.datetime().nullable(),
  state: assignmentStateSchema.optional(),
  playableUntil: z.iso.datetime().nullable().optional(),
  /** The versions this child plays: all games (FIXED) or the child's own picks (ADAPTIVE). */
  versionIds: z.array(z.uuid()),
  playCounts:z.array(z.object({versionId:z.uuid(),completedPlays:z.number(),remainingPlays:z.number().nullable()})).optional(),
  completedVersionIds: z.array(z.uuid()),
  completionStatus: completionStatusSchema,
  pendingReplays: z.array(pendingReplaySchema).optional(),
  pendingReplay: pendingReplaySchema.nullable(),
});
export const assignmentDetailSchema = assignmentSummarySchema.extend({
  lessonSnapshot: z.object({
    lessonPlanId: z.uuid(), revision: z.number(), title: z.string(), objectives: z.string(), durationMinutes: z.number().nullable(),
    blocks: z.array(z.object({
      position: z.number(), title: z.string(), instruction: z.string(), durationMinutes: z.number().nullable(), versionId: z.uuid().nullable(),
    })),
  }).nullish(),
  games: z.array(assignmentGameSchema),
  recipients: z.array(assignmentRecipientSchema),
  /** ADAPTIVE only: the snapshot taken when the assignment was created; empty for FIXED. */
  allocations: z.array(allocationRowSchema),
});

// ---------- Child view ----------

export const childAssignmentGameSchema = playableGameSchema.extend({
  completedPlays: z.number().optional(),
  remainingPlays: z.number().nullable().optional(),
  completed: z.boolean(),
  available: z.boolean(),
});
export const childReplaySchema = z.object({
  requestId: z.uuid().optional(),
  versionId: z.uuid().nullable().optional(),
  status: replayRequestStatusSchema,
  requestedAt: z.iso.datetime(),
  grantedUntil: z.iso.datetime().nullable(),
});
export const childAssignmentSchema = z.object({
  assignmentId: z.uuid(),
  /** TEACHER = class work (replay asked from the teacher); GUARDIAN = home practice picked by a parent. */
  source: z.enum(["TEACHER", "GUARDIAN"]),
  title: z.string(),
  note: z.string(),
  dueAt: z.iso.datetime().nullable(),
  /** Deadline that applies to this child (an extension may be later than dueAt); null = no deadline. */
  playableUntil: z.iso.datetime().nullable(),
  state: z.enum(["OPEN", "CLOSED"]),
  completionStatus: completionStatusSchema,
  games: z.array(childAssignmentGameSchema),
  replayRequests: z.array(childReplaySchema).optional(),
  replayRequest: childReplaySchema.nullable(),
});
export const pendingReplaysSchema = z.array(z.object({
  requestId: z.uuid(),
  versionId: z.uuid().nullable(),
  assignmentId: z.uuid(),
  requestedAt: z.iso.datetime(),
}));
export const childAssignmentListSchema = z.array(childAssignmentSchema);

export type CreateClassGroupInput = z.infer<typeof createClassGroupSchema>;
export type UpdateClassGroupInput = z.infer<typeof updateClassGroupSchema>;
export type ClassGroup = z.infer<typeof classGroupSchema>;
export type AssignmentTarget = z.infer<typeof assignmentTargetSchema>;
export type CreateAssignmentInput = z.input<typeof createAssignmentSchema>;
export type CreateAssignmentData = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
export type ExtendAssignmentInput = z.infer<typeof extendAssignmentSchema>;
export type DecideReplayInput = z.infer<typeof decideReplaySchema>;
export type AssignmentState = z.infer<typeof assignmentStateSchema>;
export type CompletionStatus = z.infer<typeof completionStatusSchema>;
export type AssignmentSummary = z.infer<typeof assignmentSummarySchema>;
export type AssignmentGame = z.infer<typeof assignmentGameSchema>;
export type AssignmentRecipient = z.infer<typeof assignmentRecipientSchema>;
export type AssignmentDetail = z.infer<typeof assignmentDetailSchema>;
export type ChildAssignmentGame = z.infer<typeof childAssignmentGameSchema>;
export type ChildAssignment = z.infer<typeof childAssignmentSchema>;
export type AssignmentAllocation = z.infer<typeof assignmentAllocationSchema>;
export type AllocationOverride = z.infer<typeof allocationOverrideSchema>;
export type AdaptiveAssignmentPreviewInput = z.infer<typeof adaptiveAssignmentPreviewSchema>;
export type CreateAdaptiveAssignmentInput = z.input<typeof createAdaptiveAssignmentSchema>;
export type CreateAdaptiveAssignmentData = z.infer<typeof createAdaptiveAssignmentSchema>;
export type AdaptiveFamilyPreviewInput = z.infer<typeof adaptiveFamilyPreviewSchema>;
export type CreateAdaptiveFamilyActivityData = z.infer<typeof createAdaptiveFamilyActivitySchema>;
export type AllocationChoice = z.infer<typeof allocationChoiceSchema>;
export type AllocationRow = z.infer<typeof allocationRowSchema>;
export type AllocationPreview = z.infer<typeof allocationPreviewSchema>;
