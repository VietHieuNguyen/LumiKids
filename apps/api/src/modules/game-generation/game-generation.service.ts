import { composeClassificationPick } from './classification-pick-composition.js';
import {
  MATCHING_ASSET_CATEGORIES,
  composeMatchingShadowGame,
  resolveShadowPairs,
} from './matching-pick-composition.js';
import {
  COMPARISON_ASSET_CATEGORIES,
  comparisonAssetCategory,
  composeComparisonChange,
  isComparisonPickAsset,
} from './comparison-change-composition.js';
import {
  composeSpatialPosition,
  SPATIAL_SEARCH_TERMS,
  spatialPool,
} from './spatial-position-composition.js';
import { ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  AiClient,
  AiClientError,
  gameResponseSchema,
} from '@lumikids/ai-client';
import type {
  AiDiagnostic,
  GenerateGameInput,
  AiGenerationRequest,
} from '@lumikids/ai-client';
import { TokenUsageService } from '../token-usage/token-usage.service.js';
import {
  buildPatternContent,
  declaredHabitats,
  gameContentSchema,
  getGameContentAssetIds,
  getGameContentAssetIssues,
  patternContentSchema,
  patternLetterCount,
  timeSequenceDraftSchema,
} from '@lumikids/shared';
import type { PatternRule, TimeSequenceContent } from '@lumikids/shared';
import aiConfig from '../../common/config/ai.config.js';
import { ApiProblem } from '../../common/http/api-problem.js';
import { buildAbility } from '../../common/security/ability.js';
import type { Principal } from '../../common/security/principal.js';
import { GameAssetService } from '../game-assets/game-asset.service.js';
import {
  checkRequestedLimits,
  searchTerms,
  selectCandidates,
  toCandidate,
} from './asset-selection.js';
import { validateGeneratedContent } from './game-validation.js';
import { normalizeHabitatAnswers } from './habitat-validation.js';
import { pickPatternAssets } from './pattern-composition.js';
import { composeQuantity } from './quantity-composition.js';
import {
  MEASUREMENT_ROLE_TERMS,
  composeMeasurement,
  measurementChoices,
  seededRandom,
} from './measurement-composition.js';
import { composeClock } from './clock-composition.js';
import {
  SHAPE_SEARCH_TERMS,
  checkShapeContent,
  composeShapePickGame,
  shapePool,
  usableShapeObjects,
  type ShapePool,
} from './shape-composition.js';
import { prepareVoiceInstructions } from './voice-instruction.js';
import {
  TIME_SEQUENCE_SEARCH_TERMS,
  activityPool,
  buildTimeSequenceGame,
  buildTimeSequenceStages,
  checkTimeSequenceContent,
} from './time-sequence-composition.js';
import type { ActivityPool } from './time-sequence-composition.js';

@Injectable()
export class GameGenerationService {
  private readonly logger = new Logger(GameGenerationService.name);
  private readonly inFlight = new Set<string>();
  constructor(
    private readonly assets: GameAssetService,
    @Inject(aiConfig.KEY) private readonly config: ConfigType<typeof aiConfig>,
    private readonly ai: AiClient,
    private readonly usage: TokenUsageService,
  ) {}

