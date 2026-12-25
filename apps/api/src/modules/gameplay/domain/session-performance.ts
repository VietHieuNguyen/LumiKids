import {
  getHintTargets,
  MEASUREMENT_ASPECT,
  SHAPE_QUESTION_MODES,
  TIME_SEQUENCE_MODES,
} from '@lumikids/shared';
import type {
  CriterionPerformance,
  GameContent,
  GameInteraction,
  MeasurementContent,
  MeasurementStageResult,
  SessionPerformance,
  ShapeModeResult,
  TimeSequenceContent,
  TimeSequenceModeResult,
  ShapeRecognitionContent,
} from '@lumikids/shared';

/** Legacy sessions have a single question. */
const COUNTING_ITEM_ID = 'counting-question';

/**
 * Items (nhiệm vụ) of a version, from the content — never from the events.
 * COUNTING = one item per round; MATCHING = one item per pair (keyed by its source);
 * CLASSIFICATION = one item per object to place; PATTERN = one item per sequence.
 */
export function scoredItemIds(content: GameContent): string[] {
  switch (content.gameType) {
    case 'COUNTING':
      return content.roundCount ? getHintTargets(content).map(t => t.taskId) : [COUNTING_ITEM_ID];
    case 'MATCHING':
      return content.pairs.map((pair) => pair.sourceId);
    case 'CLASSIFICATION':
      return content.items.map((item) => item.id);
    case 'QUANTITY':
      // One scored item per basket; dragging fruit before clicking Confirm is local UI state.
      return content.baskets.map((b) => b.id);
    case 'QUANTITY_COMPARISON_CHANGE':
      return content.questions.map((q) => q.id);
    case 'NON_STANDARD_MEASUREMENT':
      // One item per stage; unconfirmed board moves never become events.
      return content.stages.map((stage) => stage.id);
    case 'PATTERN':
      return content.sequences.map((sequence) => sequence.id);
    case 'SHAPE_RECOGNITION':
    case 'SPATIAL_POSITION':
    case 'CLOCK_TIME':
      // One item per question; listening again or turning hands never becomes an event.
      return content.questions.map((question) => question.id);
    case 'TIME_SEQUENCE':
      // One item per stage; dragging cards or listening again never becomes an event.
      return content.stages.map((stage) => stage.id);
  }
}

/** A hint names its task the same way an answer names its item (see getHintTargets). */
function itemOf(content: GameContent, event: GameInteraction): string {
  if (content.gameType === 'QUANTITY' && event.actionType === 'QUANTITY_DROP')
    return `${event.targetId}:${content.items.find((i) => i.id === event.sourceId)?.assetId}`;
  if (content.gameType !== 'COUNTING') return event.sourceId;
  return content.roundCount ? event.sourceId.split('-')[0] : COUNTING_ITEM_ID;
}

export interface PerformanceInput {
  content: GameContent;
  /** Server-verified events (results recomputed by the shared engine), in attempt order. */
  events: readonly GameInteraction[];
  /** The single criterion of the version; null when the version has none. */
  criterionCode: string | null;
  startedAt: Date;
  endedAt: Date | null;
}

type Step = 'CORRECT' | 'INCORRECT' | 'HINT';

/**
 * SHAPE_RECOGNITION: which parts of Chỉ số 45 were asked (PLANE, SOLID) and the first-try, retried
 * and unfinished questions of each kind present.
 */
function shapeSummary(
  content: ShapeRecognitionContent,
  steps: ReadonlyMap<string, Step[]>,
): Pick<SessionPerformance, 'shapeAspects' | 'shapeModes'> {
  const modes: ShapeModeResult[] = SHAPE_QUESTION_MODES.flatMap(
    (questionMode) => {
      const questions = content.questions.filter(
        (q) => q.questionMode === questionMode,
      );
      if (!questions.length) return [];
      const result: ShapeModeResult = {
        questionMode,
        total: questions.length,
        firstTry: 0,
        retried: 0,
        unfinished: 0,
      };
      for (const question of questions) {
        const list = steps.get(question.id) ?? [];
        const firstCorrect = list.indexOf('CORRECT');
        if (firstCorrect < 0) result.unfinished++;
        else if (firstCorrect === 0) result.firstTry++;
        else result.retried++;
      }
      return [result];
    },
  );
  return {
    shapeAspects: modes.map((mode) =>
      mode.questionMode === 'FLAT_SHAPE' ? 'PLANE' : 'SOLID',
    ),
    shapeModes: modes,
  };
}

/** TIME_SEQUENCE: first-try, retried and unfinished stages of each kind present (week train, diary). */
function timeSequenceSummary(
  content: TimeSequenceContent,
  steps: ReadonlyMap<string, Step[]>,
): Pick<SessionPerformance, 'timeSequenceModes'> {
  const modes: TimeSequenceModeResult[] = TIME_SEQUENCE_MODES.flatMap(
    (mode) => {
      const stages = content.stages.filter((stage) => stage.mode === mode);
      if (!stages.length) return [];
      const result: TimeSequenceModeResult = {
        mode,
        total: stages.length,
        firstTry: 0,
        retried: 0,
        unfinished: 0,
      };
      for (const stage of stages) {
        const list = steps.get(stage.id) ?? [];
        const firstCorrect = list.indexOf('CORRECT');
        if (firstCorrect < 0) result.unfinished++;
        else if (firstCorrect === 0) result.firstTry++;
        else result.retried++;
      }
      return [result];
    },
  );
  return { timeSequenceModes: modes };
}

