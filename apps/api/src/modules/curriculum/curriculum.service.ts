import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LEARNING_DOMAINS,
  adminCurriculumCatalogSchema,
  curriculumSchema,
} from '@lumikids/shared';
import type {
  AdminCurriculumCatalog,
  CreateCriterionInput,
  CreateSkillInput,
  CreateTopicInput,
  LearningDomainCode,
  UpdateCriterionInput,
  UpdateSkillInput,
  UpdateTopicInput,
} from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { AuditService } from '../audit/audit.service.js';
import { CurriculumRepository } from './curriculum.repository.js';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

const TLCN_DOMAIN_ERROR =
  'Trong phạm vi TLCN chỉ kích hoạt danh mục thuộc lĩnh vực Nhận thức (COGNITIVE).';

@Injectable()
export class CurriculumService {
  constructor(
    private readonly repository: CurriculumRepository,
    private readonly audit: AuditService,
  ) {}

  async list() {
    return curriculumSchema.parse(await this.repository.list());
  }

  /** Age groups for authoring, lesson plans and family picks (same list the admin sees). */
  ageGroups() {
    return this.repository.ageGroups();
  }

  async requireCodes(codes: string[]) {
    const catalog = await this.list();
    const available = new Set(
      catalog.flatMap((skill) => skill.criterions.map((c) => c.criterionCode)),
    );
    if (!codes.length || codes.some((code) => !available.has(code)))
      throw new BadRequestException(
        'Chỉ số đã chọn không có trong danh mục hiện hành.',
      );
  }

  // ---------- FR-1.6 Admin catalog management ----------

  async adminCatalog(): Promise<AdminCurriculumCatalog> {
    const { skills, topics, activities } = await this.repository.adminCatalog();
    return adminCurriculumCatalogSchema.parse({
      domains: LEARNING_DOMAINS.map((domain) => ({
        ...domain,
        skillCount: skills.filter((s) => s.domainCode === domain.code).length,
        topicCount: topics.filter((t) => t.domainCode === domain.code).length,
      })),
      skills: skills.map((skill) => ({
        skillCode: skill.skillCode,
        name: skill.name,
        description: skill.description,
        domainCode: skill.domainCode as LearningDomainCode,
        status: skill.status,
        version: skill.version,
        displayOrder: skill.displayOrder,
        referenceCount:
          skill._count.criterions + skill._count.lessonPlans + skill._count.states,
        criterions: skill.criterions.map((criterion) => ({
          criterionCode: criterion.criterionCode,
          skillCode: criterion.skillCode,
          description: criterion.description,
          status: criterion.status,
          version: criterion.version,
          displayOrder: criterion.displayOrder,
          referenceCount:
            criterion._count.versions +
            criterion._count.activities +
            criterion._count.evaluations +
            criterion._count.states +
            criterion._count.adaptiveStates,
        })),
      })),
      topics: topics.map((topic) => ({
        topicId: topic.topicId,
        code: topic.code,
        name: topic.name,
        description: topic.description,
        domainCode: topic.domainCode as LearningDomainCode,
        status: topic.status,
        displayOrder: topic.displayOrder,
      })),
      activityTemplates: activities.map((activity) => ({
        activityId: activity.activityId,
        name: activity.name,
        description: activity.description,
        gameType: activity.gameType,
        criterionCode: activity.criterionCode,
        activeVersionCount: activity._count.versions,
      })),
    });
  }

  async createSkill(actor: Principal, input: CreateSkillInput) {
    // FR-1.6: non-cognitive domains stay INACTIVE for post-TLCN expansion.
    const status = input.domainCode === 'COGNITIVE' ? 'ACTIVE' : 'INACTIVE';
    try {
      const created = await this.repository.createSkill(input, status);
      await this.audit.record({
        actorUserId: actor.userId,
        action: 'CATALOG_SKILL_CREATED',
        targetType: 'Skill',
        targetId: created.skillCode,
        detail: { domainCode: created.domainCode, status },
      });
      return this.adminCatalog();
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException('Mã chuẩn đã tồn tại trong danh mục.');
      throw error;
    }
  }

