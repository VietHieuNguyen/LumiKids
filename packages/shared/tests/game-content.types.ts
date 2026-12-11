import type {
  ClassificationContent,
  CountingContent,
  GameContent,
  GameInteraction,
  MatchingContent,
  PatternContent,
  QuantityContent,
  ComparisonChangeContent,
  MeasurementContent,
  ShapeRecognitionContent,
  ClockTimeContent,
  TimeSequenceContent,
} from "../dist/index.js";

// Compile-only consumer checks: public declarations must preserve discrimination.
export function narrowContent(content: GameContent): number {
  switch (content.gameType) {
    case "COUNTING": {
      const task: CountingContent = content;
      const rule: "CORRECT_CHOICE" = task.completionRule;
      const version: 1 | 2 = task.schemaVersion;
      // @ts-expect-error A counting task has no classification groups.
      void content.groups;
      return task.choices.length + version + rule.length;
    }
    case "MATCHING": {
      const task: MatchingContent = content;
      const rule: "ALL_PAIRS_CORRECT" = task.completionRule;
      // @ts-expect-error A matching task has no counting answer.
      void content.correctChoiceId;
      return task.pairs.length + rule.length;
    }
    case "CLASSIFICATION": {
      const task: ClassificationContent = content;
      const rule: "ALL_ITEMS_CLASSIFIED_CORRECTLY" = task.completionRule;
      // @ts-expect-error A classification task has no matching pair list.
      void content.pairs;
      return task.groups.length + rule.length;
    }
    case "PATTERN": {
      const task: PatternContent = content;
      const rule: "ALL_SEQUENCES_COMPLETED" = task.completionRule;
      // @ts-expect-error A pattern task has no counting choices.
      void content.choices;
      return task.sequences.length + rule.length;
    }
    case "QUANTITY": {
      const task:QuantityContent=content;
      return task.baskets.length;
    }
    case "QUANTITY_COMPARISON_CHANGE": {
      const task:ComparisonChangeContent=content;
      // @ts-expect-error Comparison/change has no model-provided numeric answer key.
      void task.correctChoiceId;
      return task.questions.length;
    }
    case "NON_STANDARD_MEASUREMENT": {
      const task: MeasurementContent = content;
      // @ts-expect-error The answer belongs to each stage, never to the whole game.
      void task.units;
      return task.stages.length;
    }
    case "SHAPE_RECOGNITION": {
      const task: ShapeRecognitionContent = content;
      // @ts-expect-error The answer belongs to each question, never to the whole game.
      void task.correctOptionId;
      return task.questions.length;
    }
    case "SPATIAL_POSITION": {
      return content.questions.length;
    }
    case "CLOCK_TIME": {
      const task: ClockTimeContent = content;
      // @ts-expect-error The asked hour belongs to each question, never to the whole game.
      void task.hour;
      return task.questions.length;
    }
    case "TIME_SEQUENCE": {
      const task: TimeSequenceContent = content;
      // @ts-expect-error Answers belong to each stage, never to the whole game.
      void task.answer;
      return task.stages.length;
    }
    default: {
      const exhaustive: never = content;
      return exhaustive;
    }
  }
}

export function narrowInteraction(event: GameInteraction): string {
  switch (event.actionType) {
    case "SELECT_CHOICE":
      // @ts-expect-error Choice selection must not have a drop target.
      void event.targetId;
      return event.sourceId;
    case "MATCH_DROP":
    case "CLASSIFY_DROP":
    case "FILL_PATTERN":
    case "QUANTITY_DROP":
    case "COMPARE_QUANTITIES":
    case "SELECT_SHAPE":
      return event.targetId;
    case "CONFIRM_QUANTITY_BASKET":
      // @ts-expect-error A basket confirmation carries itemIds instead of a drop target.
      void event.targetId;
      return event.itemIds.join(",");
    case "CONFIRM_QUANTITY_CHANGE":
      // @ts-expect-error A count confirmation has no drop target.
      void event.targetId;
      return String(event.count);
    case "CONFIRM_SPATIAL_POSITION":
      return event.zoneId;
    case "SET_CLOCK":
      // @ts-expect-error A clock confirmation has no drop target.
      void event.targetId;
      return String(event.hands.hour);
    case "CONFIRM_TIME_SEQUENCE":
      // @ts-expect-error A time board confirmation has no single drop target.
      void event.targetId;
      return event.placements[0].cardId;
    case "CONFIRM_MEASUREMENT":
      // @ts-expect-error A measurement confirmation has no drop target.
      void event.targetId;
      return String(event.selectedAnswer);
    case "REQUEST_HINT":
      // @ts-expect-error A hint request is not an answer: it has no result.
      void event.result;
      return event.sourceId;
    default: {
      const exhaustive: never = event;
      return exhaustive;
    }
  }
}
