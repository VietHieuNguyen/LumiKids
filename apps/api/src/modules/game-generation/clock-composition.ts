import {
  CLOCK_MINUTE_STEP,
  clockShowsTime,
  clockTimeSchema,
  clockTimeWords,
  dialDistance,
  realHourPosition,
  voiceInstructionText,
} from '@lumikids/shared';
import type { ClockHands, ClockTimeContent, ClockTimeValue } from '@lumikids/shared';
import type { ClockOptions } from '@lumikids/ai-client';

/** At least a quarter turn of the long hand and two numbers for the short hand. */
const MIN_MINUTE_GAP = 15;
const MIN_HOUR_GAP = 2;

function pick<T>(values: T[], random: () => number): T {
  return values[Math.floor(random() * values.length)];
}

/**
 * Where the hands start: both away from the answer, so the child turns both of them. The long hand
 * sits on a 5-minute mark at least a quarter turn away, the short hand on a number at least two
 * numbers away from where a real clock would put it.
 */
export function clockStart(time: ClockTimeValue, random: () => number): ClockHands {
  const minutes = Array.from({ length: 60 / CLOCK_MINUTE_STEP }, (_, i) => i * CLOCK_MINUTE_STEP).filter(
    (minute) => dialDistance(minute, time.minute, 60) >= MIN_MINUTE_GAP,
  );
  const real = realHourPosition(time.hour, time.minute);
  const hours = Array.from({ length: 12 }, (_, i) => i).filter(
    (hour) => dialDistance(hour, real, 12) >= MIN_HOUR_GAP && dialDistance(hour, time.hour, 12) >= MIN_HOUR_GAP,
  );
  const start = { hour: pick(hours, random), minute: pick(minutes, random) };
  if (clockShowsTime(start, time.hour, time.minute)) throw new Error('Clock start landed on the answer');
  return start;
}

/** Fixed wording with the time in words, so the voice reads it naturally; nothing else is told. */
export function clockInstruction(time: ClockTimeValue): string {
  return voiceInstructionText(
    `Bé hãy quay kim giờ và kim phút để đồng hồ chỉ ${clockTimeWords(time)}, rồi bấm xác nhận nhé!`,
  );
}

/**
 * Builds a CLOCK_TIME game (Chỉ số 49) from the times typed by the adult, one question each in the
 * adult's order. No model and no picture; only the starting hands are drawn (seeded by request).
 */
export function composeClock(options: ClockOptions, random: () => number): ClockTimeContent {
  const questions = options.times.map((time, index) => ({
    id: `q${index + 1}`,
    hour: time.hour,
    minute: time.minute,
    start: clockStart(time, random),
    instruction: clockInstruction(time),
  }));
  return clockTimeSchema.parse({
    schemaVersion: 1,
    gameType: 'CLOCK_TIME',
    instruction: voiceInstructionText('Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!'),
    instructions: 'Xem giờ trên đồng hồ: kim phút chỉ đúng số phút, kim giờ chỉ đúng số giờ.',
    questions,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
}
