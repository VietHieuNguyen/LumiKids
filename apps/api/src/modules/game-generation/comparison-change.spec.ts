import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { CandidateAsset } from '@lumikids/ai-client';
import {
  comparisonChangeSchema,
  applyGameAction,
  createInitialState,
  gameInteractionSchema,
  currentVoiceInstruction,
} from '@lumikids/shared';
import type { GameInteraction } from '@lumikids/shared';
import {
  validateComparisonChange,
  prepareComparisonVoice,
} from './comparison-change-validation.js';
import {
  composeComparisonChange,
  isComparisonPickAsset,
} from './comparison-change-composition.js';
import {
  appendInteractions,
  replaySession,
} from '../gameplay/domain/session-replay.js';
import { computeSessionPerformance } from '../gameplay/domain/session-performance.js';
import { evaluateCriterion } from '../gameplay/domain/criterion-evaluation.js';
import {
  toEventData,
  toInteraction,
} from '../gameplay/infrastructure/prisma-play-session.repository.js';
import { GameGenerationService } from './game-generation.service.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';

const assetId = randomUUID(),
  basketId = randomUUID();
const candidates: CandidateAsset[] = [
  {
    id: assetId,
    name: 'Ô tô',
    objectType: 'CAR',
    tags: [],
    attributes: { aliases: ['ô tô', 'xe hơi'] },
  },
  { id: basketId, name: 'Giỏ', objectType: 'BASKET', tags: [], attributes: {} },
];
function fixture() {
  return comparisonChangeSchema.parse({
    schemaVersion: 1,
    gameType: 'QUANTITY_COMPARISON_CHANGE',
    instruction: 'Ba màn chơi',
    instructions: 'Hướng dẫn',
    items: [{ id: 'car', assetId }],
    basketAssetId: basketId,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
    questions: [
      {
        id: 'compare',
        mode: 'COMPARE',
        assetId,
        initialCount: 3,
        targetCount: 5,
        instruction: 'So sánh',
      },
      {
        id: 'add',
        mode: 'ADD',
        assetId,
        initialCount: 2,
        targetCount: 6,
        instruction: 'Thêm',
      },
      {
        id: 'remove',
        mode: 'REMOVE',
        assetId,
        initialCount: 7,
        targetCount: 0,
        instruction: 'Bớt',
      },
    ],
  });
}
describe('comparison/change', () => {
  it('validates all boundaries, round count, identities and rejects invented answer fields', () => {
    const c = fixture();
    for (const invalid of [-1, 11, 1.5])
      expect(
        comparisonChangeSchema.safeParse({
          ...c,
          questions: c.questions.map((q, i) =>
            i === 0 ? { ...q, initialCount: invalid } : q,
          ),
        }).success,
      ).toBe(false);
    for (const index of [1, 2])
      expect(
        comparisonChangeSchema.safeParse({
          ...c,
          questions: c.questions.map((q, i) =>
            i === index ? { ...q, targetCount: q.initialCount } : q,
          ),
        }).success,
      ).toBe(false);
    // Any order and repeated modes, as the teacher describes them, up to five rounds.
    const rounds = [...c.questions, c.questions[0], c.questions[1]].map(
      (q, i) => ({ ...q, id: `round-${i}` }),
    );
    expect(
      comparisonChangeSchema.safeParse({
        ...c,
        questions: [...c.questions].reverse(),
      }).success,
    ).toBe(true);
    expect(
      comparisonChangeSchema.safeParse({ ...c, questions: rounds }).success,
    ).toBe(true);
    expect(
      comparisonChangeSchema.safeParse({
        ...c,
        questions: [...rounds, { ...rounds[0], id: 'round-6' }],
      }).success,
    ).toBe(false);
    expect(
      comparisonChangeSchema.safeParse({ ...c, questions: [] }).success,
    ).toBe(false);
    expect(
      comparisonChangeSchema.safeParse({
        ...c,
        questions: c.questions.map((q) => ({ ...q, correctAnswer: 'GT' })),
      }).success,
    ).toBe(false);
    expect(validateComparisonChange(c, 'ô tô', candidates).errors).toEqual([]);
    expect(
      validateComparisonChange(
        { ...c, basketAssetId: assetId },
        'ô tô',
        candidates,
      ).errors,
    ).toContain('BASKET_ASSET_INVALID');
    expect(
      validateComparisonChange(c, 'ô tô', []).errors.length,
    ).toBeGreaterThan(0);
  });
  it.each([
    [0, 0, 'EQ'],
    [0, 10, 'LT'],
    [10, 0, 'GT'],
  ])('derives comparison %i versus %i from counts', (left, right, answer) => {
    const c = fixture();
    c.questions[0].initialCount = left as number;
    c.questions[0].targetCount = right as number;
    const result = applyGameAction(
      c,
      createInitialState(c),
      {
        actionType: 'COMPARE_QUANTITIES',
        sourceId: 'compare',
        targetId: answer as 'GT' | 'LT' | 'EQ',
      },
      { eventId: randomUUID(), timestamp: new Date().toISOString() },
    );
    expect(
      result.interaction &&
        'result' in result.interaction &&
        result.interaction.result,
    ).toBe('CORRECT');
    expect(
      result.state.gameType === 'QUANTITY_COMPARISON_CHANGE' &&
        result.state.solvedQuestionIds,
    ).toEqual(['compare']);
  });
  it('records only submitted answers, replays three rounds, detects forgery and keeps the assessment formula', () => {
    const c = fixture();
    let state = createInitialState(c);
    const events: GameInteraction[] = [];
    const submit = (action: Parameters<typeof applyGameAction>[2]) => {
      const r = applyGameAction(c, state, action, {
        eventId: randomUUID(),
        timestamp: new Date().toISOString(),
      });
      state = r.state;
      if (r.interaction) events.push(r.interaction);
      return r;
    };
    expect(
      submit({
        actionType: 'CONFIRM_QUANTITY_CHANGE',
        sourceId: 'add',
        count: 6,
      }).interaction,
    ).toBeNull();
    submit({
      actionType: 'COMPARE_QUANTITIES',
      sourceId: 'compare',
      targetId: 'GT',
    });
    submit({
      actionType: 'COMPARE_QUANTITIES',
      sourceId: 'compare',
      targetId: 'LT',
    });
    expect(
      submit({
        actionType: 'CONFIRM_QUANTITY_CHANGE',
        sourceId: 'add',
        count: 1,
      }).interaction,
    ).toBeNull();
    submit({
      actionType: 'CONFIRM_QUANTITY_CHANGE',
      sourceId: 'add',
      count: 9,
    });
    submit({
      actionType: 'CONFIRM_QUANTITY_CHANGE',
      sourceId: 'add',
      count: 6,
    });
    expect(
      submit({
        actionType: 'CONFIRM_QUANTITY_CHANGE',
        sourceId: 'remove',
        count: 8,
      }).interaction,
    ).toBeNull();
    submit({
      actionType: 'CONFIRM_QUANTITY_CHANGE',
      sourceId: 'remove',
      count: 0,
    });
    expect(state.completed).toBe(true);
    expect(events).toHaveLength(5);
    expect(replaySession(c, events)).toEqual(state);
    expect(
      appendInteractions({
        content: c,
        status: 'COMPLETED',
        existing: events,
        incoming: events,
      }).duplicates,
    ).toBe(5);
    expect(() =>
      appendInteractions({
        content: c,
        status: 'IN_PROGRESS',
        existing: events.slice(0, 3),
        incoming: [{ ...events[3], count: 7 } as GameInteraction],
      }),
    ).toThrow();
    const perf = computeSessionPerformance({
      content: c,
      events,
      criterionCode: '43',
      startedAt: new Date(),
      endedAt: new Date(),
    });
    expect(perf.totalItemCount).toBe(3);
    expect(perf.attemptCount).toBe(5);
    expect(perf.finalizedItemCount).toBe(3);
    expect(perf.criterionPerformance.hintCount).toBe(0);
    // Since 30/11/2026 a three-round game is valid evidence on its own (no 5-item minimum).
    expect(evaluateCriterion(perf)?.minimumItemsMet).toBe(true);
  });
  it('preserves the submitted zero count in database JSON and client round-trip', () => {
    const event = gameInteractionSchema.parse({
      schemaVersion: 1,
      eventId: randomUUID(),
      actionType: 'CONFIRM_QUANTITY_CHANGE',
      sourceId: 'remove',
      count: 0,
      result: 'CORRECT',
      timestamp: new Date().toISOString(),
      attemptIndex: 3,
    });
    const data = toEventData(randomUUID(), event);
    expect(data.actionData).toEqual({ sourceId: 'remove', count: 0 });
    expect(
      toInteraction({ ...data, receivedAt: new Date() } as Parameters<
        typeof toInteraction
      >[0]),
    ).toEqual(event);
  });
  it('replaces model prose with per-question instructions and never voices the arithmetic solution', () => {
    const c = prepareComparisonVoice(fixture(), candidates);
    expect(c.questions[0].instruction).toContain('Ô tô');
    expect(c.questions[1].instruction).toContain('hai');
    expect(c.questions[1].instruction).toContain('sáu');
    expect(c.questions[1].instruction).not.toContain('thêm bốn');
    expect(c.questions[2].instruction).toContain('không');
    expect(currentVoiceInstruction(c, 'add')).toBe(c.questions[1].instruction);
  });
  it('composes deterministically from picked rounds across concrete asset categories without calling the model', async () => {
    const apple = {
      id: randomUUID(),
      name: 'Quả táo đỏ',
      objectType: 'APPLE',
      tags: [],
      attributes: { category: 'FRUIT', variant: 'NORMAL' },
      status: 'ACTIVE' as const,
    };
    const pencil = {
      id: randomUUID(),
      name: 'Bút chì',
      objectType: 'PENCIL',
      tags: [],
      attributes: { category: 'SCHOOL_SUPPLY', variant: 'NORMAL' },
      status: 'ACTIVE' as const,
    };
    const shadowCat = {
      id: randomUUID(),
      name: 'Bóng con mèo',
      objectType: 'CAT',
      tags: [],
      attributes: { category: 'ANIMAL', variant: 'SHADOW' },
      status: 'ACTIVE' as const,
    };
    const envForest = {
      id: randomUUID(),
      name: 'Rừng cây',
      objectType: 'ENVIRONMENT_FOREST',
      tags: [],
      attributes: { category: 'ENVIRONMENT', variant: 'NORMAL' },
      status: 'ACTIVE' as const,
    };
    const basket = {
      id: basketId,
      name: 'Giỏ',
      objectType: 'BASKET',
      tags: [],
      attributes: { category: 'OBJECT' },
      status: 'ACTIVE' as const,
    };

    expect(isComparisonPickAsset(apple)).toBe(true);
    expect(isComparisonPickAsset(pencil)).toBe(true);
    expect(isComparisonPickAsset(shadowCat)).toBe(false);
    expect(isComparisonPickAsset(envForest)).toBe(false);
    expect(isComparisonPickAsset(basket)).toBe(false);

    const direct = composeComparisonChange(
      {
        questions: [
          { mode: 'COMPARE', assetId: apple.id, initialCount: 3, targetCount: 5 },
          { mode: 'ADD', assetId: pencil.id, initialCount: 2, targetCount: 6 },
          { mode: 'REMOVE', assetId: apple.id, initialCount: 7, targetCount: 0 },
        ],
      },
      [apple, pencil, shadowCat, envForest],
      basket,
    );
    expect(direct.items).toHaveLength(2);
    expect(direct.questions.map((q) => q.mode)).toEqual(['COMPARE', 'ADD', 'REMOVE']);
    expect(direct.questions[2].instruction).toContain('không');
    expect(() =>
      composeComparisonChange(
        { questions: [{ mode: 'COMPARE', assetId: shadowCat.id, initialCount: 1, targetCount: 2 }] },
        [shadowCat],
        basket,
      ),
    ).toThrow();

    const assets = {
      generationCategoryAssets: vi
        .fn()
        .mockResolvedValue([apple, pencil, shadowCat, envForest, basket]),
      generationCandidates: vi.fn().mockResolvedValue([basket]),
      generationAssets: vi.fn().mockResolvedValue([apple, pencil, basket]),
      generatedPreviewReadUrl: vi.fn().mockResolvedValue({
        url: 'http://media.example.test/img.png',
        expiresIn: 900,
        expiresAt: new Date(Date.now() + 900_000).toISOString(),
      }),
    };
    const ai = { generate: vi.fn() };
    const usage = { record: vi.fn() };
    const service = new GameGenerationService(
      assets as unknown as ConstructorParameters<
        typeof GameGenerationService
      >[0],
      {
        url: undefined,
        token: undefined,
        timeoutMs: 25000,
        requestDeadlineMs: 30000,
      },
      ai as unknown as ConstructorParameters<typeof GameGenerationService>[2],
      usage as unknown as ConstructorParameters<
        typeof GameGenerationService
      >[3],
      { childNamesOfTeacher: async () => [] },
    );
    const user = { ...adminFixture, permissions: ['GENERATE_GAME_CONTENT' as const] };
    const choices = await service.comparisonAssetChoices(user);
    expect(choices.map((c) => c.id)).toEqual([pencil.id, apple.id]);

    const result = await service.generate(user, {
      gameType: 'QUANTITY_COMPARISON_CHANGE',
      prompt: 'So sánh, thêm, bớt',
      comparisonChange: {
        questions: [
          { mode: 'COMPARE', assetId: apple.id, initialCount: 3, targetCount: 5 },
          { mode: 'ADD', assetId: pencil.id, initialCount: 2, targetCount: 6 },
          { mode: 'REMOVE', assetId: apple.id, initialCount: 7, targetCount: 0 },
        ],
      },
    });
    expect(ai.generate).not.toHaveBeenCalled();
    expect(result.generation).toMatchObject({
      model: 'deterministic',
      attempts: 0,
      reviewRequired: true,
    });
    expect(
      comparisonChangeSchema.parse(result.gameContent).questions[2].instruction,
    ).toContain('không');

    await expect(
      service.generate(user, {
        gameType: 'QUANTITY_COMPARISON_CHANGE',
        prompt: 'ô tô',
      }),
    ).rejects.toMatchObject({ publicCode: 'COMPARISON_QUESTION_INVALID' });
    expect(ai.generate).not.toHaveBeenCalled();
  });
});
