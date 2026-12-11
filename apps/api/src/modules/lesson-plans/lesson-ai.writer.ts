import type { AiErrorCode } from '@lumikids/ai-client';
import type { GameType, LessonAiSection } from '@lumikids/shared';

export const LESSON_AI_WRITER = Symbol('LESSON_AI_WRITER');

/** One model call: who asked, under which request, and how long it may still take. */
export interface LessonAiCall {
  userId: string;
  requestId: string;
  attempt: number;
  timeoutMs: number;
}
interface SkillRef {
  code: string;
  name: string;
}
export interface LessonDraftPayload {
  topic: string;
  ageGroup: string;
  skill: SkillRef;
  durationMinutes: number;
  notes: string;
  games: { gameType: GameType; name: string }[];
}
export interface LessonRewritePayload {
  section: LessonAiSection;
  text: string;
  instruction: string;
  title: string;
  topic: string;
  ageGroup: string | null;
  skill: SkillRef | null;
  activityTitle: string;
}
/** Returns raw output: the service checks it. */
export interface LessonAiWriter {
  draft(payload: LessonDraftPayload, call: LessonAiCall): Promise<unknown>;
  rewrite(payload: LessonRewritePayload, call: LessonAiCall): Promise<unknown>;
}

export class LessonAiCallError extends Error {
  constructor(
    readonly code: AiErrorCode,
    readonly retryable: boolean,
  ) {
    super(code);
  }
}
