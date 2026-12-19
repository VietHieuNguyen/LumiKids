import { promptCases } from '../../../test/prompt-privacy.fixtures.js';
import { Logger } from '@nestjs/common';
import {
  AiClient,
  AiClientError,
  generateGameSchema,
  quantityRequestSchema,
} from '@lumikids/ai-client';
import type { CandidateAsset } from '@lumikids/ai-client';
import { patternContentSchema } from '@lumikids/shared';
import type { TimeSequenceContent } from '@lumikids/shared';
import { GameGenerationService } from './game-generation.service.js';
import { TokenUsageService } from '../token-usage/token-usage.service.js';
import { GameAssetService } from '../game-assets/game-asset.service.js';
import {
  concepts,
  requestedItemCount,
  searchTerms,
  selectCandidates,
  toCandidate,
} from './asset-selection.js';
import type { GenerationAssetRow } from './asset-selection.js';
import { validateGeneratedContent } from './game-validation.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';

const red = '61aa17ec-2380-4f39-9229-045322b692d7';
const blue = '1e819292-dae8-4eb3-a24c-9a60974203d2';
const candidate = (id = red, color = 'RED'): CandidateAsset => ({
  id,
  name: `Bóng ${color}`,
  objectType: 'BALL',
  tags: ['ball', color.toLowerCase()],
  attributes: { color },
});
const row = (id = red, color = 'RED'): GenerationAssetRow => ({
  ...candidate(id, color),
  status: 'ACTIVE',
});
const counting = () => ({
  schemaVersion: 1,
  gameType: 'COUNTING' as const,
  instruction: 'Đếm bóng',
  items: [{ id: 'ball-1', assetId: red }],
  choices: [
    { id: 'one', value: 1 },
    { id: 'two', value: 2 },
  ],
  correctChoiceId: 'one',
  completionRule: 'CORRECT_CHOICE',
});
const matching = () => ({
  schemaVersion: 1,
  gameType: 'MATCHING' as const,
  instruction: 'Ghép bóng',
  sourceItems: [{ id: 's1', assetId: red }],
  targetItems: [{ id: 't1', assetId: blue }],
  pairs: [{ sourceId: 's1', targetId: 't1' }],
  completionRule: 'ALL_PAIRS_CORRECT',
});
const classification = () => ({
  schemaVersion: 1,
  gameType: 'CLASSIFICATION' as const,
  instruction: 'Phân loại bóng',
  items: [
    { id: 'r1', assetId: red, correctGroupId: 'red' },
    { id: 'b1', assetId: blue, correctGroupId: 'blue' },
  ],
  groups: [
    { id: 'red', label: 'Đỏ' },
    { id: 'blue', label: 'Xanh dương' },
  ],
  completionRule: 'ALL_ITEMS_CLASSIFIED_CORRECTLY',
});

