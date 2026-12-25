import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  gameContentSchema,
  fixedDifficulty,
  matchingColorAgeGroupId,
  matchingColorCover,
  versionLabel,
  withLegacyInstruction,
  getGameContentAssetIds,
  getGameContentAssetIssues,
} from '@lumikids/shared';
import type {
  AssessmentCriterion,
  GameContent,
  GameLibraryQuery,
  SaveGameInput,
  SavedGameDetail,
} from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import { buildAbility } from '../../common/security/ability.js';
import type { Principal } from '../../common/security/principal.js';
import { CurriculumService } from '../curriculum/curriculum.service.js';
import { GameAssetService } from '../game-assets/game-asset.service.js';
import { GamePreviewAccessService } from '../game-generation/game-preview-access.service.js';
import { contentDigest } from '../game-generation/content-digest.js';
import { GameLibraryRepository } from './game-library.repository.js';
import type { LibraryVersion } from './game-library.repository.js';

@Injectable()
export class GameLibraryService {
  constructor(
    private readonly repository: GameLibraryRepository,
    private readonly curriculum: CurriculumService,
    private readonly assets: GameAssetService,
    private readonly previews: GamePreviewAccessService,
  ) {}
  private authorize(user: Principal, permission: 'READ_GAMES' | 'SAVE_GAMES') {
    if (!buildAbility(user).can(permission, 'GameLibrary'))
      throw new ForbiddenException();
  }
  private canManageAll(user: Principal) {
    return buildAbility(user).can('MANAGE_ALL_GAMES', 'GameLibrary');
  }
  private isGuardianOnly(user: Principal) {
    return (
      user.roles.includes('ROLE_GUARDIAN') &&
      !user.roles.includes('ROLE_ADMIN') &&
      !user.roles.includes('ROLE_TEACHER')
    );
  }
  private async requireVersion(user: Principal, id: string) {
    const row = await this.repository.find(id);
    if (
      !row ||
      (row.scope === 'FAMILY' && row.createdBy !== user.userId) ||
      (row.status === 'ARCHIVED' &&
        row.createdBy !== user.userId &&
        !this.canManageAll(user))
    )
      throw new NotFoundException(
        'Trò chơi không tồn tại hoặc đã được lưu trữ.',
      );
    return row;
  }
  private async criteria() {
    return (await this.curriculum.list()).flatMap((skill) => skill.criterions);
  }
  private present(
    row: LibraryVersion,
    criteria: AssessmentCriterion[],
  ): SavedGameDetail {
    const content = gameContentSchema.parse(withLegacyInstruction(row.content));
    return {
      activityId: row.activityId,
      versionId: row.versionId,
      versionNumber: row.versionNumber,
      activityName: row.activity.name,
      name: versionLabel(row.activity.name, row.versionNumber),
      description: row.description,
      gameType: row.gameType,
      difficulty: row.difficulty,
      ageGroup: row.ageGroup,
      status: row.status,
      scope: row.scope ?? 'LIBRARY',
      createdBy: row.createdBy,
      creatorName: row.creator.fullName,
      createdAt: row.createdAt.toISOString(),
      criterions: criteria.filter((c) =>
        row.criterions.some(
          (selected) => selected.criterionCode === c.criterionCode,
        ),
      ),
      coverAssetIds: getGameContentAssetIds(content).slice(0, 3),
      coverBoard: matchingColorCover(content),
      content,
    };
  }
  async list(user: Principal, query: GameLibraryQuery) {
    this.authorize(user, 'READ_GAMES');
    const [page, criteria] = await Promise.all([
      this.repository.list(query, user.userId, this.canManageAll(user)),
      this.criteria(),
    ]);
    return {
      ...page,
      items: page.items.map((row) => {
        const { content: _content, ...summary } = this.present(row, criteria);
        return summary;
      }),
    };
  }
  async detail(user: Principal, versionId: string) {
    this.authorize(user, 'READ_GAMES');
    return this.present(
      await this.requireVersion(user, versionId),
      await this.criteria(),
    );
  }
  async save(user: Principal, input: SaveGameInput) {
    this.authorize(user, 'SAVE_GAMES');
    this.authorize(user, 'READ_GAMES');
    const scope: 'LIBRARY' | 'FAMILY' = this.isGuardianOnly(user)
      ? 'FAMILY'
      : 'LIBRARY';
    if (scope === 'FAMILY' && input.content.gameType === 'COUNTING')
      throw new ForbiddenException(
        'Trò chơi gia đình không sử dụng AI.',
      );
    // The measured amounts or the colour board were drawn for this difficulty; the version must say the same.
    const built = fixedDifficulty(input.content);
    if (built && built !== input.difficulty)
      throw new BadRequestException(
        'Độ khó của trò phải trùng với độ khó đã chọn khi tạo.',
      );
    this.requireColorAgeGroup(input.content, input.ageGroupId);
    // Each game type belongs to one built-in activity, which fixes the single assessed criterion.
    const activity = await this.repository.activityFor(input.content.gameType);
    if (!activity) throw new ApiProblem('GAME_TYPE_UNSUPPORTED');
    const fingerprint = contentDigest({
      ...(scope === 'FAMILY' ? { scope } : {}),
      description: input.description,
      difficulty: input.difficulty,
      ageGroupId: input.ageGroupId,
      content: input.content,
    });
    const existing = await this.repository.findRequest(
      user.userId,
      input.saveRequestId,
    );
    if (existing) {
      if (existing.saveFingerprint !== fingerprint)
        throw new ConflictException(
          'Yêu cầu lưu này đã được dùng cho nội dung khác.',
        );
      return this.detail(user, existing.versionId);
    }
    await this.previews.verifyForSave(user, input.previewToken, input.content);
    if (!(await this.repository.ageGroupExists(input.ageGroupId)))
      throw new ApiProblem('AGE_GROUP_INVALID');
    const assets = await this.assets.generationAssets(
      user,
      getGameContentAssetIds(input.content),
    );
    if (getGameContentAssetIssues(input.content, assets).length)
      throw new ConflictException(
        'Học liệu của trò chơi không còn tồn tại hoặc đã ngừng sử dụng.',
      );
    for (let attempt = 0; ; attempt += 1) {
      try {
        const saved = await this.repository.create(
          user.userId,
          input,
          fingerprint,
          activity,
          scope,
        );
        return await this.detail(user, saved.versionId);
      } catch (error) {
        if (
          typeof error !== 'object' ||
          error === null ||
          !('code' in error) ||
          error.code !== 'P2002'
        )
          throw error;
        // A concurrent retry of the same request must not create a second version.
        const retry = await this.repository.findRequest(
          user.userId,
          input.saveRequestId,
        );
        if (retry) {
          if (retry.saveFingerprint !== fingerprint)
            throw new ConflictException(
              'Yêu cầu lưu đã thay đổi. Vui lòng tải lại kho.',
            );
          return this.detail(user, retry.versionId);
        }
        // Another save took the same version number: take the next one.
        if (attempt >= 4) throw error;
      }
    }
  }
  /** The built-in activities (one per game type) and how many active versions each has. */
  async activities(user: Principal) {
    this.authorize(user, 'READ_GAMES');
    return this.repository.activities();
  }
  async thumbnail(user: Principal, versionId: string, assetId: string) {
    await this.requireAsset(user, versionId, assetId);
    return this.assets.savedGameThumbnail(user, assetId);
  }

