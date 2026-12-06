import { BadRequestException, ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createCriterionSchema, createSkillSchema, createTopicSchema } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import type { AuditService } from '../audit/audit.service.js';
import type { CurriculumRepository } from './curriculum.repository.js';
import { CurriculumService } from './curriculum.service.js';

const admin: Principal = {
  userId: randomUUID(),
  fullName: 'Quản trị',
  email: 'admin@example.test',
  phone: '',
  address: '',
  status: 'ACTIVE',
  roles: ['ROLE_ADMIN'],
  permissions: ['MANAGE_CLASSROOMS'],
};

function setup() {
  const emptyCatalog = { skills: [], topics: [], activities: [] };
  const repository = {
    list: vi.fn(() => Promise.resolve([])),
    ageGroups: vi.fn(() => Promise.resolve([])),
    adminCatalog: vi.fn(() => Promise.resolve(emptyCatalog)),
    findSkill: vi.fn(),
    createSkill: vi.fn(),
    updateSkill: vi.fn(),
    deleteSkill: vi.fn(),
    findCriterion: vi.fn(),
    createCriterion: vi.fn(),
    updateCriterion: vi.fn(),
    deleteCriterion: vi.fn(),
    findTopic: vi.fn(),
    createTopic: vi.fn(),
    updateTopic: vi.fn(),
    deleteTopic: vi.fn(),
  };
  const audit = { record: vi.fn(() => Promise.resolve()) };
  const service = new CurriculumService(
    repository as unknown as CurriculumRepository,
    audit as unknown as AuditService,
  );
  return { service, repository, audit };
}

describe('CurriculumService — Admin catalog management (FR-1.6)', () => {
  it('AC-01: rejects missing required fields and duplicate codes', async () => {
    expect(createSkillSchema.safeParse({ skillCode: '', name: 'A', description: 'B' }).success).toBe(false);
    expect(createCriterionSchema.safeParse({ criterionCode: '55', skillCode: '', description: 'B' }).success).toBe(false);
    expect(createTopicSchema.safeParse({ code: 'bad code!', name: 'A' }).success).toBe(false);

    const { service, repository } = setup();
    repository.createSkill.mockRejectedValueOnce({ code: 'P2002' });
    await expect(
      service.createSkill(admin, {
        skillCode: '15',
        name: 'Trùng',
        description: 'Trùng mã',
        domainCode: 'COGNITIVE',
        displayOrder: 1,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('AC-02: blocks deleting referenced skills or criteria, allowing deletion only when unreferenced', async () => {
    const { service, repository, audit } = setup();
    repository.findSkill.mockResolvedValueOnce({
      skillCode: '15',
      domainCode: 'COGNITIVE',
      _count: { criterions: 3, lessonPlans: 0, states: 0 },
    });
    await expect(service.deleteSkill(admin, '15')).rejects.toBeInstanceOf(ConflictException);
    expect(repository.deleteSkill).not.toHaveBeenCalled();

    repository.findCriterion.mockResolvedValueOnce({
      criterionCode: '42',
      skill: { domainCode: 'COGNITIVE', status: 'ACTIVE' },
      _count: { versions: 0, activities: 1, evaluations: 5, states: 2, adaptiveStates: 1 },
    });
    await expect(service.deleteCriterion(admin, '42')).rejects.toBeInstanceOf(ConflictException);
    expect(repository.deleteCriterion).not.toHaveBeenCalled();

    repository.findCriterion.mockResolvedValueOnce({
      criterionCode: '99',
      skill: { domainCode: 'COGNITIVE', status: 'ACTIVE' },
      _count: { versions: 0, activities: 0, evaluations: 0, states: 0, adaptiveStates: 0 },
    });
    await service.deleteCriterion(admin, '99');
    expect(repository.deleteCriterion).toHaveBeenCalledWith('99');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CATALOG_CRITERION_DELETED', targetId: '99' }),
    );
  });

  it('AC-03 & TLCN scope: keeps non-cognitive entries INACTIVE and records version updates in audit', async () => {
    const { service, repository, audit } = setup();
    repository.createSkill.mockResolvedValueOnce({
      skillCode: 'P1',
      domainCode: 'PHYSICAL',
      status: 'INACTIVE',
    });
    await service.createSkill(admin, {
      skillCode: 'P1',
      name: 'Vận động thô',
      description: 'Mở rộng sau TLCN',
      domainCode: 'PHYSICAL',
      displayOrder: 10,
    });
    expect(repository.createSkill).toHaveBeenCalledWith(expect.anything(), 'INACTIVE');

    repository.findSkill.mockResolvedValueOnce({
      skillCode: 'P1',
      domainCode: 'PHYSICAL',
      status: 'INACTIVE',
      _count: { criterions: 0, lessonPlans: 0, states: 0 },
    });
    await expect(
      service.updateSkill(admin, 'P1', { status: 'ACTIVE' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof BadRequestException && !/tlcn/i.test(err.message),
    );

    repository.findCriterion.mockResolvedValueOnce({
      criterionCode: '42',
      skill: { domainCode: 'COGNITIVE', status: 'ACTIVE' },
      _count: { versions: 1, activities: 1, evaluations: 1, states: 1, adaptiveStates: 1 },
    });
    repository.updateCriterion.mockResolvedValueOnce({
      criterionCode: '42',
      version: 2,
      status: 'ACTIVE',
    });
    await service.updateCriterion(admin, '42', { description: 'Mô tả cập nhật' });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CATALOG_CRITERION_UPDATED',
        targetId: '42',
        detail: { version: 2, status: 'ACTIVE' },
      }),
    );
  });
});
