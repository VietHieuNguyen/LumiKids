import { z } from "zod";
import { baseContentShape, gameElementIdSchema } from "./common.js";

/**
 * CLOCK_TIME (Chuẩn 16, Chỉ số 49 — xem giờ trên đồng hồ): the adult types the time of each
 * question (e.g. 1:00, 1:50, 2:30); the child turns both the hour hand and the minute hand, then
 * confirms. The clock face is drawn by the runtime, so the game uses no picture. 1–5 questions, each
 * with its own instruction. The content has no difficulty: the adult picks it after the preview.
 */
export const CLOCK_TIME_TYPE = "CLOCK_TIME" as const;
export const CLOCK_MAX_QUESTIONS = 5;
/** Minutes are asked on the 5-minute marks of the dial, so neighbouring answers never overlap. */
export const CLOCK_MINUTE_STEP = 5;

/** A time on a 12-hour dial: hour 1–12, minute 0–55 on a 5-minute mark. */
export const clockTimeValueSchema = z.strictObject({
  hour: z.number().int().min(1).max(12),
  minute: z.number().int().min(0).max(55).multipleOf(CLOCK_MINUTE_STEP),
});
export type ClockTimeValue = z.infer<typeof clockTimeValueSchema>;

/** Positions of the hands: hour hand in hours [0, 12), minute hand in minutes [0, 60). */
export const clockHandsSchema = z.strictObject({
  hour: z.number().finite().min(0).lt(12),
  minute: z.number().finite().min(0).lt(60),
});
export type ClockHands = z.infer<typeof clockHandsSchema>;

export const clockQuestionSchema = z.strictObject({
  id: gameElementIdSchema,
  /** Asked time, typed by the adult. */
  ...clockTimeValueSchema.shape,
  /** Hands on screen when the question opens; never already on the answer. */
  start: clockHandsSchema,
  instruction: z.string().trim().min(1).max(500),
});

export const clockTimeStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal(CLOCK_TIME_TYPE),
  questions: z.array(clockQuestionSchema).min(1).max(CLOCK_MAX_QUESTIONS),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});

/**
 * Tolerance accepted when reading a hand (the UI snaps hands; this absorbs rounding). The minute
 * tolerance stays under half a 5-minute step, so 2:30 never passes for 2:25 or 2:35.
 */
export const CLOCK_TOLERANCE = { hour: 0.4, minute: 2.5 } as const;

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** Shortest distance between two positions on a dial of `size` steps. */
export function dialDistance(a: number, b: number, size: number): number {
  const d = wrap(Math.abs(a - b), size);
  return Math.min(d, size - d);
}

/** Where the hour hand of a real clock points at hour:minute, in hours [0, 12). */
export function realHourPosition(hour: number, minute: number): number {
  return wrap(hour + minute / 60, 12);
}

/**
 * Whether the hands show hour:minute. The long hand must be on the minute. The short hand may point
 * anywhere from the hour number itself (how young children are taught) to where a real clock puts it
 * (past the number by minute/60), within the tolerance on both ends: for 1:50 it may point at 1 or 2;
 * for 2:30 at 2 or halfway to 3, but not at 3.
 */
export function clockShowsTime(hands: ClockHands, hour: number, minute: number): boolean {
  if (dialDistance(hands.minute, minute, 60) > CLOCK_TOLERANCE.minute) return false;
  const from = wrap(hour - CLOCK_TOLERANCE.hour, 12);
  return wrap(hands.hour - from, 12) <= minute / 60 + 2 * CLOCK_TOLERANCE.hour;
}

export const clockTimeSchema = clockTimeStructureSchema.superRefine((content, ctx) => {
  const ids = new Set<string>();
  const times = new Set<string>();
  content.questions.forEach((question, index) => {
    const issue = (message: string, path: string[] = []) =>
      ctx.addIssue({ code: "custom", path: ["questions", index, ...path], message });
    if (ids.has(question.id)) issue(`Duplicate element ID: ${question.id}.`, ["id"]);
    ids.add(question.id);
    const time = formatClockTime(question);
    if (times.has(time)) issue("Each question asks a different time.", ["minute"]);
    times.add(time);
    if (clockShowsTime(question.start, question.hour, question.minute))
      issue("The hands never start on the answer.", ["start"]);
  });
});
export type ClockQuestion = z.infer<typeof clockQuestionSchema>;
export type ClockTimeContent = z.infer<typeof clockTimeSchema>;

/** "2:30", "1:05", "12:00" — how the adult types and reads a time. */
export function formatClockTime({ hour, minute }: ClockTimeValue): string {
  return `${hour}:${String(minute).padStart(2, "0")}`;
}

/**
 * Reads a time typed by the adult ("1:00", "1:50", "02:30", "2h30", "2 giờ 30", or "3" for 3:00).
 * Returns null unless the hour is 1–12 and the minute is on a 5-minute mark.
 */
export function parseClockTime(text: string): ClockTimeValue | null {
  const match = /^\s*(\d{1,2})\s*(?:(?::|h|g|giờ)\s*(\d{1,2})?\s*(?:p|phút)?)?\s*$/iu.exec(text);
  if (!match) return null;
  const parsed = clockTimeValueSchema.safeParse({ hour: Number(match[1]), minute: Number(match[2] ?? 0) });
  return parsed.success ? parsed.data : null;
}

/** Vietnamese words for 1–12, used in instructions so the voice reads them naturally. */
export const CLOCK_HOUR_WORDS = [
  "",
  "một",
  "hai",
  "ba",
  "bốn",
  "năm",
  "sáu",
  "bảy",
  "tám",
  "chín",
  "mười",
  "mười một",
  "mười hai",
] as const;

/** Vietnamese words for the 5-minute marks (index = minute / 5). */
export const CLOCK_MINUTE_WORDS = [
  "",
  "năm",
  "mười",
  "mười lăm",
  "hai mươi",
  "hai mươi lăm",
  "ba mươi",
  "ba mươi lăm",
  "bốn mươi",
  "bốn mươi lăm",
  "năm mươi",
  "năm mươi lăm",
] as const;

/** "ba giờ đúng", "hai giờ ba mươi phút" — the time as the voice should read it. */
export function clockTimeWords({ hour, minute }: ClockTimeValue): string {
  const hours = `${CLOCK_HOUR_WORDS[hour]} giờ`;
  return minute === 0 ? `${hours} đúng` : `${hours} ${CLOCK_MINUTE_WORDS[minute / CLOCK_MINUTE_STEP]} phút`;
}
