import { classificationPickOptionsSchema, comparisonPickOptionsSchema, matchingPickOptionsSchema, shapePickOptionsSchema, spatialOptionsSchema, spatialPositionStructureSchema } from "@lumikids/shared";
import { z } from "zod";
import {
  gameTypeSchema,
  comparisonChangeStructureSchema, gameDifficultySchema,
  quantityContentStructureSchema, quantityOptionsSchema,
  countingContentV2StructureSchema,
  matchingContentStructureSchema,
  classificationContentV2StructureSchema,
  patternContentStructureSchema,
  patternRuleSchema,
  measurementContentStructureSchema,
  measurementStageKindSchema,
  MEASUREMENT_STAGE_KINDS,
  shapeRecognitionDraftSchema,
  clockTimeStructureSchema,
  CLOCK_MAX_QUESTIONS,
  clockTimeValueSchema,
  formatClockTime,
  timeSequenceDraftSchema,
  timeSequenceStageSpecSchema,
  TIME_SEQUENCE_MAX_STAGES,
} from "@lumikids/shared";
import type { GameType } from "@lumikids/shared";

const generateGameShape = z.strictObject({
  gameType: gameTypeSchema,
  prompt: z.string().trim().min(1).max(2000),
});
/** PATTERN options chosen by the adult; PATTERN is composed in Nest and never sent to the AI service. */
export const patternGenerationOptionsSchema = z.strictObject({
  rules: z.array(patternRuleSchema).min(1).max(3),
  sequenceCount: z.number().int().min(3).max(6).default(5),
});
/**
 * NON_STANDARD_MEASUREMENT options chosen by the adult: 1–3 stages in the fixed order
 * (HORIZONTAL_LENGTH, VERTICAL_HEIGHT, CAPACITY) and one difficulty for all of them.
 * Composed in Nest without a model call.
 */
export const measurementOptionsSchema = z
  .strictObject({
    stages: z.array(measurementStageKindSchema).min(1).max(MEASUREMENT_STAGE_KINDS.length),
    difficulty: gameDifficultySchema,
    /**
     * Optional picture chosen by the adult for a stage: the object to measure (length/height) or the
     * container (capacity). Ids come from GET /game-generation/measurement-assets; a stage left out is
     * picked by the server. Only stages listed in `stages` may appear here.
     */
    stageAssets: z
      .strictObject({
        HORIZONTAL_LENGTH: z.uuid().optional(),
        VERTICAL_HEIGHT: z.uuid().optional(),
        CAPACITY: z.uuid().optional(),
      })
      .optional(),
  })
  .refine(
    (options) =>
      options.stages.every(
        (kind, index) =>
          index === 0 ||
          MEASUREMENT_STAGE_KINDS.indexOf(kind) > MEASUREMENT_STAGE_KINDS.indexOf(options.stages[index - 1]),
      ),
    { path: ["stages"], message: "Stages follow the fixed order without repeats." },
  )
  .refine(
    (options) =>
      Object.entries(options.stageAssets ?? {}).every(
        ([kind, id]) => id === undefined || options.stages.includes(kind as (typeof MEASUREMENT_STAGE_KINDS)[number]),
      ),
    { path: ["stageAssets"], message: "A chosen picture must belong to a selected stage." },
  );
export type MeasurementOptions = z.infer<typeof measurementOptionsSchema>;
/**
 * CLOCK_TIME options (Chỉ số 49): the times typed by the adult, one question each, in order.
 * Composed in Nest without a model call. No difficulty: the adult picks it after the preview.
 */
export const clockOptionsSchema = z.strictObject({
  times: z
    .array(clockTimeValueSchema)
    .min(1)
    .max(CLOCK_MAX_QUESTIONS)
    .refine((times) => new Set(times.map(formatClockTime)).size === times.length, {
      message: "Each question asks a different time.",
    }),
});
export type ClockOptions = z.infer<typeof clockOptionsSchema>;
/**
 * TIME_SEQUENCE options (Chỉ số 48): the stages as the adult edited them (add, edit, remove,
 * reorder). With them, Nest rebuilds the game without a model call. No difficulty: the adult picks it
 * after the preview.
 */
