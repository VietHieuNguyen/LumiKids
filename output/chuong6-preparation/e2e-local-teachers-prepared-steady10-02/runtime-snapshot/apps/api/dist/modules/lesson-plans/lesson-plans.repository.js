var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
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
};
const summarySelect = {
    ...summaryBaseSelect,
    ageGroup: { select: { name: true } },
    skill: { select: { name: true } },
    blocks: { select: { versionId: true } },
};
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
};
let LessonPlansRepository = class LessonPlansRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(ownerId, filter) {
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
        if (!rows.length)
            return [];
        const ageIds = [
            ...new Set(rows.flatMap((row) => (row.ageGroupId ? [row.ageGroupId] : []))),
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
        const ageById = new Map(ages.map((age) => [age.ageGroupId, { name: age.name }]));
        const skillById = new Map(skills.map((skill) => [skill.skillCode, { name: skill.name }]));
        const blocksById = new Map();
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
    find(ownerId, lessonPlanId) {
        return this.prisma.lessonPlan.findFirst({
            where: { lessonPlanId, createdBy: ownerId },
            select: detailSelect,
        });
    }
    ageGroupExists(ageGroupId) {
        return this.prisma.ageGroup.count({ where: { ageGroupId } });
    }
    skillExists(skillCode) {
        return this.prisma.skill.count({ where: { skillCode } });
    }
    async promptLabels(ageGroupId, skillCode) {
        const [ageGroup, skill] = await Promise.all([
            ageGroupId
                ? this.prisma.ageGroup.findUnique({
                    where: { ageGroupId },
                    select: { name: true },
                })
                : null,
            skillCode
                ? this.prisma.skill.findUnique({
                    where: { skillCode },
                    select: { name: true },
                })
                : null,
        ]);
        return { ageGroup: ageGroup?.name ?? null, skill: skill?.name ?? null };
    }
    async childNamesOfTeacher(userId) {
        const rows = await this.prisma.classroomEnrollment.findMany({
            where: { endedAt: null, classroom: { teachers: { some: { userId } } } },
            select: { child: { select: { fullName: true } } },
        });
        return rows.map((row) => row.child.fullName);
    }
    activeVersionIds(versionIds) {
        return this.prisma.activityVersion.findMany({
            where: {
                versionId: { in: [...versionIds] },
                status: 'ACTIVE',
                scope: 'LIBRARY',
            },
            select: { versionId: true },
        });
    }
    async create(ownerId, data, sourceLessonPlanId = null) {
        const { blocks, ...fields } = data;
        const row = await this.prisma.lessonPlan.create({
            data: {
                ...fields,
                sourceLessonPlanId,
                createdBy: ownerId,
                updatedBy: ownerId,
                blocks: {
                    create: blocks.map((block, position) => ({ ...block, position })),
                },
            },
            select: { lessonPlanId: true },
        });
        return row.lessonPlanId;
    }
    async save(lessonPlanId, editorId, revision, data) {
        const { blocks, ...fields } = data;
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.lessonPlan.updateMany({
                where: { lessonPlanId, revision },
                data: { ...fields, updatedBy: editorId, revision: { increment: 1 } },
            });
            if (updated.count !== 1)
                return false;
            await tx.lessonBlock.deleteMany({ where: { lessonPlanId } });
            if (blocks.length)
                await tx.lessonBlock.createMany({
                    data: blocks.map((block, position) => ({
                        ...block,
                        position,
                        lessonPlanId,
                    })),
                });
            return true;
        });
    }
    async remove(lessonPlanId) {
        await this.prisma.lessonPlan.delete({ where: { lessonPlanId } });
    }
};
LessonPlansRepository = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], LessonPlansRepository);
export { LessonPlansRepository };
//# sourceMappingURL=lesson-plans.repository.js.map