import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { batchReads } from '../../prisma/read-batch.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { LessonPlanStatus } from '../../generated/prisma/enums.js';

const summaryBaseSelect = {
  lessonPlanId: true,
  title: true,
  topic: true,
  ageGroupId: true,
  skillCode: true,
  durationMinutes: true,
  status: true,
  revision: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.LessonPlanSelect;

const summarySelect = {
  ...summaryBaseSelect,
  ageGroup: { select: { name: true } },
  skill: { select: { name: true } },
  blocks: { select: { versionId: true } },
} as const satisfies Prisma.LessonPlanSelect;

const detailSelect = {
  ...summarySelect,
  objectives: true,
  preparation: true,
  evaluation: true,
  domainCode: true,
  activityName: true,
  subTopic: true,
  sourceLessonPlanId: true,
  editor: { select: { fullName: true } },
  blocks: {
    orderBy: { position: 'asc' },
    select: {
      blockId: true,
      position: true,
      title: true,
      instruction: true,
      durationMinutes: true,
      versionId: true,
      version: {
        select: {
          versionId: true,
          gameType: true,
          versionNumber: true,
          status: true,
          activity: { select: { name: true } },
        },
      },
    },
  },
} as const satisfies Prisma.LessonPlanSelect;

export type LessonPlanSummaryRow = Prisma.LessonPlanGetPayload<{ select: typeof summarySelect }>;
export type LessonPlanRow = Prisma.LessonPlanGetPayload<{ select: typeof detailSelect }>;

export interface LessonPlanData {
  title: string;
  topic: string;
  domainCode: string;
  activityName: string;
  subTopic: string;
  ageGroupId: string | null;
  skillCode: string | null;
  durationMinutes: number | null;
  objectives: string;
  preparation: string;
  evaluation: string;
  status: LessonPlanStatus;
  blocks: {
    title: string;
    instruction: string;
    durationMinutes: number | null;
    versionId: string | null;
  }[];
}

/** A teacher's own lesson plans. Blocks are rewritten as a whole on every save, in order. */
@Injectable()
export class LessonPlansRepository {
  constructor(private readonly prisma: PrismaService) {}

  // LATERAL applies the page size separately to each owner, even for a shared read.
  private readonly firstPages = batchReads<string, LessonPlanSummaryRow[]>(async (owners) => {
    type Row = Prisma.LessonPlanGetPayload<{ select: typeof summaryBaseSelect }> & {
      createdBy: string;
    };
    const ids = [...new Set(owners)];
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT page.*
      FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) AS o(id)
      CROSS JOIN LATERAL (
        SELECT "createdBy", "lessonPlanId", title, topic, "ageGroupId", "skillCode",
               "durationMinutes", status, revision, "createdAt", "updatedAt"
        FROM "LessonPlan" WHERE "createdBy" = o.id::uuid
        ORDER BY "updatedAt" DESC, "lessonPlanId" ASC LIMIT 50
      ) AS page
      ORDER BY page."updatedAt" DESC, page."lessonPlanId" ASC
    `;
    const lists = new Map<string, LessonPlanSummaryRow[]>();
    for (const { createdBy, ...plan } of await this.withRelations(rows)) {
      const list = lists.get(createdBy) ?? [];
      list.push(plan);
      lists.set(createdBy, list);
    }
    return owners.map((owner) => lists.get(owner) ?? []);
  });

  async list(
    ownerId: string,
    filter: {
      after?: string;
      search: string;
      status?: LessonPlanStatus;
      ageGroupId?: string;
      skillCode?: string;
    },
  ) {
    if (!filter.after && !filter.search && !filter.status && !filter.ageGroupId && !filter.skillCode)
      return this.firstPages(ownerId.toLowerCase());
    const rows = await this.prisma.lessonPlan.findMany({
      where: {
        createdBy: ownerId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.ageGroupId ? { ageGroupId: filter.ageGroupId } : {}),
        ...(filter.skillCode ? { skillCode: filter.skillCode } : {}),
        ...(filter.search
          ? {
              OR: [
                { title: { contains: filter.search, mode: 'insensitive' } },
                { topic: { contains: filter.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: summaryBaseSelect,
      orderBy: [{ updatedAt: 'desc' }, { lessonPlanId: 'asc' }],
      take: 50,
      ...(filter.after
        ? { cursor: { lessonPlanId: filter.after }, skip: 1 }
        : {}),
    });
    return this.withRelations(rows);
  }

  private async withRelations<T extends Prisma.LessonPlanGetPayload<{ select: typeof summaryBaseSelect }>>(rows: T[]) {
    if (!rows.length) return [];
    const ageIds = [
      ...new Set(
        rows.flatMap((row) => (row.ageGroupId ? [row.ageGroupId] : [])),
      ),
    ];
    const skillIds = [
      ...new Set(rows.flatMap((row) => (row.skillCode ? [row.skillCode] : []))),
    ];
    const [ages, skills, blocks] = await Promise.all([
      ageIds.length
        ? this.prisma.ageGroup.findMany({
            where: { ageGroupId: { in: ageIds } },
            select: { ageGroupId: true, name: true },
          })
        : [],
      skillIds.length
        ? this.prisma.skill.findMany({
            where: { skillCode: { in: skillIds } },
            select: { skillCode: true, name: true },
          })
        : [],
      this.prisma.lessonBlock.findMany({
        where: { lessonPlanId: { in: rows.map((row) => row.lessonPlanId) } },
        select: { lessonPlanId: true, versionId: true },
      }),
    ]);
    const ageById = new Map(
      ages.map((age) => [age.ageGroupId, { name: age.name }]),
    );
    const skillById = new Map(
      skills.map((skill) => [skill.skillCode, { name: skill.name }]),
    );
    const blocksById = new Map<string, { versionId: string | null }[]>();
    for (const block of blocks) {
      const list = blocksById.get(block.lessonPlanId) ?? [];
      list.push({ versionId: block.versionId });
      blocksById.set(block.lessonPlanId, list);
    }
    return rows.map((row) => ({
      ...row,
      ageGroup: row.ageGroupId ? (ageById.get(row.ageGroupId) ?? null) : null,
      skill: row.skillCode ? (skillById.get(row.skillCode) ?? null) : null,
      blocks: blocksById.get(row.lessonPlanId) ?? [],
    }));
  }

  find(ownerId: string, lessonPlanId: string) {
    return this.prisma.lessonPlan.findFirst({
      where: { lessonPlanId, createdBy: ownerId },
      select: detailSelect,
    });
  }

  ageGroupExists(ageGroupId: string) {
    return this.prisma.ageGroup.count({ where: { ageGroupId } });
  }
  skillExists(skillCode: string) {
    return this.prisma.skill.count({ where: { skillCode } });
  }
  /** Names for an AI prompt; null when the id is absent or unknown. */
  async promptLabels(ageGroupId: string | null, skillCode: string | null) {
    const [ageGroup, skill] = await Promise.all([
      ageGroupId ? this.prisma.ageGroup.findUnique({ where: { ageGroupId }, select: { name: true } }) : null,
      skillCode ? this.prisma.skill.findUnique({ where: { skillCode }, select: { name: true } }) : null,
    ]);
    return { ageGroup: ageGroup?.name ?? null, skill: skill?.name ?? null };
  }
  /** Versions that may be newly attached: the game is still ACTIVE in the library. */
  activeVersionIds(versionIds: readonly string[]) {
    return this.prisma.activityVersion.findMany({
      where: { versionId: { in: [...versionIds] }, status: 'ACTIVE', scope: 'LIBRARY' },
      select: { versionId: true },
    });
  }

  async create(
    ownerId: string,
    data: LessonPlanData,
    sourceLessonPlanId: string | null = null,
  ): Promise<string> {
    const { blocks, ...fields } = data;
    const row = await this.prisma.lessonPlan.create({
      data: {
        ...fields,
        sourceLessonPlanId,
        createdBy: ownerId,
        updatedBy: ownerId,
        blocks: { create: blocks.map((block, position) => ({ ...block, position })) },
      },
      select: { lessonPlanId: true },
    });
    return row.lessonPlanId;
  }

  /**
   * Saves only if the stored revision is still `revision` (optimistic lock); false on a conflict.
   * The revision check and the block rewrite are one transaction.
   */
  async save(
    lessonPlanId: string,
    editorId: string,
    revision: number,
    data: LessonPlanData,
  ): Promise<boolean> {
    const { blocks, ...fields } = data;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.lessonPlan.updateMany({
        where: { lessonPlanId, revision },
        data: { ...fields, updatedBy: editorId, revision: { increment: 1 } },
      });
      if (updated.count !== 1) return false;
      await tx.lessonBlock.deleteMany({ where: { lessonPlanId } });
      if (blocks.length)
        await tx.lessonBlock.createMany({
          data: blocks.map((block, position) => ({ ...block, position, lessonPlanId })),
        });
      return true;
    });
  }

  async remove(lessonPlanId: string): Promise<void> {
    await this.prisma.lessonPlan.delete({ where: { lessonPlanId } });
  }
}