export const timeSequenceOptionsSchema = z.strictObject({
  stages: z.array(timeSequenceStageSpecSchema).min(1).max(TIME_SEQUENCE_MAX_STAGES),
});
export type TimeSequenceOptions = z.infer<typeof timeSequenceOptionsSchema>;
export const generateGameSchema = generateGameShape
  .extend({ classification: classificationPickOptionsSchema.optional(), comparisonChange: comparisonPickOptionsSchema.optional(), matching: matchingPickOptionsSchema.optional(), shapeRecognition: shapePickOptionsSchema.optional(), spatialPosition: spatialOptionsSchema.optional(), pattern: patternGenerationOptionsSchema.optional(), quantity: quantityOptionsSchema.optional(), measurement: measurementOptionsSchema.optional(), clock: clockOptionsSchema.optional(), timeSequence: timeSequenceOptionsSchema.optional() })
  .refine((input) => input.gameType === "CLASSIFICATION" || input.classification === undefined, {
    path: ["classification"],
    message: "Classification picks are only accepted for CLASSIFICATION.",
  })
  .refine((input) => input.gameType === "QUANTITY_COMPARISON_CHANGE" || input.comparisonChange === undefined, {
    path: ["comparisonChange"],
    message: "Comparison options are only accepted for QUANTITY_COMPARISON_CHANGE.",
  })
  .refine((input) => input.gameType === "MATCHING" || input.matching === undefined, {
    path: ["matching"],
    message: "Matching options are only accepted for MATCHING.",
  })
  .refine((input) => input.gameType === "SHAPE_RECOGNITION" || input.shapeRecognition === undefined, {
    path: ["shapeRecognition"],
    message: "Shape recognition options are only accepted for SHAPE_RECOGNITION.",
  })
  .refine((input) => input.gameType === "PATTERN" || input.pattern === undefined, {
    path: ["pattern"],
    message: "Pattern options are only accepted for PATTERN.",
  });
export type GenerateGameInput = z.infer<typeof generateGameSchema>;
export const quantityRequestSchema = generateGameSchema
  .refine(input => input.gameType === "SPATIAL_POSITION" ? !!input.spatialPosition : input.spatialPosition === undefined, { path: ["spatialPosition"], message: "Spatial options required only for SPATIAL_POSITION." })
  .refine(input => input.gameType === "QUANTITY" ? !!input.quantity : input.quantity === undefined, {message:"Quantity options required only for QUANTITY."})
  .refine(
    (input) => (input.gameType === "NON_STANDARD_MEASUREMENT" ? !!input.measurement : input.measurement === undefined),
    { path: ["measurement"], message: "Measurement options required only for NON_STANDARD_MEASUREMENT." },
  )
  .refine(
    (input) => (input.gameType === "CLOCK_TIME" ? !!input.clock : input.clock === undefined),
    { path: ["clock"], message: "Clock options required only for CLOCK_TIME." },
  )
  .refine(
    (input) => (input.gameType === "TIME_SEQUENCE" ? !!input.timeSequence : input.timeSequence === undefined),
    { path: ["timeSequence"], message: "Time sequence stages are required only for TIME_SEQUENCE." },
  );
export const candidateAssetSchema = z.strictObject({
  id: z.uuid(),
  name: z.string().max(200),
  objectType: z.string().max(40),
  tags: z.array(z.string().max(80)).max(20),
  attributes: z.record(
    z.string().max(50),
    z.union([
      z.string().max(200),
      z.number().finite(),
      z.boolean(),
      z.array(z.string().min(1).max(40)).max(12),
    ]),
  ),
});
export type CandidateAsset = z.infer<typeof candidateAssetSchema>;
export const aiRequestSchema = generateGameShape.extend({
  requestId: z.uuid(),
  candidates: z.array(candidateAssetSchema).min(1).max(40),
  responseSchema: z.record(z.string(), z.unknown()),
  attempt: z.number().int().min(1).max(2),
  validationErrors: z.array(z.string().regex(/^[A-Z_]{1,80}$/)).max(10),
});
export type AiGenerationRequest = z.infer<typeof aiRequestSchema>;
export const aiErrorCodes = [
  "AI_NOT_CONFIGURED",
  "AI_SERVICE_UNAVAILABLE",
  "AI_TIMEOUT",
  "AI_PROVIDER_AUTH_ERROR",
  "AI_QUOTA_EXCEEDED",
  "AI_PROVIDER_ERROR",
  "AI_PROVIDER_CONFIG_ERROR",
  "AI_OUTPUT_INVALID",
  "AI_OUTPUT_BLOCKED",
  "AI_OUTPUT_TRUNCATED",
  "AI_CONTRACT_INVALID",
] as const;
export type AiErrorCode = (typeof aiErrorCodes)[number];
export const tokenUsageSchema = z.strictObject({
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  thoughtTokens: z.number().int().nonnegative(),
  cachedTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});