describe('Generation validation and metadata selection', () => {
  it('validates strict requests without asset injection', () => {
    for (const input of [
      { gameType: 'ALIEN', prompt: 'x' },
      { gameType: 'COUNTING', prompt: ' ' },
      { gameType: 'MATCHING', prompt: 'x'.repeat(2001) },
      { gameType: 'COUNTING', prompt: 'x', assetIds: [red] },
    ])
      expect(generateGameSchema.safeParse(input).success).toBe(false);
  });
  it('expands Vietnamese and still searches arbitrary metadata words', () => {
    expect(
      searchTerms(
        'Tạo trò chơi phân loại bóng đỏ và xanh dương hình tàu vũ trụ',
      ),
    ).toEqual(expect.arrayContaining(['ball', 'red', 'blue', 'tau', 'tru']));
    expect(concepts('Tìm đồ vật cho trẻ')).toEqual([]);
    expect(
      selectCandidates('Tàu vũ trụ', [
        { ...row(), name: 'Tàu vũ trụ', objectType: 'SPACECRAFT' },
      ]),
    ).toHaveLength(1);
  });
  it('does not expose object keys/URLs or nested arbitrary metadata', () => {
    expect(
      toCandidate({
        ...row(),
        attributes: {
          color: 'RED',
          secret: 'do not send',
          url: 'http://private',
          nested: { foo: 'x' },
        },
      }).attributes,
    ).toEqual({ color: 'RED' });
  });
  it('rejects inactive assets, missing types/colors and ambiguous xanh', () => {
    expect(() =>
      selectCandidates('Bóng đỏ', [{ ...row(), status: 'INACTIVE' }]),
    ).toThrow();
    expect(() => selectCandidates('Bóng đỏ và xanh dương', [row()])).toThrow();
    expect(() =>
      selectCandidates('Bóng xanh', [row(red, 'BLUE'), row(blue, 'GREEN')]),
    ).toThrow();
    expect(selectCandidates('Bóng xanh', [row(blue, 'BLUE')])).toHaveLength(1);
  });
  it('caps candidates and keeps color diversity', () => {
    const rows = Array.from({ length: 80 }, (_, i) => ({
      ...row(),
      id: `${String(i).padStart(8, '0')}-2380-4f39-9229-045322b692d7`,
    }));
    const selected = selectCandidates('Bóng đỏ và xanh dương', [
      ...rows,
      row(blue, 'BLUE'),
    ]);
    expect(selected).toHaveLength(40);
    expect(selected.some((asset) => asset.id === blue)).toBe(true);
  });
  it('counts repeated instances of the same asset and rejects incorrect COUNTING answers', () => {
    const value = counting();
    expect(
      validateGeneratedContent(value, 'COUNTING', 'Đếm 1 quả bóng', [
        candidate(),
      ]).errors,
    ).toEqual([]);
    expect(
      validateGeneratedContent(
        { ...value, correctChoiceId: 'two' },
        'COUNTING',
        'Đếm bóng',
        [candidate()],
      ).errors,
    ).toContain('GAME_SCHEMA_INVALID');
    expect(
      validateGeneratedContent(value, 'COUNTING', 'Đếm 4 quả bóng', [
        candidate(),
      ]).errors,
    ).toContain('REQUESTED_ITEM_COUNT_MISMATCH');
    expect(requestedItemCount('6 quả bóng gồm 3 quả đỏ và 3 quả xanh')).toBe(6);
    expect(requestedItemCount('3 quả đỏ và 3 quả xanh')).toBe(6);
  });
  it('rejects unsupported versions, game type mismatch and unlisted asset IDs', () => {
    expect(
      validateGeneratedContent(
        { ...counting(), schemaVersion: 2 },
        'COUNTING',
        'Bóng',
        [candidate()],
      ).errors,
    ).toContain('GAME_SCHEMA_INVALID');
    expect(
      validateGeneratedContent(counting(), 'MATCHING', 'Bóng', [candidate()])
        .errors,
    ).toContain('GAME_TYPE_MISMATCH');
    expect(
      validateGeneratedContent(counting(), 'COUNTING', 'Bóng', []).errors,
    ).toContain('ASSET_NOT_WHITELISTED');
  });
  it('validates MATCHING coverage and checks trusted matching keys', () => {
    const candidates = [candidate(), candidate(blue, 'BLUE')].map((asset) => ({
      ...asset,
      attributes: { matchKey: 'cat' },
    }));
    expect(
      validateGeneratedContent(matching(), 'MATCHING', 'Ghép bóng', candidates)
        .errors,
    ).toEqual([]);
    candidates[1].attributes.matchKey = 'dog';
    expect(
      validateGeneratedContent(matching(), 'MATCHING', 'Ghép bóng', candidates)
        .errors,
    ).toContain('MATCHING_METADATA_CONTRADICTION');
    expect(
      validateGeneratedContent(
        { ...matching(), pairs: [{ sourceId: 'missing', targetId: 't1' }] },
        'MATCHING',
        'Ghép bóng',
        candidates,
      ).errors,
    ).toContain('GAME_SCHEMA_INVALID');
  });
  it('distinguishes animal silhouettes from balls and accepts typed shadow assets', () => {
    const prompt = 'Ghép con mèo với hình bóng của nó';
    const rows = [
      {
        ...row(),
        objectType: 'CAT',
        name: 'Mèo',
        attributes: { animalType: 'CAT', matchKey: 'cat', variant: 'NORMAL' },
      },
      {
        ...row(blue),
        objectType: 'CAT_SHADOW',
        name: 'Hình bóng mèo',
        attributes: { animalType: 'CAT', matchKey: 'cat', variant: 'SHADOW' },
      },
    ];
    const candidates = selectCandidates(prompt, rows);
    expect(candidates).toHaveLength(2);
    expect(concepts(prompt)).not.toContain('BALL');
    expect(
      validateGeneratedContent(matching(), 'MATCHING', prompt, candidates)
        .errors,
    ).toEqual([]);
  });
  it('accepts six instances from two images and rejects wrong color counts', () => {
    const value = classification();
    value.items = Array.from({ length: 6 }, (_, index) => ({
      id: `ball-${index}`,
      assetId: index < 3 ? red : blue,
      correctGroupId: index < 3 ? 'red' : 'blue',
    }));
    const candidates = [candidate(), candidate(blue, 'BLUE')];
    const prompt =
      'Phân loại 6 quả bóng gồm 3 quả đỏ và 3 quả xanh dương vào hai nhóm';
    expect(
      validateGeneratedContent(value, 'CLASSIFICATION', prompt, candidates)
        .errors,
    ).toEqual([]);
    value.items[2] = { id: 'ball-2', assetId: blue, correctGroupId: 'blue' };
    expect(
      validateGeneratedContent(value, 'CLASSIFICATION', prompt, candidates)
        .errors,
    ).toContain('REQUESTED_COLOR_COUNT_MISMATCH');
    expect(
      validateGeneratedContent(
        value,
        'CLASSIFICATION',
        'Chia bóng vào ba nhóm',
        candidates,
      ).errors,
    ).toContain('REQUESTED_GROUP_COUNT_MISMATCH');
  });
  it('validates CLASSIFICATION group references, duplicate IDs and metadata contradictions', () => {
    const value = classification();
    const candidates = [candidate(), candidate(blue, 'BLUE')];
    expect(
      validateGeneratedContent(
        value,
        'CLASSIFICATION',
        'Phân loại bóng',
        candidates,
      ).errors,
    ).toEqual([]);
    value.items[0].correctGroupId = 'blue';
    value.items[1].correctGroupId = 'red';
    expect(
      validateGeneratedContent(
        value,
        'CLASSIFICATION',
        'Phân loại bóng',
        candidates,
      ).errors,
    ).toContain('CLASSIFICATION_METADATA_CONTRADICTION');
    expect(
      validateGeneratedContent(
        { ...value, items: [{ ...value.items[0], correctGroupId: 'absent' }] },
        'CLASSIFICATION',
        'Bóng',
        candidates,
      ).errors,
    ).toContain('GAME_SCHEMA_INVALID');
    expect(
      validateGeneratedContent(
        { ...value, items: [value.items[0], value.items[0]] },
        'CLASSIFICATION',
        'Bóng',
        candidates,
      ).errors,
    ).toContain('GAME_SCHEMA_INVALID');
  });
  it('reports missing semantic evidence instead of declaring answers verified', () => {
    const result = validateGeneratedContent(
      matching(),
      'MATCHING',
      'Ghép bóng',
      [candidate(), candidate(blue)],
    );
    expect(result.warnings).toContain('MATCHING_SEMANTICS_NOT_VERIFIABLE');
    expect(result.warnings).toContain('ADULT_REVIEW_REQUIRED');
  });
});

