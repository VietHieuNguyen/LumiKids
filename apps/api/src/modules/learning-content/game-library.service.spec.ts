import { composeSpatialPosition } from '../game-generation/spatial-position-composition.js';
import { spatialOptions, spatialRows } from '../../../test/spatial.fixtures.js';
import { randomUUID } from 'node:crypto';
import {
  ACTIVITY_CATALOG,
  GAME_TYPE_CRITERION,
  catalogActivity,
  cognitiveCurriculum,
  saveGameSchema,
} from '@lumikids/shared';
import type { GameType, SaveGameInput } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { GameLibraryService } from './game-library.service.js';
import type {
  GameLibraryRepository,
  LibraryVersion,
} from './game-library.repository.js';
import type { CurriculumService } from '../curriculum/curriculum.service.js';
import type { GameAssetService } from '../game-assets/game-asset.service.js';
import type { GamePreviewAccessService } from '../game-generation/game-preview-access.service.js';
import { composeMatchingColorGame } from '../game-generation/matching-color-composition.js';
import { seededRandom } from '../game-generation/measurement-composition.js';
import { contentDigest } from '../game-generation/content-digest.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';

describe('Saved game library (offline)', () => {
  const user: Principal = {
    ...adminFixture,
    permissions: ['READ_GAMES', 'SAVE_GAMES', 'GENERATE_GAME_CONTENT'],
    roles: ['ROLE_TEACHER'],
  };
  const assetId = randomUUID(),
    versionId = randomUUID();
  const counting = catalogActivity('COUNTING');
  const input: SaveGameInput = {
    saveRequestId: randomUUID(),
    description: 'Bản đếm ít hình',
    difficulty: 'EASY',
    ageGroupId: 'AGE_5_6',
    reviewConfirmed: true,
    previewToken: 'signed-fixture',
    content: {
      schemaVersion: 1,
      gameType: 'COUNTING',
      instruction: 'Đếm hình',
      items: [{ id: 'a', assetId }],
      choices: [
        { id: 'one', value: 1 },
        { id: 'two', value: 2 },
      ],
      correctChoiceId: 'one',
      completionRule: 'CORRECT_CHOICE',
    },
  };
  const row: LibraryVersion = {
    versionId,
    activityId: counting.activityId,
    versionNumber: 3,
    description: input.description,
    createdBy: user.userId,
    scope: 'LIBRARY',
    status: 'ACTIVE',
    ageGroupId: 'AGE_5_6',
    saveRequestId: input.saveRequestId,
    saveFingerprint: 'fixture',
    instruction: input.content.instruction,
    difficulty: 'EASY',
    gameType: 'COUNTING',
    content: input.content,
    completionRule: 'CORRECT_CHOICE',
    createdAt: new Date(),
    updatedAt: new Date(),
    criterions: [{ criterionCode: '42' }],
    activity: { name: counting.name, criterionCode: '42' },
    creator: { fullName: 'Giáo viên' },
    ageGroup: {
      ageGroupId: 'AGE_5_6',
      name: 'Lá (5–6 tuổi)',
      minAge: 5,
      maxAge: 6,
    },
  };
  const activityOf = (gameType: GameType) => {
    const activity = catalogActivity(gameType);
    return {
      activityId: activity.activityId,
      criterionCode: activity.criterionCode,
    };
  };
  function fixture() {
    const repository = {
      find: vi.fn().mockResolvedValue(structuredClone(row)),
      findRequest: vi.fn().mockResolvedValue(null),
      ageGroupExists: vi.fn().mockResolvedValue(1),
      activityFor: vi.fn((gameType: GameType) =>
        Promise.resolve(activityOf(gameType)),
      ),
      create: vi.fn().mockResolvedValue({ versionId }),
      list: vi.fn().mockResolvedValue({
        items: [structuredClone(row)],
        pagination: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
      }),
      setStatus: vi.fn(),
    };
    const curriculum = { list: vi.fn().mockResolvedValue(cognitiveCurriculum) };
    const assets = {
      generationAssets: vi
        .fn()
        .mockResolvedValue([{ id: assetId, status: 'ACTIVE' }]),
      savedGameThumbnail: vi.fn(),
      savedGameReadUrl: vi
        .fn()
        .mockResolvedValue({ url: 'https://fixture.test/image' }),
    };
    const previews = { verifyForSave: vi.fn().mockResolvedValue(undefined) };
    const service = new GameLibraryService(
      repository as unknown as GameLibraryRepository,
      curriculum as unknown as CurriculumService,
      assets as unknown as GameAssetService,
      previews as unknown as GamePreviewAccessService,
    );
    return { service, repository, assets, previews };
  }
  const fingerprint = (value: SaveGameInput = input) =>
    contentDigest({
      description: value.description,
      difficulty: value.difficulty,
      ageGroupId: value.ageGroupId,
      content: value.content,
    });

  it('saves a reviewed game as the next version of its built-in activity, with its single criterion', async () => {
    const { service, repository, previews } = fixture();
    const result = await service.save(user, input);
    expect(previews.verifyForSave).toHaveBeenCalledWith(
      user,
      input.previewToken,
      input.content,
    );
    expect(repository.activityFor).toHaveBeenCalledWith('COUNTING');
    expect(repository.create).toHaveBeenCalledWith(
      user.userId,
      input,
      fingerprint(),
      activityOf('COUNTING'),
      'LIBRARY',
    );
    expect(result).toMatchObject({
      activityName: 'Đếm số lượng',
      name: 'Đếm số lượng (v3)',
      description: 'Bản đếm ít hình',
      creatorName: 'Giáo viên',
    });
    expect(result.criterions.map((c) => c.criterionCode)).toEqual(['42']);
  });

  it('saves spatial content under the catalog activity for CS 47', async () => {
    const { service, repository, assets } = fixture();
    const content = composeSpatialPosition(spatialOptions, spatialRows);
    const activity = catalogActivity('SPATIAL_POSITION');
    assets.generationAssets.mockResolvedValue(
      spatialRows.map(({ id, status }) => ({ id, status })),
    );
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      content,
      gameType: 'SPATIAL_POSITION',
      activityId: activity.activityId,
      activity: { name: activity.name, criterionCode: '47' },
      criterions: [{ criterionCode: '47' }],
    });
    const result = await service.save(user, { ...input, content });
    expect(repository.activityFor).toHaveBeenCalledWith('SPATIAL_POSITION');
    expect(repository.create.mock.calls[0][3]).toEqual({
      activityId: activity.activityId,
      criterionCode: '47',
    });
    expect(
      result.criterions.map((criterion) => criterion.criterionCode),
    ).toEqual(['47']);
  });

  it('maps every game type to exactly one criterion (MATCHING and CLASSIFICATION assess 51, COUNTING 42)', () => {
    expect(
      new Set(ACTIVITY_CATALOG.map((activity) => activity.gameType)).size,
    ).toBe(ACTIVITY_CATALOG.length);
    expect(GAME_TYPE_CRITERION).toMatchObject({
      COUNTING: '42',
      QUANTITY: '42',
      QUANTITY_COMPARISON_CHANGE: '43',
      NON_STANDARD_MEASUREMENT: '44',
      SHAPE_RECOGNITION: '45',
      PATTERN: '46',
      TIME_SEQUENCE: '48',
      CLOCK_TIME: '49',
      MATCHING: '51',
      CLASSIFICATION: '51',
    });
  });

  it('preserves voice instructions through save and read without changing the preview proof', async () => {
    const { service, repository, previews } = fixture();
    const content = {
      ...input.content,
      instructions: 'Bé hãy đếm rồi chạm vào số bé chọn nhé!',
    };
    repository.find.mockResolvedValue({ ...structuredClone(row), content });
    const result = await service.save(user, { ...input, content });
    expect(previews.verifyForSave).toHaveBeenCalledWith(
      user,
      input.previewToken,
      content,
    );
    expect(repository.create.mock.calls[0][1].content).toEqual(content);
    expect(result.content).toEqual(content);
  });

  it('reads missing legacy prose without writing or repairing answer data', async () => {
    const { service, repository } = fixture();
    const legacy = { ...input.content } as Record<string, unknown>;
    delete legacy.instruction;
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      content: legacy,
    });
    const result = await service.detail(user, versionId);
    expect(result.content.instruction).toContain('Bé');
    expect(repository.create).not.toHaveBeenCalled();
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      content: { ...legacy, correctChoiceId: 'absent' },
    });
    await expect(service.detail(user, versionId)).rejects.toThrow();
  });

  it('retries an already committed save without duplicating it or rechecking an expired proof', async () => {
    const { service, repository, previews } = fixture();
    repository.findRequest.mockResolvedValue({
      saveFingerprint: fingerprint(),
      versionId,
    });
    await service.save(user, input);
    expect(repository.create).not.toHaveBeenCalled();
    expect(previews.verifyForSave).not.toHaveBeenCalled();
    await expect(
      service.save(user, { ...input, description: 'Changed' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('resolves a concurrent duplicate only if its content fingerprint is identical', async () => {
    const { service, repository } = fixture();
    repository.create.mockRejectedValue({ code: 'P2002' });
    repository.findRequest
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ saveFingerprint: fingerprint(), versionId });
    await expect(service.save(user, input)).resolves.toMatchObject({
      versionId,
    });
    expect(repository.create).toHaveBeenCalledOnce();
  });

  it('takes the next version number when another save took the same one', async () => {
    const { service, repository } = fixture();
    repository.create
      .mockRejectedValueOnce({ code: 'P2002' })
      .mockResolvedValueOnce({ versionId });
    await expect(service.save(user, input)).resolves.toMatchObject({
      versionId,
    });
    expect(repository.create).toHaveBeenCalledTimes(2);
  });

  it('does not write when proof is rejected or an asset becomes inactive', async () => {
    const { service, repository, previews, assets } = fixture();
    previews.verifyForSave.mockRejectedValueOnce({ status: 403 });
    await expect(service.save(user, input)).rejects.toMatchObject({
      status: 403,
    });
    assets.generationAssets.mockResolvedValue([
      { id: assetId, status: 'INACTIVE' },
    ]);
    await expect(service.save(user, input)).rejects.toMatchObject({
      status: 409,
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('saves a measurement game only at the difficulty it was composed for', async () => {
    const { service, repository } = fixture();
    const measurement: SaveGameInput = {
      ...input,
      saveRequestId: randomUUID(),
      difficulty: 'MEDIUM',
      content: {
        schemaVersion: 1,
        gameType: 'NON_STANDARD_MEASUREMENT',
        instruction: 'Bé hãy đo rồi chọn kết quả nhé!',
        difficulty: 'MEDIUM',
        unitAssetId: assetId,
        stages: [
          {
            id: 'stage-1',
            kind: 'HORIZONTAL_LENGTH',
            instruction: 'Bé hãy đo chiều dài nhé!',
            objectAssetId: assetId,
            units: 6,
            options: [5, 6, 7],
          },
        ],
        completionRule: 'ALL_QUESTIONS_COMPLETED',
      },
    };
    await expect(
      service.save(user, { ...measurement, difficulty: 'HARD' }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repository.create).not.toHaveBeenCalled();
    await service.save(user, measurement);
    expect(repository.create.mock.calls[0][3]).toEqual(
      activityOf('NON_STANDARD_MEASUREMENT'),
    );
  });

  it('saves clock, time and shape games under their own activity at any difficulty the adult picks', async () => {
    const { service, repository, assets } = fixture();
    assets.generationAssets.mockResolvedValue([]);
    await service.save(user, {
      ...input,
      saveRequestId: randomUUID(),
      difficulty: 'HARD',
      content: {
        schemaVersion: 1,
        gameType: 'CLOCK_TIME',
        instruction:
          'Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!',
        questions: [
          {
            id: 'q1',
            hour: 3,
            minute: 0,
            start: { hour: 7, minute: 0 },
            instruction: 'Bé hãy quay kim để đồng hồ chỉ ba giờ đúng nhé!',
          },
        ],
        completionRule: 'ALL_QUESTIONS_COMPLETED',
      },
    });
    await service.save(user, {
      ...input,
      saveRequestId: randomUUID(),
      difficulty: 'MEDIUM',
      content: {
        schemaVersion: 1,
        gameType: 'TIME_SEQUENCE',
        instruction: 'Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!',
        stages: [
          {
            id: 's1',
            mode: 'WEEK_TRAIN',
            missingDays: ['MONDAY', 'SUNDAY'],
            cards: ['SUNDAY', 'TUESDAY', 'MONDAY'],
            instruction:
              'Bé hãy tìm Thứ Hai và Chủ Nhật để hoàn thành chuyến tàu nhé!',
          },
        ],
        completionRule: 'ALL_QUESTIONS_COMPLETED',
      },
    });
    expect(repository.create.mock.calls.map((call) => call[3])).toEqual([
      activityOf('CLOCK_TIME'),
      activityOf('TIME_SEQUENCE'),
    ]);
  });

  it('keeps a colour matching game on the age group its number of colours is for', async () => {
    const { service, repository } = fixture();
    const content = composeMatchingColorGame(
      { colorAgeGroupId: 'AGE_3_4', difficulty: 'EASY' },
      seededRandom('library'),
    );
    const game: SaveGameInput = {
      ...input,
      content,
      ageGroupId: 'AGE_3_4',
      difficulty: 'EASY',
    };
    await expect(
      service.save(user, { ...game, ageGroupId: 'AGE_5_6' }),
    ).rejects.toThrow('nhóm tuổi');
    await expect(
      service.save(user, { ...game, difficulty: 'HARD' }),
    ).rejects.toThrow('Độ khó');
    expect(repository.create).not.toHaveBeenCalled();
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      gameType: 'MATCHING',
      content,
    });
    await service.save(user, game);
    expect(repository.create).toHaveBeenCalledOnce();
    await expect(service.ageGroup(user, versionId, 'AGE_4_5')).rejects.toThrow(
      'nhóm tuổi',
    );
  });

  it('gives a colour board a cover without its solution, and other games none', async () => {
    const { service, repository } = fixture();
    const content = composeMatchingColorGame(
      { colorAgeGroupId: 'AGE_3_4', difficulty: 'EASY' },
      seededRandom('cover'),
    );
    expect((await service.detail(user, versionId)).coverBoard).toBeUndefined();
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      gameType: 'MATCHING',
      content,
    });
    const { coverBoard } = await service.detail(user, versionId);
    expect(coverBoard?.gridSize).toBe(5);
    expect(coverBoard?.balls).toHaveLength(10);
    expect(coverBoard?.balls[0]).toEqual({
      color: content.sourceItems[0].color,
      cell: content.sourceItems[0].cell,
    });
  });

  it('refuses a game type with no activity in the catalog', async () => {
    const { service, repository } = fixture();
    repository.activityFor.mockResolvedValueOnce(null as never);
    await expect(service.save(user, input)).rejects.toMatchObject({
      status: 422,
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('shares active versions with another teacher, while hiding other teachers archived versions', async () => {
    const { service, repository } = fixture();
    const other = { ...user, userId: randomUUID() };
    await expect(service.detail(other, versionId)).resolves.toMatchObject({
      createdBy: user.userId,
    });
    repository.find.mockResolvedValue({ ...row, status: 'ARCHIVED' });
    await expect(service.detail(other, versionId)).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.detail(user, versionId)).resolves.toMatchObject({
      status: 'ARCHIVED',
    });
  });

  it('limits image URLs to the stored version asset scope', async () => {
    const { service, assets } = fixture();
    await expect(
      service.readUrl(user, versionId, randomUUID()),
    ).rejects.toMatchObject({ status: 403 });
    await expect(service.thumbnail(user, versionId, randomUUID())).rejects.toMatchObject({ status: 403 });
    expect(assets.savedGameThumbnail).not.toHaveBeenCalled();
    await service.thumbnail(user, versionId, assetId);
    expect(assets.savedGameThumbnail).toHaveBeenCalledWith(user, assetId);
    expect(assets.savedGameReadUrl).not.toHaveBeenCalled();
    await service.readUrl(user, versionId, assetId);
    expect(assets.savedGameReadUrl).toHaveBeenCalledWith(user, assetId);
  });

  it('lets the creator of a version and an admin change its status, not another teacher', async () => {
    const { service, repository } = fixture();
    await expect(
      service.status({ ...user, userId: randomUUID() }, versionId, 'ARCHIVED'),
    ).rejects.toMatchObject({ status: 403 });
    expect(repository.setStatus).not.toHaveBeenCalled();
    await service.status(user, versionId, 'ARCHIVED');
    await service.status(
      {
        ...user,
        userId: randomUUID(),
        permissions: ['READ_GAMES', 'MANAGE_ALL_GAMES'],
      },
      versionId,
      'ACTIVE',
    );
    expect(repository.setStatus).toHaveBeenCalledTimes(2);
    expect(repository.setStatus).toHaveBeenCalledWith(versionId, 'ARCHIVED');
  });

  it('blocks a guardian before reading or writing repository data', async () => {
    const { service, repository } = fixture();
    const guardian = { ...user, permissions: [] };
    await expect(service.detail(guardian, versionId)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.save(guardian, input)).rejects.toMatchObject({
      status: 403,
    });
    expect(repository.find).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('requires adult review and a difficulty; the adult never sends a name or criteria', () => {
    expect(cognitiveCurriculum.map((s) => s.skillCode)).toEqual([
      '15',
      '16',
      '17',
    ]);
    for (const patch of [
      { reviewConfirmed: false },
      { difficulty: null },
      { name: 'Bé đếm hình' },
      { criterionCodes: ['42'] },
    ])
      expect(saveGameSchema.safeParse({ ...input, ...patch }).success).toBe(
        false,
      );
  });

  it('saves guardian games strictly in FAMILY scope, blocks AI COUNTING games, and hides them from other users', async () => {
    const { service, repository } = fixture();
    const guardianId = randomUUID();
    const guardian: Principal = {
      ...user,
      userId: guardianId,
      roles: ['ROLE_GUARDIAN'],
      permissions: ['READ_GAMES', 'SAVE_GAMES', 'GENERATE_GAME_CONTENT', 'MANAGE_FAMILY'],
    };
    await expect(service.save(guardian, input)).rejects.toMatchObject({
      status: 403,
    });
    expect(repository.create).not.toHaveBeenCalled();

    const clockInput: SaveGameInput = {
      saveRequestId: randomUUID(),
      description: 'Bé tập xem giờ',
      difficulty: 'EASY',
      ageGroupId: 'AGE_5_6',
      previewToken: 'valid-token',
      reviewConfirmed: true,
      content: {
        schemaVersion: 1,
        gameType: 'CLOCK_TIME',
        instruction: 'Bé quay kim đồng hồ',
        questions: [
          {
            id: 'q1',
            instruction: 'Bé hãy chỉnh 3 giờ đúng',
            hour: 3,
            minute: 0,
            start: { hour: 0, minute: 0 },
          },
        ],
        completionRule: 'ALL_QUESTIONS_COMPLETED',
      },
    };
    const familyVersionId = randomUUID();
    const clockActivity = catalogActivity('CLOCK_TIME');
    repository.create.mockResolvedValueOnce({ versionId: familyVersionId });
    repository.find.mockResolvedValue({
      ...structuredClone(row),
      versionId: familyVersionId,
      activityId: clockActivity.activityId,
      gameType: 'CLOCK_TIME',
      createdBy: guardianId,
      scope: 'FAMILY',
      content: clockInput.content,
      criterions: [],
      activity: { name: clockActivity.name, criterionCode: clockActivity.criterionCode },
    });

    const saved = await service.save(guardian, clockInput);
    expect(saved.scope).toBe('FAMILY');
    expect(repository.create).toHaveBeenCalledWith(
      guardianId,
      clockInput,
      expect.any(String),
      expect.objectContaining({ activityId: clockActivity.activityId }),
      'FAMILY',
    );
    // Another user (even an admin) cannot inspect a guardian's private FAMILY version.
    await expect(
      service.detail(
        { ...user, userId: randomUUID(), roles: ['ROLE_ADMIN'], permissions: ['READ_GAMES', 'MANAGE_ALL_GAMES'] },
        familyVersionId,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