/** Per-stage record of a measurement session: confirmations, adjustments, overflow, final choice. */
function measurementStages(
  content: MeasurementContent,
  events: readonly GameInteraction[],
): MeasurementStageResult[] {
  return content.stages.map((stage) => {
    const confirmations = events.filter(
      (event) =>
        event.actionType === 'CONFIRM_MEASUREMENT' &&
        event.sourceId === stage.id,
    );
    let adjustmentCount = 0;
    let overflowCount = 0;
    let finalAnswer: number | null = null;
    for (const event of confirmations) {
      if (event.actionType !== 'CONFIRM_MEASUREMENT') continue;
      adjustmentCount += event.adjustmentCount;
      overflowCount += event.pours?.overflowCount ?? 0;
      finalAnswer = event.selectedAnswer;
    }
    const firstCorrect = confirmations.findIndex(
      (event) => 'result' in event && event.result === 'CORRECT',
    );
    return {
      stageId: stage.id,
      kind: stage.kind,
      attempts: confirmations.length,
      adjustmentCount,
      overflowCount,
      outcome: firstCorrect < 0 ? 'UNFINISHED' : firstCorrect === 0 ? 'F' : 'R',
      finalAnswer,
    };
  });
}

/**
 * Builds SessionPerformance. Each item is classified once by what happened before its first
 * correct answer: a hint → H; otherwise correct on the first attempt → F; wrong first → R, split by
 * the answer that was right (second → R₂, third → R₃, later → only in R) for ce-score-v3.
 * Never correct → unfinished (the current engines never lock a wrong answer).
 * attemptCount counts answers only; hints are counted separately.
 */
export function computeSessionPerformance(
  input: PerformanceInput,
): SessionPerformance {
  const items =
    input.content.gameType === 'QUANTITY' &&
    input.events.some((event) => event.actionType === 'QUANTITY_DROP')
      ? input.content.baskets.flatMap((b) =>
          b.requirements.flatMap((r) =>
            Array.from(
              { length: r.count },
              (_, index) => `${b.id}:${r.assetId}:${index + 1}`,
            ),
          ),
        )
      : scoredItemIds(input.content);
  const known = new Set(items);
  const steps = new Map<string, Step[]>(items.map((id) => [id, []]));
  const ordered = [...input.events].sort(
    (a, b) => a.attemptIndex - b.attemptIndex,
  );
  const hintTasks = new Set(getHintTargets(input.content).map((t) => t.taskId));
  const quantities = new Map<string, number>();
  for (const event of ordered) {
    if (event.actionType === 'REQUEST_HINT' && !hintTasks.has(event.sourceId))
      continue;
    let itemId = itemOf(input.content, event);
    if (
      input.content.gameType === 'QUANTITY' &&
      event.actionType === 'QUANTITY_DROP'
    ) {
      const key = itemId;
      const assetId = input.content.items.find(
        (i) => i.id === event.sourceId,
      )?.assetId;
      const required =
        input.content.baskets
          .find((b) => b.id === event.targetId)
          ?.requirements.find((r) => r.assetId === assetId)?.count ?? 0;
      const placed = quantities.get(key) ?? 0;
      itemId = `${key}:${Math.min(placed + 1, required)}`;
      if (event.result === 'CORRECT') quantities.set(key, placed + 1);
    }
    if (!known.has(itemId)) continue;
    steps.get(itemId)?.push('result' in event ? event.result : 'HINT');
  }

  let firstAttemptCorrectCount = 0;
  let retryCorrectCount = 0;
  let secondAttemptCorrectCount = 0;
  let thirdAttemptCorrectCount = 0;
  let hintCorrectCount = 0;
  let hintCount = 0;
  let attemptCount = 0;
  for (const list of steps.values()) {
    const answers = list.filter((step) => step !== 'HINT');
    attemptCount += answers.length;
    hintCount += list.length - answers.length;
    const firstCorrect = list.indexOf('CORRECT');
    if (firstCorrect < 0) continue;
    const before = list.slice(0, firstCorrect);
    if (before.includes('HINT')) hintCorrectCount++;
    else if (before.length === 0) firstAttemptCorrectCount++;
    else {
      retryCorrectCount++;
      // Hints never reach here, so `before` holds only wrong answers.
      if (before.length === 1) secondAttemptCorrectCount++;
      else if (before.length === 2) thirdAttemptCorrectCount++;
    }
  }
  const finalized =
    firstAttemptCorrectCount + retryCorrectCount + hintCorrectCount;
  const criterionPerformance: CriterionPerformance = {
    totalScoredItems: items.length,
    finalizedScoredItems: finalized,
    firstAttemptCorrectCount,
    retryCorrectCount,
    secondAttemptCorrectCount,
    thirdAttemptCorrectCount,
    hintCorrectCount,
    hintCount,
    attemptCount,
  };
  return {
    totalItemCount: items.length,
    finalizedItemCount: finalized,
    attemptCount,
    completionDurationSeconds: input.endedAt
      ? Math.max(
          0,
          (input.endedAt.getTime() - input.startedAt.getTime()) / 1000,
        )
      : null,
    criterionCode: input.criterionCode,
    criterionPerformance,
    ...(input.content.gameType === 'NON_STANDARD_MEASUREMENT'
      ? {
          measuredAspects: [
            ...new Set(
              input.content.stages.map(
                (stage) => MEASUREMENT_ASPECT[stage.kind],
              ),
            ),
          ],
          measurementStages: measurementStages(input.content, ordered),
        }
      : {}),
    ...(input.content.gameType === 'SHAPE_RECOGNITION'
      ? shapeSummary(input.content, steps)
      : {}),
    ...(input.content.gameType === 'TIME_SEQUENCE'
      ? timeSequenceSummary(input.content, steps)
      : {}),
  };
}
