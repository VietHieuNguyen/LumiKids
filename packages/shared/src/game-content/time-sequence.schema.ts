import { z } from "zod";
import { baseContentShape, gameAssetIdSchema, gameElementIdSchema } from "./common.js";

/**
 * TIME_SEQUENCE (Chuẩn 16, Chỉ số 48 — hôm qua, hôm nay, ngày mai; thứ tự các ngày trong tuần).
 * A game is an ordered list of stages of two kinds:
 *  - WEEK_TRAIN: seven cars Monday → Sunday, some days hidden; the child drags day cards onto them.
 *  - DAILY_TIMELINE: three activity pictures placed on yesterday / today / tomorrow, told by voice.
 * Answers are fixed by domain rules (the week order, the stored mapping), never by a model. The
 * content has no difficulty: the adult picks it after the preview, as a label of the version.
 */
export const TIME_SEQUENCE_TYPE = "TIME_SEQUENCE" as const;
export const TIME_SEQUENCE_MAX_STAGES = 20;

/** The week, always in this order (Thứ Hai → Chủ Nhật). */
export const WEEK_DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export const weekDaySchema = z.enum(WEEK_DAYS);
export type WeekDay = z.infer<typeof weekDaySchema>;
export const WEEK_DAY_LABELS: Record<WeekDay, string> = {
  MONDAY: "Thứ Hai",
  TUESDAY: "Thứ Ba",
  WEDNESDAY: "Thứ Tư",
  THURSDAY: "Thứ Năm",
  FRIDAY: "Thứ Sáu",
  SATURDAY: "Thứ Bảy",
  SUNDAY: "Chủ Nhật",
};
/** At least one car keeps its day, so the child has an anchor. */
export const WEEK_TRAIN_MAX_MISSING = 6;

export const TIME_SLOTS = ["YESTERDAY", "TODAY", "TOMORROW"] as const;
export const timeSlotSchema = z.enum(TIME_SLOTS);
export type TimeSlot = z.infer<typeof timeSlotSchema>;
export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  YESTERDAY: "Hôm qua",
  TODAY: "Hôm nay",
  TOMORROW: "Ngày mai",
};

export const TIME_SEQUENCE_MODES = ["WEEK_TRAIN", "DAILY_TIMELINE"] as const;
export const timeSequenceModeSchema = z.enum(TIME_SEQUENCE_MODES);
export type TimeSequenceMode = z.infer<typeof timeSequenceModeSchema>;

const instructionSchema = z.string().trim().min(1).max(500);

export const weekTrainStageSchema = z.strictObject({
  id: gameElementIdSchema,
  mode: z.literal("WEEK_TRAIN"),
  /** Hidden cars, in week order. Each one is a slot the child fills. */
  missingDays: z.array(weekDaySchema).min(1).max(WEEK_TRAIN_MAX_MISSING),
  /** Day cards in display order: every missing day plus distractors taken from the shown days. */
  cards: z.array(weekDaySchema).min(1).max(WEEK_DAYS.length),
  instruction: instructionSchema,
});

export const timelineCardSchema = z.strictObject({ id: gameElementIdSchema, assetId: gameAssetIdSchema });
export const dailyTimelineStageSchema = z.strictObject({
  id: gameElementIdSchema,
  mode: z.literal("DAILY_TIMELINE"),
  /** The three activity pictures in display order (never the answer order). */
  cards: z.array(timelineCardSchema).length(TIME_SLOTS.length),
  /** Which card belongs to which day; the voice tells exactly this. */
  answer: z.strictObject({ YESTERDAY: gameElementIdSchema, TODAY: gameElementIdSchema, TOMORROW: gameElementIdSchema }),
  instruction: instructionSchema,
});

export const timeSequenceStageSchema = z.discriminatedUnion("mode", [weekTrainStageSchema, dailyTimelineStageSchema]);
export type WeekTrainStage = z.infer<typeof weekTrainStageSchema>;
export type DailyTimelineStage = z.infer<typeof dailyTimelineStageSchema>;
export type TimeSequenceStage = z.infer<typeof timeSequenceStageSchema>;

export const timeSequenceStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal(TIME_SEQUENCE_TYPE),
  stages: z.array(timeSequenceStageSchema).min(1).max(TIME_SEQUENCE_MAX_STAGES),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});

const sameOrder = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, i) => value === b[i]);

/** Problems of one stage, as messages (empty when valid). Used by the schema and by the builder. */
export function timeSequenceStageIssues(stage: TimeSequenceStage): string[] {
  const issues: string[] = [];
  if (stage.mode === "WEEK_TRAIN") {
    const missing = new Set(stage.missingDays);
    if (missing.size !== stage.missingDays.length) issues.push("Missing days are distinct.");
    const ordered = WEEK_DAYS.filter((day) => missing.has(day));
    if (!sameOrder(ordered, stage.missingDays)) issues.push("Missing days follow the week order.");
    if (new Set(stage.cards).size !== stage.cards.length) issues.push("Day cards are distinct.");
    if (!stage.missingDays.every((day) => stage.cards.includes(day))) issues.push("Every missing day has a card.");
    return issues;
  }
  const cardIds = stage.cards.map((card) => card.id);
  if (new Set(cardIds).size !== cardIds.length) issues.push("Card IDs are distinct.");
  if (new Set(stage.cards.map((card) => card.assetId)).size !== stage.cards.length)
    issues.push("The three activities are different pictures.");
  const answer = TIME_SLOTS.map((slot) => stage.answer[slot]);
  if (new Set(answer).size !== answer.length || !answer.every((id) => cardIds.includes(id)))
    issues.push("Each day takes one of the three cards.");
  if (sameOrder(cardIds, answer)) issues.push("Cards are not shown in the answer order.");
  return issues;
}