  async generate(user: Principal, input: GenerateGameInput) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    if (this.inFlight.has(user.userId)) throw new ApiProblem('GENERATION_BUSY');
    this.inFlight.add(user.userId);
    const requestId = randomUUID();
    const started = Date.now();
    let attempts = 0;
    let status = 'OK';
    let diagnostic: AiDiagnostic | undefined;
    let validationErrors: string[] = [];
    let validationStage: 'NEST' | 'AI_GATEWAY' | undefined;
    try {
      // PATTERN is composed deterministically from whitelisted pictures: no model call, no tokens.
      if (input.gameType === 'QUANTITY') {
        if (!input.quantity) throw new Error('Quantity options required');
        const candidates = (
          await this.assets.generationCandidates(
            user,
            searchTerms(
              [...input.quantity.fruits.map((f) => f.name), 'basket'].join(' '),
            ),
          )
        )
          .filter((a) => a.status === 'ACTIVE')
          .map(toCandidate);
        const content = composeQuantity(input.quantity, candidates);
        const current = await this.assets.generationAssets(
          user,
          getGameContentAssetIds(content),
        );
        if (getGameContentAssetIssues(content, current).length)
          throw new ApiProblem('ASSETS_CHANGED');
        return {
          gameType: input.gameType,
          gameContent: content,
          generation: {
            requestId,
            model: 'deterministic',
            attempts: 0,
            reviewRequired: true,
            warnings: [],
            validatedAt: new Date().toISOString(),
          },
        };
      }
      if (input.gameType === 'PATTERN')
        return await this.composePattern(user, input, requestId);
      if (input.gameType === 'NON_STANDARD_MEASUREMENT')
        return await this.composeMeasurementGame(user, input, requestId);
      if (input.gameType === 'SPATIAL_POSITION')
        return await this.composeSpatialGame(user, input, requestId);
      // Chỉ số 51, animals and environments picked by the adult: never calls the model.
      if (input.gameType === 'CLASSIFICATION')
        return await this.composeClassificationGame(user, input, requestId);
      // Chỉ số 43 (So sánh · Thêm · Bớt), rounds picked by the adult: never calls the model.
      if (input.gameType === 'QUANTITY_COMPARISON_CHANGE')
        return await this.composeComparisonChangeGame(user, input, requestId);
      // Chỉ số 45 (Nhận biết hình), mode and objects picked by the adult: never calls the model.
      if (input.gameType === 'SHAPE_RECOGNITION')
        return await this.composeShapeGame(user, input, requestId);
      // Ghép cặp bóng: items picked by the adult paired deterministically with their unique shadows.
      if (input.gameType === 'MATCHING')
        return await this.composeMatchingGame(user, input, requestId);
      if (input.gameType === 'CLOCK_TIME')
        return this.composeClockGame(input, requestId);
      // Chỉ số 48, stages edited by the adult: rebuilt by rules, no model call.
      if (input.gameType === 'TIME_SEQUENCE' && input.timeSequence)
        return await this.composeTimeSequenceGame(user, input, requestId);
      if (!this.config.url || !this.config.token)
        throw new ApiProblem('AI_NOT_CONFIGURED');
      // Chỉ số 48: the model only reads the request; cards, answers and wording come from rules.
      const activities =
        input.gameType === 'TIME_SEQUENCE'
          ? await this.timeSequencePool(user)
          : null;
      const limited = !activities;
      if (limited) checkRequestedLimits(input.gameType, input.prompt);
      const candidates = activities
        ? activities.map((picture) => picture.asset)
        : selectCandidates(
            input.prompt,
            await this.assets.generationCandidates(
              user,
              searchTerms(input.prompt),
            ),
            input.gameType,
          );
      if (limited)
        checkRequestedLimits(input.gameType, input.prompt, candidates);
      const responseSchema = gameResponseSchema(
        input.gameType,
        candidates.map((asset) => asset.id),
      );
      const deadline = started + this.config.requestDeadlineMs;
      while (attempts < 2) {
        // A second attempt that cannot finish within the request deadline is not started.
        const remaining = deadline - Date.now();
        if (remaining < 1000) throw new ApiProblem('AI_TIMEOUT');
        attempts++;
        diagnostic = undefined;
        validationStage = undefined;
        try {
          const output = await this.generateTracked(
            user.userId,
            {
              // Only what the AI contract accepts: other adult options stay in Nest.
              gameType: input.gameType,
              prompt: input.prompt,
              requestId,
              candidates,
              responseSchema,
              attempt: attempts,
              validationErrors,
            },
            remaining,
          );
          if (activities) {
            const finished = await this.finishTimeSequenceGame(
              user,
              input.prompt,
              output.gameContent,
              activities,
              requestId,
            );
            if (!finished.ok) {
              validationErrors = finished.errors;
              validationStage = 'NEST';
              throw new AiClientError('AI_OUTPUT_INVALID', true);
            }
            return {
              gameType: input.gameType,
              gameContent: finished.content,
              generation: {
                requestId,
                model: output.model,
                attempts,
                reviewRequired: true,
                warnings: finished.warnings,
                // Activities the teacher asked for that the library does not have (shown for review).
                unavailableRequests: finished.unavailableRequests,
                validatedAt: new Date().toISOString(),
              },
            };
          }
          const normalized = normalizeHabitatAnswers(
            output.gameContent,
            candidates,
          );
          const validation = validateGeneratedContent(
            normalized.value,
            input.gameType,
            input.prompt,
            candidates,
          );
          if (!validation.content || validation.errors.length) {
            validationErrors = validation.errors;
            validationStage = 'NEST';
            throw new AiClientError('AI_OUTPUT_INVALID', true);
          }
          const voiced = gameContentSchema.safeParse(
            prepareVoiceInstructions(validation.content),
          );
          if (!voiced.success) {
            validationErrors = ['VOICE_INSTRUCTION_INVALID'];
            validationStage = 'NEST';
            throw new AiClientError('AI_OUTPUT_INVALID', true);
          }
          const ids = getGameContentAssetIds(voiced.data);
          const current = await this.assets.generationAssets(user, ids);
          if (getGameContentAssetIssues(voiced.data, current).length)
            throw new ApiProblem('ASSETS_CHANGED');
          // Validate again against current metadata to reject edits/deactivation during the model call.
          const final = validateGeneratedContent(
            voiced.data,
            input.gameType,
            input.prompt,
            current.map(toCandidate),
          );
          if (final.errors.length) throw new ApiProblem('ASSETS_CHANGED');
          return {
            gameType: input.gameType,
            gameContent: voiced.data,
            generation: {
              requestId,
              model: output.model,
              attempts,
              reviewRequired: true,
              warnings: [
                ...new Set([...final.warnings, ...normalized.warnings]),
              ],
              validatedAt: new Date().toISOString(),
            },
          };
        } catch (error) {
          if (!(error instanceof AiClientError)) throw error;
          if (error.code === 'AI_OUTPUT_INVALID' && !validationStage)
            validationStage = 'AI_GATEWAY';
          diagnostic = error.diagnostic;
          if (!error.retryable || attempts === 2)
            throw new ApiProblem(error.code);
          // Small bounded backoff for transport/provider failures; no retry for quota/auth/config.
          if (error.code !== 'AI_OUTPUT_INVALID')
            await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      throw new ApiProblem('AI_OUTPUT_INVALID');
    } catch (error) {
      status =
        error instanceof ApiProblem ? error.publicCode : 'INTERNAL_ERROR';
      throw error;
    } finally {
      this.inFlight.delete(user.userId);
      const summary = JSON.stringify({
        requestId,
        gameType: input.gameType,
        durationMs: Date.now() - started,
        status,
        attempts,
        retries: Math.max(0, attempts - 1),
        ...diagnostic,
        ...(status === 'AI_OUTPUT_INVALID'
          ? {
              validationStage,
              validationErrors:
                validationStage === 'NEST'
                  ? validationErrors
                  : ['GATEWAY_OUTPUT_INVALID'],
            }
          : {}),
      });
      this.logger.log(summary);
      // Development diagnostics contain only the same fixed fields as the summary.
      // No user ID, prompt, assets, credentials or raw provider error is persisted.
      if (this.config.diagnosticLogFile) {
        try {
          await mkdir(dirname(this.config.diagnosticLogFile), {
            recursive: true,
          });
          await appendFile(
            this.config.diagnosticLogFile,
            `${summary}\n`,
            'utf8',
          );
        } catch {
          this.logger.warn(
            'Could not persist development generation diagnostic.',
          );
        }
      }
    }
  }

  /** ACTIVE role-tagged pictures; ids the adult chose are read directly so a search cap never drops them. */
  private async measurementCandidates(user: Principal, chosenIds: string[]) {
    const found = await this.assets.generationCandidates(
      user,
      MEASUREMENT_ROLE_TERMS,
    );
    const known = new Set(found.map((row) => row.id));
    const missing = chosenIds.filter((id) => !known.has(id));
    const chosen = missing.length
      ? await this.assets.generationAssets(user, missing)
      : [];
    return [...found, ...chosen]
      .filter((row) => row.status === 'ACTIVE')
      .map(toCandidate);
  }

  /**
   * Pictures the adult may pick per measurement stage, each with a short-lived read URL (Teacher has
   * no asset-library permission). Only role-tagged ACTIVE pictures are listed, at most 24 per stage;
   * an empty list means the stage cannot be created now. No other metadata is returned.
   */
  async measurementAssetChoices(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const groups = measurementChoices(
      await this.measurementCandidates(user, []),
    );
    const describe = async (asset: {
      id: string;
      name: string;
      objectType: string;
    }) => ({
      id: asset.id,
      name: asset.name,
      objectType: asset.objectType,
      // A picture that cannot be signed right now is still listed by name.
      image: await this.assets
        .generatedPreviewReadUrl(user, asset.id)
        .catch(() => null),
    });
    const list = (kind: keyof typeof groups) =>
      Promise.all(groups[kind].slice(0, 24).map(describe));
    return {
      HORIZONTAL_LENGTH: await list('HORIZONTAL_LENGTH'),
      VERTICAL_HEIGHT: await list('VERTICAL_HEIGHT'),
      CAPACITY: await list('CAPACITY'),
    };
  }

  /** Pictures verified for Chỉ số 45: standard shapes (options) and everyday objects (questions). */
  private async shapeRecognitionPool(user: Principal): Promise<ShapePool> {
    const pool = shapePool(
      (await this.assets.generationCandidates(user, SHAPE_SEARCH_TERMS))
        .filter((row) => row.status === 'ACTIVE')
        .map(toCandidate),
    );
    if (!pool.objects.length || !pool.standards.size)
      throw new ApiProblem('SHAPE_ASSETS_INSUFFICIENT');
    return pool;
  }

  /** Verified shape-tagged everyday objects an adult may pick for Chỉ số 45, with signed images. */
  async shapeAssetChoices(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const pool = shapePool(
      (await this.assets.generationCandidates(user, SHAPE_SEARCH_TERMS))
        .filter((row) => row.status === 'ACTIVE')
        .map(toCandidate),
    );
    const usable = usableShapeObjects(pool).sort(
      (a, b) =>
        (a.questionMode === b.questionMode
          ? 0
          : a.questionMode === 'FLAT_SHAPE'
            ? -1
            : 1) || a.asset.name.localeCompare(b.asset.name, 'vi'),
    );
    return Promise.all(
      usable.map(async (picture) => ({
        id: picture.asset.id,
        name: picture.asset.name,
        objectType: picture.asset.objectType,
        shape: picture.shape,
        questionMode: picture.questionMode,
        fidelity: picture.fidelity,
        image: await this.assets
          .generatedPreviewReadUrl(user, picture.asset.id)
          .catch(() => null),
      })),
    );
  }

  /** Chỉ số 45 (Nhận biết hình): deterministic composition from picked mode + everyday objects. */
  private async composeShapeGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    const pool = await this.shapeRecognitionPool(user);
    const content = composeShapePickGame({
      options: input.shapeRecognition,
      pool,
      random: seededRandom(
        createHash('sha256').update(requestId).digest('hex'),
      ),
    });
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    if (
      getGameContentAssetIssues(content, current).length ||
      checkShapeContent(
        content,
        shapePool(
          current.filter((row) => row.status === 'ACTIVE').map(toCandidate),
        ),
      ).length
    )
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  /** ACTIVE shadow-paired library assets for deterministic MATCHING (Ghép cặp bóng). */
  async matchingAssetChoices(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const rows = await this.assets.generationCategoryAssets(
      user,
      MATCHING_ASSET_CATEGORIES,
      300,
    );
    const pairs = resolveShadowPairs(rows);
    return Promise.all(
      pairs.map(async ({ source, shadow, category }) => ({
        id: source.id,
        name: source.name,
        objectType: source.objectType,
        category,
        shadowId: shadow.id,
        shadowName: shadow.name,
        image: await this.assets
          .generatedPreviewReadUrl(user, source.id)
          .catch(() => null),
        shadowImage: await this.assets
          .generatedPreviewReadUrl(user, shadow.id)
          .catch(() => null),
      })),
    );
  }

  /** Deterministic shadow-matching game: pairs each picked item with its unique shadow, no AI. */
  private async composeMatchingGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    const rows = await this.assets.generationCategoryAssets(
      user,
      MATCHING_ASSET_CATEGORIES,
      300,
    );
    const seed = createHash('sha256').update(requestId).digest('hex');
    const content = composeMatchingShadowGame(
      input.matching,
      rows,
      seededRandom(seed),
    );
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    if (getGameContentAssetIssues(content, current).length)
      throw new ApiProblem('ASSETS_CHANGED');
    const currentPairs = new Map(
      resolveShadowPairs(current).map((pair) => [pair.source.id, pair.shadow.id]),
    );
    const sourceById = new Map(
      content.sourceItems.map((item) => [item.id, item.assetId]),
    );
    const targetById = new Map(
      content.targetItems.map((item) => [item.id, item.assetId]),
    );
    for (const pair of content.pairs) {
      const sourceAssetId = sourceById.get(pair.sourceId);
      const targetAssetId = targetById.get(pair.targetId);
      if (
        !sourceAssetId ||
        !targetAssetId ||
        currentPairs.get(sourceAssetId) !== targetAssetId
      )
        throw new ApiProblem('ASSETS_CHANGED');
    }
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  /** ACTIVE daily-activity pictures (Chỉ số 48). */
  private async activityCandidates(user: Principal): Promise<ActivityPool> {
    return activityPool(
      (await this.assets.generationCandidates(user, TIME_SEQUENCE_SEARCH_TERMS))
        .filter((row) => row.status === 'ACTIVE')
        .map(toCandidate),
    );
  }

  /** At most 40 activity pictures for the model; at least three are needed for a diary. */
  private async timeSequencePool(user: Principal): Promise<ActivityPool> {
    const pool = (await this.activityCandidates(user)).slice(0, 40);
    if (pool.length < 3)
      throw new ApiProblem('TIME_SEQUENCE_ASSETS_INSUFFICIENT');
    return pool;
  }

  /** Activity pictures an adult may put in a three-day diary stage, each with a signed picture. */
  async timeSequenceAssetChoices(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const pool = await this.activityCandidates(user);
    return Promise.all(
      pool.slice(0, 40).map(async ({ asset, phrase }) => ({
        id: asset.id,
        name: asset.name,
        objectType: asset.objectType,
        phrase,
        // A picture that cannot be signed right now is still listed by name.
        image: await this.assets
          .generatedPreviewReadUrl(user, asset.id)
          .catch(() => null),
      })),
    );
  }

  /** Read-only catalog of ACTIVE animals and environments with pictures so teachers know what exists when writing prompts. */
  async referenceAssetCatalog(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const rows = (
      await this.assets.generationCategoryAssets(user, [
        'ANIMAL',
        'ENVIRONMENT',
      ])
    ).filter((row) => row.status === 'ACTIVE');
    const attrsOf = (value: unknown): Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
    const shadowKeys = new Set<string>();
    for (const row of rows) {
      const attrs = attrsOf(row.attributes);
      if (
        attrs.category === 'ANIMAL' &&
        attrs.variant === 'SHADOW' &&
        typeof attrs.matchKey === 'string' &&
        attrs.matchKey
      )
        shadowKeys.add(attrs.matchKey);
    }
    const animalRows = rows
      .filter((row) => {
        const attrs = attrsOf(row.attributes);
        return attrs.category === 'ANIMAL' && attrs.variant !== 'SHADOW';
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .slice(0, 80);
    const environmentRows = rows
      .filter((row) => {
        const attrs = attrsOf(row.attributes);
        return attrs.category === 'ENVIRONMENT' && attrs.variant !== 'SHADOW';
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .slice(0, 40);
    const [animals, environments] = await Promise.all([
      Promise.all(
        animalRows.map(async (row) => {
          const attrs = attrsOf(row.attributes);
          const matchKey =
            typeof attrs.matchKey === 'string' ? attrs.matchKey : '';
          return {
            id: row.id,
            name: row.name,
            objectType: row.objectType,
            habitats: declaredHabitats(attrs),
            hasShadow: Boolean(matchKey && shadowKeys.has(matchKey)),
            image: await this.assets
              .generatedPreviewReadUrl(user, row.id)
              .catch(() => null),
          };
        }),
      ),
      Promise.all(
        environmentRows.map(async (row) => {
          const attrs = attrsOf(row.attributes);
          return {
            id: row.id,
            name: row.name,
            objectType: row.objectType,
            habitat: typeof attrs.habitat === 'string' ? attrs.habitat : null,
            image: await this.assets
              .generatedPreviewReadUrl(user, row.id)
              .catch(() => null),
          };
        }),
      ),
    ]);
    return { animals, environments };
  }

  /** Countable ACTIVE assets (fruits, animals, school supplies, toys, etc.) for Chỉ số 43. */
  async comparisonAssetChoices(user: Principal) {
    if (
      !buildAbility(user).can('GENERATE_GAME_CONTENT', 'GameContentGeneration')
    )
      throw new ForbiddenException();
    const rows = (
      await this.assets.generationCategoryAssets(
        user,
        COMPARISON_ASSET_CATEGORIES,
        240,
      )
    )
      .filter(isComparisonPickAsset)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .slice(0, 120);
    return Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        name: row.name,
        objectType: row.objectType,
        category: comparisonAssetCategory(row) ?? 'OBJECT',
        image: await this.assets
          .generatedPreviewReadUrl(user, row.id)
          .catch(() => null),
      })),
    );
  }

  /** Re-reads the chosen pictures so an edit or deactivation in the meantime is rejected. */
  private async recheckTimeSequence(
    user: Principal,
    content: TimeSequenceContent,
  ) {
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    const active = activityPool(
      current.filter((row) => row.status === 'ACTIVE').map(toCandidate),
    );
    if (
      getGameContentAssetIssues(content, current).length ||
      checkTimeSequenceContent(content, active).length
    )
      throw new ApiProblem('ASSETS_CHANGED');
  }

  /**
   * Builds a TIME_SEQUENCE game from the model's reading of the request. Returns validation codes for
   * one more model attempt when the reading breaks a rule (days, activities, mapping).
   */
  private async finishTimeSequenceGame(
    user: Principal,
    prompt: string,
    raw: unknown,
    pool: ActivityPool,
    requestId: string,
  ) {
    const draft = timeSequenceDraftSchema.safeParse(raw);
    if (!draft.success)
      return { ok: false as const, errors: ['TIME_SEQUENCE_DRAFT_INVALID'] };
    const built = buildTimeSequenceGame({
      prompt,
      draft: draft.data,
      pool,
      random: seededRandom(
        createHash('sha256').update(requestId).digest('hex'),
      ),
    });
    if (!built.ok) {
      if ('insufficient' in built)
        throw new ApiProblem('TIME_SEQUENCE_ASSETS_INSUFFICIENT');
      return { ok: false as const, errors: built.errors };
    }
    await this.recheckTimeSequence(user, built.content);
    return built;
  }

  /** Chỉ số 48: the adult's edited stages (add, edit, remove, reorder), rebuilt by rules, no model. */
  private async composeTimeSequenceGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    if (!input.timeSequence) throw new Error('Time sequence stages required');
    const built = buildTimeSequenceStages(input.timeSequence.stages, {
      pool: await this.activityCandidates(user),
      random: seededRandom(
        createHash('sha256').update(requestId).digest('hex'),
      ),
    });
    if (!built.ok) throw new ApiProblem('TIME_SEQUENCE_STAGES_INVALID');
    await this.recheckTimeSequence(user, built.content);
    return {
      gameType: input.gameType,
      gameContent: built.content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: built.warnings,
        validatedAt: new Date().toISOString(),
      },
    };
  }

  /** Chỉ số 49: the adult's typed times, no picture and no model call (no tokens). */
  async spatialAssetChoices(user: Principal) {
    const pool = spatialPool(
      await this.assets.generationCandidates(user, SPATIAL_SEARCH_TERMS),
    );
    if (!pool.open || !pool.closed)
      throw new ApiProblem('SPATIAL_ASSETS_INSUFFICIENT');
    return pool.animals.map(({ id, name, attributes }) => ({
      id,
      name,
      category: (attributes as { category: string }).category,
    }));
  }

  private async composeClassificationGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    const pool = await this.assets.generationCategoryAssets(user, [
      'ANIMAL',
      'ENVIRONMENT',
    ]);
    const content = composeClassificationPick(input.classification, pool);
    // Re-read the chosen pictures: an edit or deactivation in the meantime is rejected.
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    const rebuilt = composeClassificationPick(input.classification, current);
    if (JSON.stringify(content) !== JSON.stringify(rebuilt))
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  private async composeComparisonChangeGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    const [pool, basketCandidates] = await Promise.all([
      this.assets.generationCategoryAssets(
        user,
        COMPARISON_ASSET_CATEGORIES,
        240,
      ),
      this.assets.generationCandidates(user, ['basket']),
    ]);
    const basket = basketCandidates.find(
      (asset) => asset.status === 'ACTIVE' && asset.objectType === 'BASKET',
    );
    const content = composeComparisonChange(
      input.comparisonChange,
      pool,
      basket,
    );
    // Re-read the chosen pictures and basket: an edit or deactivation in the meantime is rejected.
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    const currentBasket = current.find(
      (asset) => asset.id === content.basketAssetId,
    );
    const rebuilt = composeComparisonChange(
      input.comparisonChange,
      current,
      currentBasket,
    );
    if (JSON.stringify(content) !== JSON.stringify(rebuilt))
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  private async composeSpatialGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    if (!input.spatialPosition)
      throw new ApiProblem('SPATIAL_QUESTION_INVALID');
    const candidates = await this.assets.generationCandidates(
      user,
      SPATIAL_SEARCH_TERMS,
    );
    const content = composeSpatialPosition(input.spatialPosition, candidates);
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    const rebuilt = composeSpatialPosition(input.spatialPosition, current);
    if (JSON.stringify(content) !== JSON.stringify(rebuilt))
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  private composeClockGame(input: GenerateGameInput, requestId: string) {
    if (!input.clock) throw new Error('Clock options required');
    const seed = createHash('sha256').update(requestId).digest('hex');
    return {
      gameType: input.gameType,
      gameContent: composeClock(input.clock, seededRandom(seed)),
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  /** Chỉ số 44: composed from role-tagged pictures without a model call (no tokens). */
  private async composeMeasurementGame(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    if (!input.measurement) throw new Error('Measurement options required');
    const candidates = await this.measurementCandidates(
      user,
      Object.values(input.measurement.stageAssets ?? {}).filter(
        (id): id is string => id !== undefined,
      ),
    );
    // A fresh request gives a fresh game; the seed comes from the request id.
    const seed = createHash('sha256').update(requestId).digest('hex');
    const content = composeMeasurement(
      input.measurement,
      candidates,
      seededRandom(seed),
    );
    // Re-read the chosen pictures to reject edits or deactivation since the search.
    const current = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(content),
    );
    if (getGameContentAssetIssues(content, current).length)
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  private async composePattern(
    user: Principal,
    input: GenerateGameInput,
    requestId: string,
  ) {
    const rules: PatternRule[] = input.pattern?.rules ?? ['AB'];
    const sequenceCount = input.pattern?.sequenceCount ?? 5;
    const needed = Math.max(...rules.map(patternLetterCount));
    const wanted = rules.some((rule) => rule !== 'AB') ? 3 : 2;
    const active = (
      await this.assets.generationCandidates(user, searchTerms(input.prompt))
    )
      .filter((row) => row.status === 'ACTIVE')
      .map(toCandidate);
    const picked = pickPatternAssets(input.prompt, active, needed, wanted);
    // Seeded by the request itself so the same request previews the same sequences.
    const seed = createHash('sha256')
      .update(
        [input.prompt, rules.join(','), String(sequenceCount)]
          .concat(picked.map((asset) => asset.id))
          .join('|'),
      )
      .digest('hex');
    const content = patternContentSchema.parse(
      buildPatternContent({
        items: picked.map((asset, index) => ({
          id: `item-${index + 1}`,
          assetId: asset.id,
          label: asset.name.slice(0, 120),
        })),
        rules,
        sequenceCount,
        seed,
      }),
    );
    const current = await this.assets.generationAssets(
      user,
      picked.map((asset) => asset.id),
    );
    if (getGameContentAssetIssues(content, current).length)
      throw new ApiProblem('ASSETS_CHANGED');
    return {
      gameType: input.gameType,
      gameContent: content,
      generation: {
        requestId,
        model: 'deterministic',
        attempts: 0,
        reviewRequired: true,
        warnings: [] as string[],
        validatedAt: new Date().toISOString(),
      },
    };
  }

  private async generateTracked(
    userId: string,
    request: AiGenerationRequest,
    timeoutMs: number,
  ) {
    let output;
    const started = Date.now();
    try {
      output = await this.ai.generate(request, { timeoutMs });
    } catch (error) {
      await this.usage.record(
        userId,
        request,
        error instanceof AiClientError ? error.code : 'INTERNAL_ERROR',
        error instanceof AiClientError ? error.usage : undefined,
        undefined,
        Date.now() - started,
      );
      throw error;
    }
    await this.usage.record(
      userId,
      request,
      'OK',
      output.usage,
      output.model,
      Date.now() - started,
    );
    return output;
  }
}