export type TokenUsage = z.infer<typeof tokenUsageSchema>;
const successSchema = z.strictObject({
  requestId: z.uuid(),
  gameContent: z.record(z.string(), z.unknown()),
  model: z.string().min(1).max(100),
  modelVersion: z.string().min(1).max(100).optional(),
  usage: tokenUsageSchema.nullable().optional(),
});
const diagnosticSchema = z.strictObject({
  providerStatus: z.number().int().min(100).max(599),
  category: z.enum([
    "INVALID_API_KEY",
    "MODEL_OR_ENDPOINT_UNAVAILABLE",
    "STRUCTURED_OUTPUT_SCHEMA_REJECTED",
    "API_NOT_ENABLED",
    "BILLING_CONFIGURATION",
    "PROVIDER_REQUEST_REJECTED",
    "INTERNAL_TOKEN_REJECTED",
    "PROVIDER_PRECONDITION_FAILED",
    "REGION_UNSUPPORTED",
  ]),
});
export type AiDiagnostic = z.infer<typeof diagnosticSchema>;
const errorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(aiErrorCodes),
    retryable: z.boolean(),
    diagnostic: diagnosticSchema.optional(),
    usage: tokenUsageSchema.nullable().optional(),
    model: z.string().min(1).max(100).optional(),
    modelVersion: z.string().min(1).max(100).optional(),
  }),
});
export type AiGenerationResponse = z.infer<typeof successSchema>;

const structures = {
  COUNTING: countingContentV2StructureSchema,
  MATCHING: matchingContentStructureSchema,
  CLASSIFICATION: classificationContentV2StructureSchema,
  // PATTERN is composed in Nest without a model call; listed so the map stays exhaustive.
  PATTERN: patternContentStructureSchema,
  QUANTITY: quantityContentStructureSchema,
  QUANTITY_COMPARISON_CHANGE:comparisonChangeStructureSchema,
  // Composed in Nest without a model call; listed so the map stays exhaustive.
  NON_STANDARD_MEASUREMENT: measurementContentStructureSchema,
  // The model only reads the request (mode, objects); Nest builds options, answers and wording.
  SHAPE_RECOGNITION: shapeRecognitionDraftSchema,
  // Composed in Nest without a model call; listed so the map stays exhaustive.
  SPATIAL_POSITION: spatialPositionStructureSchema,
  CLOCK_TIME: clockTimeStructureSchema,
  // The model only reads the request (stages, days, activities); Nest builds cards, answers, wording.
  TIME_SEQUENCE: timeSequenceDraftSchema,
} satisfies Record<GameType, z.ZodType>;
// Generated from the actual shared Zod structures; cross-field refinements stay in NestJS.
export function gameResponseSchema(
  gameType: GameType,
  assetIds: string[],
): Record<string, unknown> {
  const schema = z.toJSONSchema(structures[gameType], { target: "draft-7" });
  // Storage accepts legacy games; new model output must include both levels (when the structure has them).
  if (schema.properties && "instructions" in schema.properties)
    schema.required = [...new Set([...(schema.required ?? []), "instructions"])];
  const visit = (value: unknown, key?: string): unknown => {
    if (Array.isArray(value)) return value.map((entry) => visit(entry));
    if (value === null || typeof value !== "object") return value;
    const output: Record<string, unknown> = {};
    for (const [name, entry] of Object.entries(value)) {
      // Nested bounded arrays multiply provider decoding states. Nest still enforces
      // every bound using the original full shared schema after generation.
      if (
        [
          "$schema",
          "format",
          "pattern",
          "minLength",
          "maxLength",
          "minItems",
          "maxItems",
          "minimum",
          "maximum",
        ].includes(name)
      )
        continue;
      if (name === "const") output.enum = [entry];
      else output[name] = visit(entry, name);
    }
    if (key === "assetId" || key === "basketAssetId" || key === "objectAssetId") output.enum = [...new Set(assetIds)];
    if ((key === "objectAssetIds" || key === "activityAssetIds") && output.items && typeof output.items === "object")
      output.items = { ...(output.items as Record<string, unknown>), enum: [...new Set(assetIds)] };
    return output;
  };
  return visit(schema) as Record<string, unknown>;
}