describe('GameGenerationService (no DB, storage or Gemini calls)', () => {
  const names = { childNamesOfTeacher: vi.fn(async () => ['Nguyễn Minh An']) };
  const tracked = { record: vi.fn() };
  const assets = { generationCandidates: vi.fn(), generationAssets: vi.fn() };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  const config = {
    url: 'http://ai.example.test',
    token: 'x'.repeat(32),
    timeoutMs: 25000,
    requestDeadlineMs: 30000,
  };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCandidates.mockResolvedValue([row()]);
    assets.generationAssets.mockResolvedValue([row()]);
    ai.generate.mockImplementation(async (input) => ({
      requestId: input.requestId,
      gameContent: counting(),
      model: 'fixture',
    }));
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      config,
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      names,
    );
  });
  afterEach(() => vi.restoreAllMocks());
  it.each(promptCases)('filters game prompt %s', async (raw, expected) => {
    await service.generate(user, { gameType: 'COUNTING', prompt: 'Đếm bóng ' + raw });
    expect(ai.generate.mock.calls[0][0].prompt).toBe('Đếm bóng ' + expected);
  });

  it('filters the prompt before both AI attempts and usage tracking', async () => {
    ai.generate.mockResolvedValueOnce({ gameContent: {}, model: 'fixture' });
    const prompt = 'Đếm bóng Nguyễn  Minh An 0912.345.678 an@example.test'.normalize('NFD');
    await service.generate(user, { gameType: 'COUNTING', prompt });
    expect(ai.generate).toHaveBeenCalledTimes(2);
    for (const [request] of ai.generate.mock.calls)
      expect(request.prompt).toBe('Đếm bóng bé [đã ẩn] [đã ẩn]');
    expect(names.childNamesOfTeacher).toHaveBeenCalledWith(user.userId);
    expect(names.childNamesOfTeacher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(tracked.record.mock.calls)).not.toContain('example.test');
  });
  it('does not send a prompt when the roster is unavailable', async () => {
    names.childNamesOfTeacher.mockRejectedValueOnce(new Error('offline'));
    await expect(service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' })).rejects.toThrow();
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('logs safe provider status/category in the Nest summary', async () => {
    const logs = vi.spyOn(Logger.prototype, 'log');
    ai.generate.mockRejectedValue(
      new AiClientError('AI_PROVIDER_CONFIG_ERROR', false, {
        providerStatus: 404,
        category: 'MODEL_OR_ENDPOINT_UNAVAILABLE',
      }),
    );
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'AI_PROVIDER_CONFIG_ERROR' });
    expect(logs).toHaveBeenCalledWith(
      expect.stringContaining('"category":"MODEL_OR_ENDPOINT_UNAVAILABLE"'),
    );
    expect(logs).toHaveBeenCalledWith(
      expect.stringContaining('"providerStatus":404'),
    );
  });
  it('returns a validated draft and uses metadata-only service integration', async () => {
    const result = await service.generate(user, {
      gameType: 'COUNTING',
      prompt: 'Đếm bóng đỏ',
    });
    expect(result.generation).toMatchObject({
      attempts: 1,
      reviewRequired: true,
    });
    expect(assets.generationAssets).toHaveBeenCalledWith(user, [red]);
    expect(ai.generate.mock.calls[0][0].candidates).toEqual([candidate()]);
  });
  it('retrieves LION for a Vietnamese prompt and reuses one image for five items', async () => {
    const lion = {
      ...row(),
      name: 'LION',
      objectType: 'LION',
      tags: ['lion', 'animal', 'land'],
      attributes: { habitat: 'LAND', category: 'ANIMAL' },
    };
    assets.generationCandidates.mockResolvedValue([lion]);
    assets.generationAssets.mockResolvedValue([lion]);
    ai.generate.mockImplementation(async (input) => ({
      requestId: input.requestId,
      gameContent: {
        ...counting(),
        instruction: 'Có bao nhiêu con sư tử?',
        items: Array.from({ length: 5 }, (_, index) => ({
          id: `lion-${index + 1}`,
          assetId: red,
        })),
        choices: [
          { id: 'four', value: 4 },
          { id: 'five', value: 5 },
          { id: 'six', value: 6 },
        ],
        correctChoiceId: 'five',
      },
      model: 'fixture',
    }));
    const result = await service.generate(user, {
      gameType: 'COUNTING',
      prompt:
        'Tạo trò chơi đếm 5 con sư tử, cho trẻ chọn đáp án đúng từ 3 lựa chọn.',
    });
    expect(assets.generationCandidates).toHaveBeenCalledWith(
      user,
      expect.arrayContaining(['lion']),
    );
    expect(ai.generate).toHaveBeenCalledTimes(1);
    expect(ai.generate.mock.calls[0][0].candidates).toEqual([
      toCandidate(lion),
    ]);
    expect(result.gameContent.gameType).toBe('COUNTING');
    if (result.gameContent.gameType === 'COUNTING') {
      expect(result.gameContent.items).toHaveLength(5);
      expect(
        new Set(result.gameContent.items.map((item) => item.assetId)),
      ).toEqual(new Set([red]));
    }
    expect(assets.generationAssets).toHaveBeenCalledWith(user, [red]);
  });
  it('rejects another animal tagged counting before calling AI for a lion request', async () => {
    assets.generationCandidates.mockResolvedValue([
      {
        ...row(),
        name: 'PIG',
        objectType: 'PIG',
        tags: ['pig', 'counting'],
      },
    ]);
    await expect(
      service.generate(user, {
        gameType: 'COUNTING',
        prompt: 'Tạo trò chơi đếm 5 con sư tử.',
      }),
    ).rejects.toMatchObject({ publicCode: 'ASSETS_INSUFFICIENT' });
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('checks permission/configuration before any AI call', async () => {
    await expect(
      service.generate(
        { ...user, permissions: [] },
        { gameType: 'COUNTING', prompt: 'Bóng' },
      ),
    ).rejects.toThrow();
    const unconfigured = new GameGenerationService(
      assets as unknown as GameAssetService,
      { ...config, url: undefined },
      ai as unknown as AiClient,
      { record: vi.fn().mockResolvedValue({}) } as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
    await expect(
      unconfigured.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'AI_NOT_CONFIGURED' });
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('fails before calling AI when assets are insufficient', async () => {
    assets.generationCandidates.mockResolvedValue([]);
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'ASSETS_INSUFFICIENT' });
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('retries invalid generation exactly once with sanitized codes', async () => {
    ai.generate.mockResolvedValueOnce({
      gameContent: { secret: 'bad' },
      model: 'fixture',
    });
    const result = await service.generate(user, {
      gameType: 'COUNTING',
      prompt: 'Bóng',
    });
    expect(result.generation.attempts).toBe(2);
    expect(tracked.record).toHaveBeenCalledTimes(2);
    expect(tracked.record.mock.calls.map((c) => c[1].attempt)).toEqual([1, 2]);
    expect(tracked.record.mock.calls[0][0]).toBe(user.userId);
    expect(ai.generate.mock.calls[1][0].validationErrors).toEqual([
      'GAME_SCHEMA_INVALID',
    ]);
  });
  it('records provider token metadata even when generated output is rejected', async () => {
    const usage = {
      inputTokens: 100,
      outputTokens: 20,
      thoughtTokens: 5,
      cachedTokens: 10,
      totalTokens: 125,
    };
    ai.generate.mockRejectedValue(
      new AiClientError('AI_OUTPUT_INVALID', true, undefined, usage),
    );
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toBeDefined();
    expect(tracked.record).toHaveBeenCalledTimes(2);
    expect(tracked.record.mock.calls[0][3]).toEqual(usage);
  });
  it('bounds repeated invalid outputs and leaves no stale in-flight lock', async () => {
    ai.generate.mockResolvedValue({ gameContent: {}, model: 'fixture' });
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'AI_OUTPUT_INVALID' });
    expect(ai.generate).toHaveBeenCalledTimes(2);
    ai.generate.mockResolvedValue({
      gameContent: counting(),
      model: 'fixture',
    });
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).resolves.toBeDefined();
  });
  it.each([
    'AI_PROVIDER_AUTH_ERROR',
    'AI_QUOTA_EXCEEDED',
    'AI_NOT_CONFIGURED',
  ] as const)('does not retry %s', async (code) => {
    ai.generate.mockRejectedValue(new AiClientError(code, false));
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: code });
    expect(ai.generate).toHaveBeenCalledTimes(1);
  });
  it.each(['AI_TIMEOUT', 'AI_SERVICE_UNAVAILABLE'] as const)(
    'bounds retries for %s',
    async (code) => {
      ai.generate.mockRejectedValue(new AiClientError(code, true));
      await expect(
        service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
      ).rejects.toMatchObject({ publicCode: code });
      expect(ai.generate).toHaveBeenCalledTimes(2);
    },
  );
  it('rechecks ACTIVE after generation and never returns a deactivated asset', async () => {
    assets.generationAssets.mockResolvedValue([
      { ...row(), status: 'INACTIVE' },
    ]);
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
    expect(ai.generate).toHaveBeenCalledTimes(1);
  });
  it('rejects changed metadata and deleted referenced assets', async () => {
    assets.generationAssets.mockResolvedValue([]);
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
    assets.generationAssets.mockResolvedValue([row(red, 'BLUE')]);
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng đỏ' }),
    ).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
  });
  it('does not overlap requests for one account and releases the lock on failure', async () => {
    let finish: (value: unknown) => void = () => undefined;
    ai.generate.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const first = service.generate(user, {
      gameType: 'COUNTING',
      prompt: 'Bóng',
    });
    await vi.waitFor(() => expect(ai.generate).toHaveBeenCalledTimes(1));
    await expect(
      service.generate(user, { gameType: 'COUNTING', prompt: 'Bóng' }),
    ).rejects.toMatchObject({ publicCode: 'GENERATION_BUSY' });
    finish({ gameContent: counting(), model: 'fixture' });
    await expect(first).resolves.toBeDefined();
  });
});