  async readUrl(user: Principal, versionId: string, assetId: string) {
    await this.requireAsset(user, versionId, assetId);
    return this.assets.savedGameReadUrl(user, assetId);
  }

  private async requireAsset(user: Principal, versionId: string, assetId: string) {
    this.authorize(user, 'READ_GAMES');
    const row = await this.requireVersion(user, versionId);
    if (
      !getGameContentAssetIds(
        gameContentSchema.parse(withLegacyInstruction(row.content)),
      ).includes(assetId)
    )
      throw new ForbiddenException('Ảnh không thuộc trò chơi đã lưu.');
  }
  /** A colour matching game has the number of colours of one age group and stays on it. */
  private requireColorAgeGroup(content: GameContent, ageGroupId: string) {
    const expected = matchingColorAgeGroupId(content);
    if (expected && expected !== ageGroupId)
      throw new BadRequestException(
        'Số màu của trò nối cùng màu đã theo nhóm tuổi. Hãy tạo trò mới cho nhóm tuổi khác.',
      );
  }
  /** Who may archive a game may also set its age group (metadata: the versioned content is untouched). */
  private requireManager(user: Principal, row: LibraryVersion) {
    if (this.canManageAll(user)) return;
    this.authorize(user, 'SAVE_GAMES');
    if (row.createdBy !== user.userId)
      throw new ForbiddenException(
        'Bạn chỉ có thể quản lý trò chơi do mình tạo.',
      );
  }
  async ageGroup(user: Principal, versionId: string, ageGroupId: string) {
    this.authorize(user, 'READ_GAMES');
    const row = await this.requireVersion(user, versionId);
    this.requireManager(user, row);
    if (!(await this.repository.ageGroupExists(ageGroupId)))
      throw new ApiProblem('AGE_GROUP_INVALID');
    this.requireColorAgeGroup(
      gameContentSchema.parse(withLegacyInstruction(row.content)),
      ageGroupId,
    );
    await this.repository.setAgeGroup(row.versionId, ageGroupId);
    return this.detail(user, versionId);
  }
  async status(
    user: Principal,
    versionId: string,
    status: 'ACTIVE' | 'ARCHIVED',
  ) {
    this.authorize(user, 'READ_GAMES');
    const row = await this.requireVersion(user, versionId);
    if (!this.canManageAll(user)) {
      this.authorize(user, 'SAVE_GAMES');
      if (row.createdBy !== user.userId)
        throw new ForbiddenException(
          'Bạn chỉ có thể quản lý trò chơi do mình tạo.',
        );
    }
    if (!['ACTIVE', 'ARCHIVED'].includes(status))
      throw new BadRequestException();
    await this.repository.setStatus(row.versionId, status);
    return this.detail(user, versionId);
  }
}
