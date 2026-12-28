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
    type Row = LessonPlanSummaryRow & { createdBy: string };
    const ids = [...new Set(owners)];
    const rows = await this.prisma.rows<Row>`
      SELECT page.*, CASE WHEN a.name IS NOT NULL THEN json_build_object('name', a.name) END AS "ageGroup",
             CASE WHEN s.name IS NOT NULL THEN json_build_object('name', s.name) END AS skill,
             COALESCE((SELECT json_agg(json_build_object('versionId', b."versionId"))
                       FROM "LessonBlock" b WHERE b."lessonPlanId" = page."lessonPlanId"), '[]') AS blocks
      FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) AS o(id)
      CROSS JOIN LATERAL (
        SELECT "createdBy", "lessonPlanId", title, topic, "ageGroupId", "skillCode",
               "durationMinutes", status, revision, "createdAt", "updatedAt"
        FROM "LessonPlan" WHERE "createdBy" = o.id::uuid
        ORDER BY "updatedAt" DESC, "lessonPlanId" ASC LIMIT 50
      ) AS page
      LEFT JOIN "AgeGroup" a ON a."ageGroupId" = page."ageGroupId"
      LEFT JOIN "Skill" s ON s."skillCode" = page."skillCode"
      ORDER BY page."updatedAt" DESC, page."lessonPlanId" ASC
    `;
    const lists = new Map<string, LessonPlanSummaryRow[]>();
    for (const { createdBy, ...plan } of rows) {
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

  // One snapshot for the owner, labels, blocks and games, including archived games.
  private readonly details = batchReads<
    { owner: string; plan: string }, LessonPlanRow | null
  >(async (keys) => {
    const rows = await this.prisma.rows<LessonPlanRow & { idx: number }>`
      SELECT q.idx, p."lessonPlanId", p.title, p.topic, p."domainCode", p."activityName", p."subTopic",
             p."ageGroupId", p."skillCode", p."durationMinutes", p.status, p.revision, p."createdAt",
             p."updatedAt", p.objectives, p.preparation, p.evaluation, p."sourceLessonPlanId",
             json_build_object('fullName', u."fullName") AS editor,
             CASE WHEN a.name IS NOT NULL THEN json_build_object('name', a.name) END AS "ageGroup",
             CASE WHEN s.name IS NOT NULL THEN json_build_object('name', s.name) END AS skill,
             COALESCE((
               SELECT json_agg(json_build_object(
                 'blockId', b."blockId", 'position', b.position, 'title', b.title,
                 'instruction', b.instruction, 'durationMinutes', b."durationMinutes",
                 'versionId', b."versionId", 'version', CASE WHEN v."versionId" IS NOT NULL THEN
                   json_build_object('versionId', v."versionId", 'versionNumber', v."versionNumber",
                     'status', v.status, 'gameType', v."gameType", 'activity', json_build_object('name', g.name))
                 END) ORDER BY b.position)
               FROM "LessonBlock" b
               LEFT JOIN "ActivityVersion" v ON v."versionId" = b."versionId"
               LEFT JOIN "Activity" g ON g."activityId" = v."activityId"
               WHERE b."lessonPlanId" = p."lessonPlanId"
             ), '[]') AS blocks
      FROM jsonb_to_recordset(${JSON.stringify(keys.map((k, idx) => ({ ...k, idx })))}::jsonb)
        AS q(idx int, owner uuid, plan uuid)
      JOIN "LessonPlan" p ON p."lessonPlanId" = q.plan AND p."createdBy" = q.owner
      JOIN "User" u ON u."userId" = p."updatedBy"
      LEFT JOIN "AgeGroup" a ON a."ageGroupId" = p."ageGroupId"
      LEFT JOIN "Skill" s ON s."skillCode" = p."skillCode"
    `;
    const result = keys.map((): LessonPlanRow | null => null);
    for (const { idx, ...row } of rows) result[idx] = row;
    return result;
  });

  find(ownerId: string, lessonPlanId: string) {
    return this.details({ owner: ownerId, plan: lessonPlanId });
  }

  // An empty progression has no game references to validate. Guard the update
  // with both ownership and revision, and remove old blocks in the same statement.
  async saveDraft(owner: string, id: string, revision: number, data: LessonPlanData) {
    if (data.status !== 'DRAFT' || data.blocks.length) throw new Error('Expected a draft without blocks');
    const [row] = await this.prisma.rows<LessonPlanRow>`
      WITH saved AS (
        UPDATE "LessonPlan" AS p SET
          title = ${data.title}, topic = ${data.topic}, "domainCode" = ${data.domainCode},
          "activityName" = ${data.activityName}, "subTopic" = ${data.subTopic},
          "ageGroupId" = ${data.ageGroupId}, "skillCode" = ${data.skillCode},
          "durationMinutes" = ${data.durationMinutes}, objectives = ${data.objectives},
          preparation = ${data.preparation}, evaluation = ${data.evaluation},
          status = 'DRAFT', revision = p.revision + 1, "updatedAt" = clock_timestamp(),
          "updatedBy" = p."createdBy"
        WHERE p."createdBy" = ${owner}::uuid AND p."lessonPlanId" = ${id}::uuid
          AND p.revision = ${revision}::bigint
          AND (${data.ageGroupId}::text IS NULL OR EXISTS
              (SELECT 1 FROM "AgeGroup" WHERE "ageGroupId" = ${data.ageGroupId}))
          AND (${data.skillCode}::text IS NULL OR EXISTS
              (SELECT 1 FROM "Skill" WHERE "skillCode" = ${data.skillCode}))
        RETURNING p.*
      ), cleared AS (
        DELETE FROM "LessonBlock" b USING saved
        WHERE b."lessonPlanId" = saved."lessonPlanId"
      )
      SELECT p.*, '[]'::json AS blocks, json_build_object('fullName', u."fullName") AS editor,
             CASE WHEN a.name IS NOT NULL THEN json_build_object('name', a.name) END AS "ageGroup",
             CASE WHEN s.name IS NOT NULL THEN json_build_object('name', s.name) END AS skill
      FROM saved p JOIN "User" u ON u."userId" = p."updatedBy"
      LEFT JOIN "AgeGroup" a ON a."ageGroupId" = p."ageGroupId"
      LEFT JOIN "Skill" s ON s."skillCode" = p."skillCode"
    `;
    return row ?? null;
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
        where: { lessonPlanId, createdBy: editorId, revision },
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