describe('PATTERN generation (no model call)', () => {
  const tracked = { record: vi.fn() };
  const assets = { generationCandidates: vi.fn(), generationAssets: vi.fn() };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  const animalRow = (id: string, objectType: string, aliases: string[]): GenerationAssetRow => ({
    id,
    name: aliases[0],
    objectType,
    tags: [],
    attributes: { category: 'ANIMAL', aliases, assetSet: 'LUMI_PASTEL_01' },
    status: 'ACTIVE',
  });
  const rows = [
    animalRow('9c0c1f0e-0000-4000-8000-000000000001', 'RABBIT', ['thỏ']),
    animalRow('9c0c1f0e-0000-4000-8000-000000000002', 'CHICK', ['gà con']),
    animalRow('9c0c1f0e-0000-4000-8000-000000000003', 'PIG', ['heo']),
  ];
  const request = {
    gameType: 'PATTERN' as const,
    prompt: 'dãy thỏ và gà con',
    pattern: { rules: ['AB' as const], sequenceCount: 5 },
  };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCandidates.mockResolvedValue(rows);
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      rows.filter((asset) => ids.includes(asset.id)),
    );
    // No AI configuration needed: PATTERN never reaches the AI service.
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { url: '', token: '', timeoutMs: 25000, requestDeadlineMs: 30000 },
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('composes valid content without calling the model or recording tokens', async () => {
    const result = await service.generate(user, request);
    expect(ai.generate).not.toHaveBeenCalled();
    expect(tracked.record).not.toHaveBeenCalled();
    expect(patternContentSchema.safeParse(result.gameContent).success).toBe(true);
    expect(result.generation).toMatchObject({ model: 'deterministic', attempts: 0, reviewRequired: true });
    const content = patternContentSchema.parse(result.gameContent);
    expect(content.sequences).toHaveLength(5);
    expect(content.items.map((item) => item.assetId)).toEqual([rows[0].id, rows[1].id]);
  });
  it('returns the same content for the same request', async () => {
    const first = await service.generate(user, request);
    const second = await service.generate(user, request);
    expect(second.gameContent).toEqual(first.gameContent);
  });
  it('rejects pictures that became inactive before returning', async () => {
    assets.generationAssets.mockResolvedValue([{ ...rows[0], status: 'INACTIVE' }, rows[1]]);
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
  });
  it('accepts the pattern option only for PATTERN requests', () => {
    expect(generateGameSchema.safeParse(request).success).toBe(true);
    expect(
      generateGameSchema.safeParse({ ...request, gameType: 'COUNTING' }).success,
    ).toBe(false);
    expect(
      generateGameSchema.safeParse({ ...request, pattern: { rules: [], sequenceCount: 5 } }).success,
    ).toBe(false);
  });
});