export class AiClientError extends Error {
  readonly retryable: boolean;
  constructor(
    public readonly code: AiErrorCode,
    retryable: boolean,
    public readonly diagnostic?: AiDiagnostic,
    public readonly usage?: TokenUsage | null,
    public readonly model?: string,
    public readonly modelVersion?: string,
  ) {
    super(code);
    this.name = "AiClientError";
    this.retryable =
      retryable &&
      [
        "AI_TIMEOUT",
        "AI_SERVICE_UNAVAILABLE",
        "AI_PROVIDER_ERROR",
        "AI_OUTPUT_INVALID",
      ].includes(code);
  }
}
export interface AiClientOptions {
  baseUrl: string;
  token: string;
  timeoutMs: number;
  fetcher?: typeof fetch;
}
export class AiClient {
  constructor(private readonly options: AiClientOptions) {}
  /** `timeoutMs` may shorten (never extend) the client timeout, e.g. to fit a whole-request deadline. */
  async generate(
    request: AiGenerationRequest,
    call: { timeoutMs?: number } = {},
  ): Promise<AiGenerationResponse> {
    const input = aiRequestSchema.parse(request);
    const controller = new AbortController();
    const timeoutMs = Math.max(
      1,
      Math.min(this.options.timeoutMs, call.timeoutMs ?? Infinity),
    );
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const fetcher = this.options.fetcher ?? globalThis.fetch;
      const response = await fetcher.call(
        globalThis,
        new URL("/v1/game-generation", this.options.baseUrl),
        {
          method: "POST",
          redirect: "error",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.options.token}`,
          },
          body: JSON.stringify(input),
        },
      );
      // Stream with a hard bound, including responses without Content-Length.
      const reader = response.body?.getReader();
      if (!reader) throw new AiClientError("AI_CONTRACT_INVALID", false);
      const decoder = new TextDecoder();
      let bytes = 0;
      let body = "";
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > 262144) {
            await reader.cancel();
            throw new AiClientError("AI_CONTRACT_INVALID", false);
          }
          body += decoder.decode(chunk.value, { stream: true });
        }
      } finally {
        reader.releaseLock();
      }
      body += decoder.decode();
      let json: unknown;
      try {
        json = JSON.parse(body);
      } catch {
        throw new AiClientError("AI_CONTRACT_INVALID", false);
      }
      if (!response.ok) {
        if ([401, 403].includes(response.status))
          throw new AiClientError("AI_PROVIDER_CONFIG_ERROR", false, {
            providerStatus: response.status,
            category: "INTERNAL_TOKEN_REJECTED",
          });
        const failure = errorSchema.safeParse(json);
        if (failure.success)
          throw new AiClientError(
            failure.data.error.code,
            failure.data.error.retryable,
            failure.data.error.diagnostic,
            failure.data.error.usage,
            failure.data.error.model,
            failure.data.error.modelVersion,
          );
        throw new AiClientError(
          "AI_SERVICE_UNAVAILABLE",
          response.status >= 500,
        );
      }
      const parsed = successSchema.safeParse(json);
      if (!parsed.success || parsed.data.requestId !== input.requestId)
        throw new AiClientError("AI_CONTRACT_INVALID", false);
      return parsed.data;
    } catch (error) {
      if (error instanceof AiClientError) throw error;
      if (controller.signal.aborted)
        throw new AiClientError("AI_TIMEOUT", true);
      throw new AiClientError("AI_SERVICE_UNAVAILABLE", true);
    } finally {
      clearTimeout(timer);
    }
  }
}
