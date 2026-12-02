import { Injectable } from '@nestjs/common';
import type {
  CreateCriterionInput,
  CreateSkillInput,
  CreateTopicInput,
  UpdateCriterionInput,
  UpdateSkillInput,
  UpdateTopicInput,
} from '@lumikids/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CurriculumRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Active cognitive curriculum for authoring, lesson plans, and gameplay. */
  list() {
    return this.prisma.skill.findMany({
      where: { status: 'ACTIVE', domainCode: 'COGNITIVE' },
      orderBy: [{ displayOrder: 'asc' }, { skillCode: 'asc' }],
      include: {
        criterions: {
          where: { status: 'ACTIVE' },
          orderBy: [{ displayOrder: 'asc' }, { criterionCode: 'asc' }],
        },
      },
    });
  }

  ageGroups() {
    return this.prisma.ageGroup.findMany({
      orderBy: { displayOrder: 'asc' },
      select: { ageGroupId: true, name: true, minAge: true, maxAge: true },
    });
  }

  // ---------- FR-1.6 Admin catalog management ----------

  async adminCatalog() {
    const [skills, topics, activities] = await Promise.all([
      this.prisma.skill.findMany({
        orderBy: [{ displayOrder: 'asc' }, { skillCode: 'asc' }],
        include: {
          _count: {
            select: { criterions: true, lessonPlans: true, states: true },
          },
          criterions: {
            orderBy: [{ displayOrder: 'asc' }, { criterionCode: 'asc' }],
            include: {
              _count: {
                select: {
                  versions: true,
                  activities: true,
                  evaluations: true,
                  states: true,
                  adaptiveStates: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.catalogTopic.findMany({
        orderBy: [{ displayOrder: 'asc' }, { code: 'asc' }],
      }),
      this.prisma.activity.findMany({
        orderBy: { activityId: 'asc' },
        include: {
          _count: {
            select: {
              versions: { where: { status: 'ACTIVE', scope: 'LIBRARY' } },
            },
          },
        },
      }),
    ]);
    return { skills, topics, activities };
  }

  findSkill(skillCode: string) {
    return this.prisma.skill.findUnique({
      where: { skillCode },
      include: {
        _count: {
          select: { criterions: true, lessonPlans: true, states: true },
        },
      },
    });
  }

  createSkill(input: CreateSkillInput, status: 'ACTIVE' | 'INACTIVE') {
    return this.prisma.skill.create({
      data: {
        skillCode: input.skillCode,
        name: input.name,
        description: input.description,
        domainCode: input.domainCode,
        status,
        displayOrder: input.displayOrder,
      },
    });
  }

  updateSkill(skillCode: string, input: UpdateSkillInput) {
    return this.prisma.skill.update({
      where: { skillCode },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        version: { increment: 1 },
      },
    });
  }

  deleteSkill(skillCode: string) {
    return this.prisma.skill.delete({ where: { skillCode } });
  }

  findCriterion(criterionCode: string) {
    return this.prisma.assessmentCriterion.findUnique({
      where: { criterionCode },
      include: {
        skill: { select: { domainCode: true, status: true } },
        _count: {
          select: {
            versions: true,
            activities: true,
            evaluations: true,
            states: true,
            adaptiveStates: true,
          },
        },
      },
    });
  }

  createCriterion(input: CreateCriterionInput, status: 'ACTIVE' | 'INACTIVE') {
    return this.prisma.assessmentCriterion.create({
      data: {
        criterionCode: input.criterionCode,
        skillCode: input.skillCode,
        description: input.description,
        status,
        displayOrder: input.displayOrder,
      },
    });
  }

  updateCriterion(criterionCode: string, input: UpdateCriterionInput) {
    return this.prisma.assessmentCriterion.update({
      where: { criterionCode },
      data: {
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        version: { increment: 1 },
      },
    });
  }

  deleteCriterion(criterionCode: string) {
    return this.prisma.assessmentCriterion.delete({ where: { criterionCode } });
  }

  findTopic(topicId: string) {
    return this.prisma.catalogTopic.findUnique({ where: { topicId } });
  }

  createTopic(input: CreateTopicInput, status: 'ACTIVE' | 'INACTIVE') {
    return this.prisma.catalogTopic.create({
      data: {
        code: input.code.toUpperCase(),
        name: input.name,
        description: input.description,
        domainCode: input.domainCode,
        status,
        displayOrder: input.displayOrder,
      },
    });
  }

  updateTopic(topicId: string, input: UpdateTopicInput) {
    return this.prisma.catalogTopic.update({
      where: { topicId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      },
    });
  }

  deleteTopic(topicId: string) {
    return this.prisma.catalogTopic.delete({ where: { topicId } });
  }
}