describe('NON_STANDARD_MEASUREMENT picture choices', () => {
  const tracked = { record: vi.fn() };
  const assets = {
    generationCandidates: vi.fn(),
    generationAssets: vi.fn(),
    generatedPreviewReadUrl: vi.fn(),
  };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  const measureRow = (n: number, objectType: string, role: string, status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE'): GenerationAssetRow => ({
    id: `7c0c1f0e-0000-4000-8000-00000000000${n}`,
    name: objectType.toLowerCase(),
    objectType,
    tags: [],
    attributes: { measurementRoles: [role], variant: 'NORMAL', visualBounds: { left: 0, top: 0, right: 1, bottom: 1 } },
    status,
  });
  const unit = measureRow(1, 'MEASUREMENT_UNIT', 'MEASUREMENT_UNIT');
  const truck = measureRow(2, 'TRUCK', 'MEASURE_HORIZONTAL');
  const tree = measureRow(3, 'TREE', 'MEASURE_VERTICAL');
  const jar = measureRow(4, 'WATER_JAR', 'CAPACITY_CONTAINER');
  const cup = measureRow(5, 'CUP', 'CAPACITY_CUP');
  // Not returned by the search (e.g. past its row cap) but chosen by the adult.
  const pencil = measureRow(6, 'PENCIL', 'MEASURE_HORIZONTAL');
  const signed = { url: 'https://media.example.test/x', expiresIn: 900, expiresAt: '2999-01-01T00:00:00.000Z', visualBounds: null };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCandidates.mockResolvedValue([unit, truck, tree, jar, cup]);
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      [unit, truck, tree, jar, cup, pencil].filter((asset) => ids.includes(asset.id)),
    );
    assets.generatedPreviewReadUrl.mockResolvedValue(signed);
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { url: '', token: '', timeoutMs: 25000, requestDeadlineMs: 30000 },
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('lists pictures per stage with an image and only id/name/objectType', async () => {
    const choices = await service.measurementAssetChoices(user);
    expect(choices).toEqual({
      HORIZONTAL_LENGTH: [{ id: truck.id, name: 'truck', objectType: 'TRUCK', image: signed }],
      VERTICAL_HEIGHT: [{ id: tree.id, name: 'tree', objectType: 'TREE', image: signed }],
      CAPACITY: [{ id: jar.id, name: 'water_jar', objectType: 'WATER_JAR', image: signed }],
    });
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('keeps a picture whose URL cannot be signed, without an image', async () => {
    assets.generatedPreviewReadUrl.mockRejectedValue(new Error('storage down'));
    const choices = await service.measurementAssetChoices(user);
    expect(choices.HORIZONTAL_LENGTH).toEqual([{ id: truck.id, name: 'truck', objectType: 'TRUCK', image: null }]);
  });
  it('requires the generation permission', async () => {
    await expect(service.measurementAssetChoices({ ...user, permissions: [] })).rejects.toThrow();
    expect(assets.generationCandidates).not.toHaveBeenCalled();
  });
  it('builds the game from the chosen picture, even one the search did not return', async () => {
    const result = await service.generate(user, {
      gameType: 'NON_STANDARD_MEASUREMENT',
      prompt: 'Đo lường',
      measurement: { stages: ['HORIZONTAL_LENGTH'], difficulty: 'EASY', stageAssets: { HORIZONTAL_LENGTH: pencil.id } },
    });
    expect(result.gameContent).toMatchObject({ stages: [{ objectAssetId: pencil.id }] });
    expect(ai.generate).not.toHaveBeenCalled();
  });
  it('rejects a chosen picture that is inactive', async () => {
    assets.generationAssets.mockResolvedValue([{ ...pencil, status: 'INACTIVE' }]);
    await expect(
      service.generate(user, {
        gameType: 'NON_STANDARD_MEASUREMENT',
        prompt: 'Đo lường',
        measurement: { stages: ['HORIZONTAL_LENGTH'], difficulty: 'EASY', stageAssets: { HORIZONTAL_LENGTH: pencil.id } },
      }),
    ).rejects.toMatchObject({ publicCode: 'MEASUREMENT_ASSET_NOT_ALLOWED' });
  });
});