  async updateSkill(actor: Principal, skillCode: string, input: UpdateSkillInput) {
    const existing = await this.repository.findSkill(skillCode);
    if (!existing) throw new NotFoundException('Không tìm thấy chuẩn.');
    if (input.status === 'ACTIVE' && existing.domainCode !== 'COGNITIVE')
      throw new BadRequestException(TLCN_DOMAIN_ERROR);
    const updated = await this.repository.updateSkill(skillCode, input);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_SKILL_UPDATED',
      targetType: 'Skill',
      targetId: skillCode,
      detail: { version: updated.version, status: updated.status },
    });
    return this.adminCatalog();
  }

  async deleteSkill(actor: Principal, skillCode: string) {
    const existing = await this.repository.findSkill(skillCode);
    if (!existing) throw new NotFoundException('Không tìm thấy chuẩn.');
    const refs =
      existing._count.criterions +
      existing._count.lessonPlans +
      existing._count.states;
    if (refs > 0)
      throw new ConflictException(
        'Chuẩn đang được tham chiếu, chỉ được ngừng sử dụng để bảo toàn lịch sử.',
      );
    await this.repository.deleteSkill(skillCode);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_SKILL_DELETED',
      targetType: 'Skill',
      targetId: skillCode,
      detail: {},
    });
    return this.adminCatalog();
  }

  async createCriterion(actor: Principal, input: CreateCriterionInput) {
    const skill = await this.repository.findSkill(input.skillCode);
    if (!skill) throw new NotFoundException('Chuẩn mục tiêu không tồn tại.');
    const status = skill.domainCode === 'COGNITIVE' ? 'ACTIVE' : 'INACTIVE';
    try {
      const created = await this.repository.createCriterion(input, status);
      await this.audit.record({
        actorUserId: actor.userId,
        action: 'CATALOG_CRITERION_CREATED',
        targetType: 'AssessmentCriterion',
        targetId: created.criterionCode,
        detail: { skillCode: created.skillCode, status },
      });
      return this.adminCatalog();
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException('Mã chỉ số đã tồn tại trong danh mục.');
      throw error;
    }
  }

  async updateCriterion(
    actor: Principal,
    criterionCode: string,
    input: UpdateCriterionInput,
  ) {
    const existing = await this.repository.findCriterion(criterionCode);
    if (!existing) throw new NotFoundException('Không tìm thấy chỉ số.');
    if (input.status === 'ACTIVE' && existing.skill.domainCode !== 'COGNITIVE')
      throw new BadRequestException(TLCN_DOMAIN_ERROR);
    const updated = await this.repository.updateCriterion(criterionCode, input);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_CRITERION_UPDATED',
      targetType: 'AssessmentCriterion',
      targetId: criterionCode,
      detail: { version: updated.version, status: updated.status },
    });
    return this.adminCatalog();
  }

  async deleteCriterion(actor: Principal, criterionCode: string) {
    const existing = await this.repository.findCriterion(criterionCode);
    if (!existing) throw new NotFoundException('Không tìm thấy chỉ số.');
    const refs =
      existing._count.versions +
      existing._count.activities +
      existing._count.evaluations +
      existing._count.states +
      existing._count.adaptiveStates;
    if (refs > 0)
      throw new ConflictException(
        'Chỉ số đang được tham chiếu, chỉ được ngừng sử dụng để bảo toàn lịch sử.',
      );
    await this.repository.deleteCriterion(criterionCode);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_CRITERION_DELETED',
      targetType: 'AssessmentCriterion',
      targetId: criterionCode,
      detail: {},
    });
    return this.adminCatalog();
  }

  async createTopic(actor: Principal, input: CreateTopicInput) {
    const status = input.domainCode === 'COGNITIVE' ? 'ACTIVE' : 'INACTIVE';
    try {
      const created = await this.repository.createTopic(input, status);
      await this.audit.record({
        actorUserId: actor.userId,
        action: 'CATALOG_TOPIC_CREATED',
        targetType: 'CatalogTopic',
        targetId: created.topicId,
        detail: { code: created.code, domainCode: created.domainCode, status },
      });
      return this.adminCatalog();
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException('Mã chủ đề đã tồn tại trong danh mục.');
      throw error;
    }
  }

  async updateTopic(actor: Principal, topicId: string, input: UpdateTopicInput) {
    const existing = await this.repository.findTopic(topicId);
    if (!existing) throw new NotFoundException('Không tìm thấy chủ đề.');
    if (input.status === 'ACTIVE' && existing.domainCode !== 'COGNITIVE')
      throw new BadRequestException(TLCN_DOMAIN_ERROR);
    const updated = await this.repository.updateTopic(topicId, input);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_TOPIC_UPDATED',
      targetType: 'CatalogTopic',
      targetId: topicId,
      detail: { code: updated.code, status: updated.status },
    });
    return this.adminCatalog();
  }

  async deleteTopic(actor: Principal, topicId: string) {
    const existing = await this.repository.findTopic(topicId);
    if (!existing) throw new NotFoundException('Không tìm thấy chủ đề.');
    await this.repository.deleteTopic(topicId);
    await this.audit.record({
      actorUserId: actor.userId,
      action: 'CATALOG_TOPIC_DELETED',
      targetType: 'CatalogTopic',
      targetId: topicId,
      detail: { code: existing.code },
    });
    return this.adminCatalog();
  }
}
