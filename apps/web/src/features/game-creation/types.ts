import type { GameContent, GameType, PatternRule, GameDifficulty } from "@lumikids/shared";

export const MAX_GAME_PROMPT_LENGTH = 2000;
export interface MeasurementGenerationOptions {
  stages: import("@lumikids/shared").MeasurementStageKind[];
  stageAssets?: Partial<Record<import("@lumikids/shared").MeasurementStageKind, string>>;
  difficulty: GameDifficulty;
}
export interface PatternGenerationOptions {
  rules: PatternRule[];
  sequenceCount: number;
}
export interface GenerateGameInput {
  gameType: GameType;
  prompt: string;
  /** CLASSIFICATION built from picks: each animal with the environment(s) that are its answer. */
  classification?: import("@lumikids/shared").ClassificationPickOptions;
  /** QUANTITY_COMPARISON_CHANGE built from 1–5 adult-configured rounds, no AI call. */
  comparisonChange?: import("@lumikids/shared").ComparisonPickOptions;
  /** SHAPE_RECOGNITION built from picked mode and 1–20 everyday objects, no AI call. */
  shapeRecognition?: import("@lumikids/shared").ShapePickOptions;
  /** MATCHING built from 2–10 shadow-paired library assets, or equal colours for an age group. No AI call. */
  matching?: import("@lumikids/shared").MatchingOptions;
  spatialPosition?: { questions: import("@lumikids/shared").SpatialQuestionSpec[] };
  timeSequence?: { stages: import("@lumikids/shared").TimeSequenceStageSpec[] };
  /** PATTERN only: the rules and number of sequences the adult chose. */
  pattern?: PatternGenerationOptions;
  measurement?: MeasurementGenerationOptions;
  quantity?: import("@lumikids/shared").QuantityOptions;
  /** CLOCK_TIME only: the 1–5 times typed by the adult, one question each. No difficulty. */
  clock?: { times: import("@lumikids/shared").ClockTimeValue[] };
}
export interface GeneratedPreviewAccess {
  token: string;
  expiresAt: string;
}
export interface GeneratedGame {
  gameType: GameType;
  gameContent: GameContent;
  generation: {
    requestId: string;
    model: string;
    attempts: number;
    reviewRequired: true;
    warnings: string[];
    /** SHAPE_RECOGNITION: objects the request named that the library does not have (shown for review). */
    unavailableRequests?: string[];
    validatedAt: string;
    preview: GeneratedPreviewAccess;
  };
}
export interface GameGenerationGateway {
  generate(
    input: GenerateGameInput,
    signal?: AbortSignal,
  ): Promise<GeneratedGame>;
}
export function canCreateGames(
  user: { permissions: readonly string[] } | null | undefined,
): boolean {
  return user?.permissions.includes("GENERATE_GAME_CONTENT") ?? false;
}
