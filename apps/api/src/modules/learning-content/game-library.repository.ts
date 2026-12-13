import { ApiProblem } from '../../common/http/api-problem.js';
import { Injectable } from '@nestjs/common';
import type {
  GameLibraryQuery,
  PlayableGameQuery,
  SaveGameInput,
} from '@lumikids/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const include = {
  activity: { select: { name: true, criterionCode: true } },
  creator: { select: { fullName: true } },
  ageGroup: {
    select: { ageGroupId: true, name: true, minAge: true, maxAge: true },
  },
  criterions: { select: { criterionCode: true } },
} as const;
export type LibraryVersion = Prisma.ActivityVersionGetPayload<{
  include: typeof include;
}>;
// Learner projection: no creator, description or selected criteria.
const playableSelect = {
  versionId: true,
  difficulty: true,
  gameType: true,
  content: true,
  activity: { select: { name: true } },
} as const satisfies Prisma.ActivityVersionSelect;
export type PlayableVersion = Prisma.ActivityVersionGetPayload<{
  select: typeof playableSelect;
}>;

@Injectable()
export class GameLibraryRepository {
  constructor(private readonly prisma: PrismaService) {}
  find(versionId: string) {
    return this.prisma.activityVersion.findUnique({
      where: { versionId },
      include,
    });
  }
  findRequest(createdBy: string, saveRequestId: string) {
    return this.prisma.activityVersion.findUnique({
      where: { createdBy_saveRequestId: { createdBy, saveRequestId } },
      select: { versionId: true, saveFingerprint: true },
    });
  }
  /**
   * Saves a new version of the built-in activity: the next version number of that activity and the
   * activity's single criterion. A save racing for the same number fails with P2002 (the caller retries).
   */
  create(
    userId: string,
    input: SaveGameInput,
    saveFingerprint: string,
    activity: { activityId: string; criterionCode: string },
    scope: 'LIBRARY' | 'FAMILY' = 'LIBRARY',
  ) {
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.activityVersion.findFirst({
        where: { activityId: activity.activityId },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      return tx.activityVersion.create({
        data: {
          activityId: activity.activityId,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          description: input.description,
          createdBy: userId,
          scope,
          ageGroupId: input.ageGroupId,
          saveRequestId: input.saveRequestId,
          saveFingerprint,
          instruction: input.content.instruction,
          difficulty: input.difficulty,
          gameType: input.content.gameType,
          completionRule: input.content.completionRule,
          content: input.content as Prisma.InputJsonValue,
          // FAMILY games are practice-only and never mapped to assessed criteria.
          ...(scope === 'LIBRARY'
            ? { criterions: { create: { criterionCode: activity.criterionCode } } }
            : {}),
        },
        select: { versionId: true },
      });
    });
  }
  /** Built-in activities with their active LIBRARY versions per difficulty. */
  async activities() {
    const [activities, counts] = await Promise.all([
      this.prisma.activity.findMany({ orderBy: { activityId: 'asc' } }),
      this.prisma.activityVersion.groupBy({
        by: ['activityId', 'difficulty'],
        where: { status: 'ACTIVE', scope: 'LIBRARY' },
        _count: { _all: true },
      }),
    ]);
    return activities.map((activity) => {
      const versionCounts = { EASY: 0, MEDIUM: 0, HARD: 0 };
      for (const row of counts)
        if (row.activityId === activity.activityId) versionCounts[row.difficulty] = row._count._all;
      return {
        activityId: activity.activityId,
        name: activity.name,
        gameType: activity.gameType,
        criterionCode: activity.criterionCode,
        versionCounts,
      };
    });
  }
  async list(query: GameLibraryQuery, userId: string, canManageAll: boolean) {
    const scope = query.scope ?? 'LIBRARY';
    const where: Prisma.ActivityVersionWhereInput = {
      scope,
      gameType: query.gameType,
      difficulty: query.difficulty,
      status: query.status,
      ...(query.ageGroupId ? { ageGroupId: query.ageGroupId } : {}),
      // FAMILY games are strictly private to their creator; LIBRARY follows existing mine/archive rules.
      ...(scope === 'FAMILY' ||
      query.mine === 'true' ||
      (query.status === 'ARCHIVED' && !canManageAll)
        ? { createdBy: userId }
        : {}),
      ...(query.search
        ? {
            OR: [
              { activity: { name: { contains: query.search, mode: 'insensitive' } } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { creator: { fullName: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
      ...(query.skillCode || query.criterionCode
        ? {
            criterions: {
              some: {
                criterionCode: query.criterionCode,
                criterion: { skillCode: query.skillCode },
              },
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.activityVersion.findMany({
        where,
        include,
        orderBy: [
          { activityId: 'asc' },
          { versionNumber: 'desc' },
        ],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.activityVersion.count({ where }),
    ]);
    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }
  findPlayable(versionId: string) {
    return this.prisma.activityVersion.findFirst({
      where: { versionId, status: 'ACTIVE' },
      select: playableSelect,
    });
  }
  findVersionContent(versionId: string) {
    return this.prisma.activityVersion.findUnique({
      where: { versionId },
      select: { versionId: true, content: true },
    });
  }
  async listPlayable(query: PlayableGameQuery, versionIds: readonly string[]) {
    const where: Prisma.ActivityVersionWhereInput = {
      versionId: { in: [...versionIds] },
      gameType: query.gameType,
      status: 'ACTIVE',
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.activityVersion.findMany({
        where,
        select: playableSelect,
        orderBy: [{ createdAt: 'desc' }, { versionId: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.activityVersion.count({ where }),
    ]);
    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }
  ageGroupExists(ageGroupId: string) {
    return this.prisma.ageGroup.count({ where: { ageGroupId } });
  }
  setAgeGroup(versionId: string, ageGroupId: string) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "versionId" FROM "ActivityVersion" WHERE "versionId"=${versionId}::uuid FOR UPDATE`;
      const row = await tx.activityVersion.findUniqueOrThrow({
        where: { versionId }, select: { ageGroupId: true, _count: { select: { assignments: true, playSessions: true } } },
      });
      if (row.ageGroupId !== ageGroupId && (row._count.assignments || row._count.playSessions))
        throw new ApiProblem('GAME_VERSION_IN_USE');
      return tx.activityVersion.update({ where: { versionId }, data: { ageGroupId } });
    });
  }
  setStatus(versionId: string, status: 'ACTIVE' | 'ARCHIVED') {
    return this.prisma.activityVersion.update({
      where: { versionId },
      data: { status },
    });
  }
  /** The built-in activity of a game type (seeded by migration). */
  activityFor(gameType: Prisma.ActivityVersionCreateInput['gameType']) {
    return this.prisma.activity.findUnique({
      where: { gameType },
      select: { activityId: true, criterionCode: true },
    });
  }
}