export const timeSequenceSchema = timeSequenceStructureSchema.superRefine((content, ctx) => {
  const ids = new Set<string>();
  content.stages.forEach((stage, index) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["stages", index], message });
    const own = [stage.id, ...(stage.mode === "DAILY_TIMELINE" ? stage.cards.map((card) => card.id) : [])];
    for (const id of own) {
      if (ids.has(id)) issue(`Duplicate element ID: ${id}.`);
      ids.add(id);
    }
    timeSequenceStageIssues(stage).forEach(issue);
  });
});
export type TimeSequenceContent = z.infer<typeof timeSequenceSchema>;

/** The slots of a stage: the hidden days, or yesterday / today / tomorrow. */
export function timeSequenceSlots(stage: TimeSequenceStage): readonly string[] {
  return stage.mode === "WEEK_TRAIN" ? stage.missingDays : TIME_SLOTS;
}

/** The card a slot expects (a day for WEEK_TRAIN, a card id for DAILY_TIMELINE). */
export function timeSequenceExpectedCard(stage: TimeSequenceStage, slotId: string): string | undefined {
  if (stage.mode === "WEEK_TRAIN") return (stage.missingDays as readonly string[]).includes(slotId) ? slotId : undefined;
  return (TIME_SLOTS as readonly string[]).includes(slotId) ? stage.answer[slotId as TimeSlot] : undefined;
}

/** The ids a card is chosen by in a placement. */
export function timeSequenceCardIds(stage: TimeSequenceStage): readonly string[] {
  return stage.mode === "WEEK_TRAIN" ? stage.cards : stage.cards.map((card) => card.id);
}

/**
 * What the model reads out of the adult's request (never stored). One flat object per stage so the
 * provider schema stays simple; Nest checks it per mode and builds cards, answers and wording.
 */
export const timeSequenceDraftStageSchema = z.strictObject({
  mode: timeSequenceModeSchema,
  /** WEEK_TRAIN: the hidden days the request names (empty for DAILY_TIMELINE). */
  missingDays: z.array(weekDaySchema).max(WEEK_DAYS.length),
  /** WEEK_TRAIN: the number of day cards the request asks for, when it names one. */
  cardCount: z.number().int().min(1).max(WEEK_DAYS.length).optional(),
  /** DAILY_TIMELINE: the activity pictures for yesterday, today, tomorrow — in that order. */
  activityAssetIds: z.array(gameAssetIdSchema).max(TIME_SLOTS.length),
});
export const timeSequenceDraftSchema = z.strictObject({
  stages: z.array(timeSequenceDraftStageSchema).min(1).max(TIME_SEQUENCE_MAX_STAGES),
  /** Activities the adult asked for that are not among the supplied pictures. */
  unavailableRequests: z.array(z.string().trim().min(1).max(60)).max(20),
});
export type TimeSequenceDraft = z.infer<typeof timeSequenceDraftSchema>;
export type TimeSequenceDraftStage = z.infer<typeof timeSequenceDraftStageSchema>;

/**
 * A stage as the adult edits it before saving (add, edit, remove, reorder stages). Nest rebuilds the
 * game from these without a model call. Passing back the stored `cards` / `cardOrder` keeps a stage
 * exactly as it was, so editing one stage never reshuffles the others.
 */
export const weekTrainStageSpecSchema = z.strictObject({
  id: gameElementIdSchema.optional(),
  mode: z.literal("WEEK_TRAIN"),
  missingDays: z.array(weekDaySchema).min(1).max(WEEK_TRAIN_MAX_MISSING),
  /** Number of day cards; defaults to the missing days + 3 (at most 7). */
  cardCount: z.number().int().min(1).max(WEEK_DAYS.length).optional(),
  /** The stored cards, to keep them unchanged. */
  cards: z.array(weekDaySchema).min(1).max(WEEK_DAYS.length).optional(),
});
export const dailyTimelineStageSpecSchema = z.strictObject({
  id: gameElementIdSchema.optional(),
  mode: z.literal("DAILY_TIMELINE"),
  activities: z.strictObject({ YESTERDAY: gameAssetIdSchema, TODAY: gameAssetIdSchema, TOMORROW: gameAssetIdSchema }),
  /** The stored display order of the three pictures (asset ids), to keep it unchanged. */
  cardOrder: z.array(gameAssetIdSchema).length(TIME_SLOTS.length).optional(),
});
export const timeSequenceStageSpecSchema = z.discriminatedUnion("mode", [weekTrainStageSpecSchema, dailyTimelineStageSpecSchema]);
export type TimeSequenceStageSpec = z.infer<typeof timeSequenceStageSpecSchema>;

/** The stage spec that rebuilds a stored stage unchanged (what an editor starts from). */
export function timeSequenceStageSpec(stage: TimeSequenceStage): TimeSequenceStageSpec {
  if (stage.mode === "WEEK_TRAIN")
    return { id: stage.id, mode: "WEEK_TRAIN", missingDays: [...stage.missingDays], cardCount: stage.cards.length, cards: [...stage.cards] };
  const assetOf = (cardId: string) => stage.cards.find((card) => card.id === cardId)!.assetId;
  return {
    id: stage.id,
    mode: "DAILY_TIMELINE",
    activities: { YESTERDAY: assetOf(stage.answer.YESTERDAY), TODAY: assetOf(stage.answer.TODAY), TOMORROW: assetOf(stage.answer.TOMORROW) },
    cardOrder: stage.cards.map((card) => card.assetId),
  };
}