describe('SHAPE_RECOGNITION generation (deterministic, no AI)', () => {
  const tracked = { record: vi.fn() };
  const assets = { generationCandidates: vi.fn(), generationAssets: vi.fn(), generatedPreviewReadUrl: vi.fn() };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  let n = 0;
  const shapeRow = (
    objectType: string,
    shape: string,
    dimension: '2D' | '3D',
    aliases: string[],
    category = 'OBJECT',
  ): GenerationAssetRow => ({
    id: `5c0c1f0e-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    name: aliases[0],
    objectType,
    tags: [],
    attributes: { category, shape, shapeDimension: dimension, shapeFidelity: 'EXACT', aliases, variant: 'NORMAL' },
    status: 'ACTIVE',
  });
  const rows = [
    shapeRow('SHAPE', 'CIRCLE', '2D', ['hình tròn'], 'SHAPE'),
    shapeRow('SHAPE', 'SQUARE', '2D', ['hình vuông'], 'SHAPE'),
    shapeRow('SHAPE', 'TRIANGLE', '2D', ['hình tam giác'], 'SHAPE'),
    shapeRow('SPHERE', 'SPHERE', '3D', ['khối cầu'], 'SHAPE'),
    shapeRow('CUBE', 'CUBE', '3D', ['khối lập phương'], 'SHAPE'),
    shapeRow('CYLINDER', 'CYLINDER', '3D', ['khối trụ'], 'SHAPE'),
    shapeRow('WALL_CLOCK', 'CIRCLE', '2D', ['đồng hồ']),
    shapeRow('WINDOW', 'SQUARE', '2D', ['cửa sổ']),
    shapeRow('SOCCER_BALL', 'SPHERE', '3D', ['quả bóng']),
  ];
  const [clock, window, ball] = rows.slice(6);
  const request = {
    gameType: 'SHAPE_RECOGNITION' as const,
    prompt: 'Nhận biết hình',
    shapeRecognition: {
      mode: 'MIXED' as const,
      objectAssetIds: [clock.id, ball.id],
    },
  };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCandidates.mockResolvedValue(rows);
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      rows.filter((row) => ids.includes(row.id)),
    );
    assets.generatedPreviewReadUrl.mockImplementation(async (_user, id: string) => ({
      assetId: id,
      url: `https://cdn.example.test/${id}.png`,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }));
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { url: 'http://ai.test', token: 'x'.repeat(32), timeoutMs: 25000, requestDeadlineMs: 30000 },
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('builds a MIXED game deterministically from picked library objects without calling AI', async () => {
    const result = await service.generate(user, request);
    expect(ai.generate).not.toHaveBeenCalled();
    expect(result.gameContent).toMatchObject({ gameType: 'SHAPE_RECOGNITION', mode: 'MIXED' });
    expect(result.gameContent).not.toHaveProperty('difficulty');
    expect(result.generation).toMatchObject({
      model: 'deterministic',
      attempts: 0,
      reviewRequired: true,
      warnings: [],
    });
  });

  it('lists only everyday shape-enriched objects for the teacher picker', async () => {
    const choices = await service.shapeAssetChoices(user);
    expect(choices.map((item) => item.id).sort()).toEqual([clock.id, window.id, ball.id].sort());
    expect(choices.find((item) => item.id === clock.id)).toMatchObject({
      shape: 'CIRCLE',
      questionMode: 'FLAT_SHAPE',
      fidelity: 'EXACT',
    });
    expect(choices.find((item) => item.id === ball.id)).toMatchObject({
      shape: 'SPHERE',
      questionMode: 'SOLID_SHAPE',
      fidelity: 'EXACT',
    });
  });

  it('rejects missing or mode-mismatched picks with SHAPE_PICK_INVALID without calling AI', async () => {
    await expect(
      service.generate(user, { gameType: 'SHAPE_RECOGNITION', prompt: 'Nhận biết hình' }),
    ).rejects.toMatchObject({ publicCode: 'SHAPE_PICK_INVALID' });
    await expect(
      service.generate(user, {
        gameType: 'SHAPE_RECOGNITION',
        prompt: 'Nhận biết hình',
        shapeRecognition: { mode: 'FLAT_SHAPE', objectAssetIds: [clock.id, ball.id] },
      }),
    ).rejects.toMatchObject({ publicCode: 'SHAPE_PICK_INVALID' });
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('refuses when the library has no shape pictures', async () => {
    assets.generationCandidates.mockResolvedValue([]);
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'SHAPE_ASSETS_INSUFFICIENT' });
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('rejects a game whose pictures changed before verification', async () => {
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      rows.filter((row) => ids.includes(row.id)).map((row) =>
        row.id === clock.id ? { ...row, attributes: { ...(row.attributes as Record<string, unknown>), shape: 'SQUARE' } } : row,
      ),
    );
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
  });

  it('validates shapeRecognition picker options and rejects legacy difficulty before preview', () => {
    expect(quantityRequestSchema.safeParse(request).success).toBe(true);
    expect(
      quantityRequestSchema.safeParse({
        gameType: 'SHAPE_RECOGNITION',
        prompt: 'Nhận biết hình',
        shapeRecognition: { difficulty: 'HARD' },
      }).success,
    ).toBe(false);
    expect(
      quantityRequestSchema.safeParse({
        gameType: 'COUNTING',
        prompt: 'Đếm số lượng',
        shapeRecognition: request.shapeRecognition,
      }).success,
    ).toBe(false);
  });
});

describe('TIME_SEQUENCE generation (deterministic stages, no AI)', () => {
  const tracked = { record: vi.fn() };
  const assets = { generationCandidates: vi.fn(), generationAssets: vi.fn(), generatedPreviewReadUrl: vi.fn() };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  let n = 0;
  const activityRow = (objectType: string, aliases: string[], category = 'DAILY_ACTIVITY'): GenerationAssetRow => ({
    id: `7e0c1f0e-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    name: aliases[0],
    objectType,
    tags: ['daily timeline'],
    attributes: { category, aliases, variant: 'NORMAL', assetSet: 'DAILY_ROUTINE_01' },
    status: 'ACTIVE',
  });
  const rows = [
    activityRow('WATER_PLANTS', ['bé tưới cây', 'tưới cây']),
    activityRow('READ_BOOK', ['bé đọc sách', 'đọc sách']),
    activityRow('PLAY_SOCCER', ['bé đá bóng', 'đá bóng']),
    activityRow('DRAW_PICTURE', ['bé vẽ tranh', 'vẽ tranh']),
    activityRow('MANGO', ['quả xoài'], 'FRUIT'),
  ];
  const [water, read, soccer] = rows;
  const request = {
    gameType: 'TIME_SEQUENCE' as const,
    prompt: 'Thứ tự thời gian',
    timeSequence: {
      stages: [
        { mode: 'WEEK_TRAIN' as const, missingDays: ['WEDNESDAY' as const, 'FRIDAY' as const], cardCount: 5 },
        { mode: 'DAILY_TIMELINE' as const, activities: { YESTERDAY: water.id, TODAY: read.id, TOMORROW: soccer.id } },
      ],
    },
  };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCandidates.mockResolvedValue(rows);
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      rows.filter((row) => ids.includes(row.id)),
    );
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { url: '', token: '', timeoutMs: 25000, requestDeadlineMs: 30000 },
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('builds WEEK_TRAIN and DAILY_TIMELINE stages deterministically without AI or Gemini config', async () => {
    const result = await service.generate(user, request);
    expect(ai.generate).not.toHaveBeenCalled();
    expect(result.gameContent).toMatchObject({ gameType: 'TIME_SEQUENCE' });
    expect(result.gameContent).not.toHaveProperty('difficulty');
    const content = result.gameContent as TimeSequenceContent;
    expect(content.stages.map((stage) => stage.mode)).toEqual(['WEEK_TRAIN', 'DAILY_TIMELINE']);
    expect(content.stages[0]).toMatchObject({ missingDays: ['WEDNESDAY', 'FRIDAY'] });
    expect(result.generation).toMatchObject({ model: 'deterministic', attempts: 0, warnings: [] });
  });

  it('builds WEEK_TRAIN-only games even when the library has no activity pictures', async () => {
    assets.generationCandidates.mockResolvedValue([]);
    const result = await service.generate(user, {
      gameType: 'TIME_SEQUENCE',
      prompt: 'Thứ tự thời gian',
      timeSequence: { stages: [{ mode: 'WEEK_TRAIN', missingDays: ['TUESDAY', 'SUNDAY'], cardCount: 4 }] },
    });
    expect(ai.generate).not.toHaveBeenCalled();
    expect(result.generation).toMatchObject({ model: 'deterministic', attempts: 0 });
    expect((result.gameContent as TimeSequenceContent).stages[0]).toMatchObject({ missingDays: ['TUESDAY', 'SUNDAY'] });
  });

  it('refuses DAILY_TIMELINE stages when the library has fewer than three activity pictures', async () => {
    assets.generationCandidates.mockResolvedValue(rows.slice(0, 2));
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'TIME_SEQUENCE_ASSETS_INSUFFICIENT' });
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('rejects missing stages or a picture that is not an activity without calling AI', async () => {
    await expect(
      service.generate(user, { gameType: 'TIME_SEQUENCE', prompt: 'Thứ tự thời gian' }),
    ).rejects.toMatchObject({ publicCode: 'TIME_SEQUENCE_STAGES_INVALID' });
    await expect(
      service.generate(user, {
        gameType: 'TIME_SEQUENCE',
        prompt: 'Thứ tự thời gian',
        timeSequence: { stages: [{ mode: 'DAILY_TIMELINE', activities: { YESTERDAY: rows[4].id, TODAY: read.id, TOMORROW: soccer.id } }] },
      }),
    ).rejects.toMatchObject({ publicCode: 'TIME_SEQUENCE_STAGES_INVALID' });
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('rejects a game whose activity pictures were switched off before verification', async () => {
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      rows.filter((row) => ids.includes(row.id)).map((row) => (row.id === read.id ? { ...row, status: 'INACTIVE' } : row)),
    );
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
  });

  it('validates required timeSequence stages in quantityRequestSchema', () => {
    expect(quantityRequestSchema.safeParse(request).success).toBe(true);
    expect(quantityRequestSchema.safeParse({ gameType: 'TIME_SEQUENCE', prompt: 'Thứ tự thời gian' }).success).toBe(false);
    expect(quantityRequestSchema.safeParse({ gameType: 'COUNTING', prompt: 'Đếm', timeSequence: request.timeSequence }).success).toBe(false);
  });

  it('lists the activity pictures an adult may choose, each with its spoken phrase', async () => {
    assets.generatedPreviewReadUrl.mockResolvedValue({ url: 'signed', expiresAt: 'x' });
    const choices = await service.timeSequenceAssetChoices(user);
    expect(choices.map((choice) => choice.objectType).sort()).toEqual(['DRAW_PICTURE', 'PLAY_SOCCER', 'READ_BOOK', 'WATER_PLANTS']);
    expect(choices.find((choice) => choice.objectType === 'WATER_PLANTS')).toMatchObject({ phrase: 'bé tưới cây', image: { url: 'signed' } });
  });
});

describe('MATCHING generation (deterministic shadow pairing, no AI)', () => {
  const tracked = { record: vi.fn() };
  const assets = {
    generationCategoryAssets: vi.fn(),
    generationAssets: vi.fn(),
    generatedPreviewReadUrl: vi.fn(),
  };
  const ai = { generate: vi.fn() };
  const user = {
    ...adminFixture,
    permissions: ['GENERATE_GAME_CONTENT' as const],
  };
  let n = 0;
  const row = (
    name: string,
    objectType: string,
    variant: 'NORMAL' | 'SHADOW',
    matchKey?: string,
  ): GenerationAssetRow => ({
    id: `8f0c1f0e-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    name,
    objectType,
    tags: [],
    attributes: {
      category: 'ANIMAL',
      animalType: objectType,
      variant,
      ...(matchKey ? { matchKey } : {}),
    },
    status: 'ACTIVE',
  });
  const cat = row('Con mèo', 'CAT', 'NORMAL', 'CAT_POSE_01');
  const catShadow = row('Bóng con mèo', 'CAT', 'SHADOW', 'CAT_POSE_01');
  const dog = row('Con chó', 'DOG', 'NORMAL', 'DOG_POSE_01');
  const dogShadow = row('Bóng con chó', 'DOG', 'SHADOW', 'DOG_POSE_01');
  const frogNoShadow = row('Con ếch', 'FROG', 'NORMAL', 'FROG_POSE_01');
  const allRows = [cat, catShadow, dog, dogShadow, frogNoShadow];
  const request = {
    gameType: 'MATCHING' as const,
    prompt: 'Ghép cặp bóng',
    matching: { sourceAssetIds: [cat.id, dog.id] },
  };
  let service: GameGenerationService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    assets.generationCategoryAssets.mockResolvedValue(allRows);
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      allRows.filter((entry) => ids.includes(entry.id)),
    );
    assets.generatedPreviewReadUrl.mockImplementation(async (_user, id: string) => ({
      url: `https://cdn.example.test/${id}.png`,
      expiresIn: 60,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }));
    service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { url: '', token: '', timeoutMs: 25000, requestDeadlineMs: 30000 },
      ai as unknown as AiClient,
      tracked as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('pairs picked animals with their unique shadows deterministically without AI or Gemini config', async () => {
    const result = await service.generate(user, request);
    expect(ai.generate).not.toHaveBeenCalled();
    expect(result.gameContent).toMatchObject({ gameType: 'MATCHING', completionRule: 'ALL_PAIRS_CORRECT' });
    expect(result.generation).toMatchObject({
      model: 'deterministic',
      attempts: 0,
      reviewRequired: true,
      warnings: [],
    });
  });

  it('lists only animals that have a unique shadow, including signed source and shadow images', async () => {
    const choices = await service.matchingAssetChoices(user);
    expect(choices.map((item) => item.id)).toEqual([dog.id, cat.id]);
    expect(choices.find((item) => item.id === cat.id)).toMatchObject({
      shadowId: catShadow.id,
      shadowName: 'Bóng con mèo',
      image: expect.objectContaining({ url: `https://cdn.example.test/${cat.id}.png` }),
      shadowImage: expect.objectContaining({ url: `https://cdn.example.test/${catShadow.id}.png` }),
    });
  });

  it('rejects missing matching picks or an animal without a shadow without calling AI', async () => {
    await expect(
      service.generate(user, { gameType: 'MATCHING', prompt: 'Ghép cặp bóng' }),
    ).rejects.toMatchObject({ publicCode: 'MATCHING_PICK_INVALID' });
    await expect(
      service.generate(user, {
        gameType: 'MATCHING',
        prompt: 'Ghép cặp bóng',
        matching: { sourceAssetIds: [cat.id, frogNoShadow.id] },
      }),
    ).rejects.toMatchObject({ publicCode: 'MATCHING_PICK_INVALID' });
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('rejects a game when a shadow matchKey changes before final verification', async () => {
    assets.generationAssets.mockImplementation(async (_user, ids: string[]) =>
      allRows.filter((entry) => ids.includes(entry.id)).map((entry) =>
        entry.id === catShadow.id
          ? { ...entry, attributes: { ...(entry.attributes as Record<string, unknown>), matchKey: 'OTHER_KEY' } }
          : entry,
      ),
    );
    await expect(service.generate(user, request)).rejects.toMatchObject({ publicCode: 'ASSETS_CHANGED' });
  });

  it('validates matching picker schema strictly and rejects it on non-MATCHING game types', () => {
    expect(quantityRequestSchema.safeParse(request).success).toBe(true);
    expect(
      quantityRequestSchema.safeParse({
        gameType: 'COUNTING',
        prompt: 'Đếm số lượng',
        matching: request.matching,
      }).success,
    ).toBe(false);
  });

  it('blocks guardian-only accounts from calling AI COUNTING generation while allowing deterministic MATCHING', async () => {
    const guardian = {
      ...adminFixture,
      roles: ['ROLE_GUARDIAN' as const],
      permissions: ['GENERATE_GAME_CONTENT' as const],
    };
    await expect(
      service.generate(guardian, {
        gameType: 'COUNTING',
        prompt: 'Đếm 3 quả táo',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(ai.generate).not.toHaveBeenCalled();

    const deterministic = await service.generate(guardian, request);
    expect(deterministic.gameType).toBe('MATCHING');
    expect(deterministic.generation.attempts).toBe(0);
    expect(ai.generate).not.toHaveBeenCalled();
  });
});
