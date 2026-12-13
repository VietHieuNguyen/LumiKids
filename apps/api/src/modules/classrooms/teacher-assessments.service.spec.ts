import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import type { Principal } from '../../common/security/principal.js';
import type { ClassroomsRepository } from './classrooms.repository.js';
import type { ClassroomsService } from './classrooms.service.js';
import type { TeacherAssessmentsRepository } from './teacher-assessments.repository.js';
import { TeacherAssessmentsService } from './teacher-assessments.service.js';

const teacher: Principal = {
  userId: randomUUID(),
  fullName: 'Cô Lan',
  email: 'lan@example.test',
  phone: '',
  address: '',
  status: 'ACTIVE',
  roles: ['ROLE_TEACHER'],
  permissions: ['READ_OWN_CLASSROOMS'],
};

function row(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    assessmentId: randomUUID(),
    childId: randomUUID(),
    classId: randomUUID(),
    authorId: teacher.userId,
    scope: 'CRITERION',
    skillCode: null,
    criterionCode: '43',
    periodStart: new Date('2026-11-01T00:00:00.000Z'),
    periodEnd: new Date('2026-11-30T00:00:00.000Z'),
    content: 'Bé đếm đến 10 đúng.',
    status: 'DRAFT',
    publishedAt: null,
    createdAt: new Date('2026-11-28T01:00:00.000Z'),
    updatedAt: new Date('2026-11-28T01:00:00.000Z'),
    author: { fullName: 'Cô Lan' },
    _count: { revisions: 0 },
    ...overrides,
  };
}

function setup(options: { disabled?: boolean; inClass?: boolean; enrolledIn?: string | null; note?: ReturnType<typeof row> | null; noteClass?: string }) {
  const classId = randomUUID();
  const childId = randomUUID();
  // A supplied note is taken as the child's note in this class unless the test names another class (BR-03).
  const current = options.note === undefined ? row({ classId, childId }) : options.note === null ? null : { ...options.note, childId, classId: options.noteClass ?? classId };
  const classrooms = { requireTeacherOf: vi.fn((): Promise<void> => (options.inClass === false ? Promise.reject(new NotFoundException()) : Promise.resolve())) };
  const enrollments = {
    findCurrentEnrollment: vi.fn(() =>
      Promise.resolve(options.enrolledIn === null ? null : { classId: options.enrolledIn ?? classId, child: { status: options.disabled ? 'DISABLED' : 'ACTIVE' }, startedAt: new Date() }),
    ),
  };
  const repository = {
    list: vi.fn(() => Promise.resolve([current].filter(Boolean))),
    find: vi.fn(() => Promise.resolve(current)),
    revisions: vi.fn(() => Promise.resolve([])),
    create: vi.fn((data: Record<string, unknown>) => Promise.resolve(row({ ...data, status: 'DRAFT' }))),
    update: vi.fn((id: string, patch: Record<string, unknown>) => Promise.resolve(row({ ...current, ...patch, assessmentId: id }))),
    publish: vi.fn(() => Promise.resolve(true)),
    deleteDraft: vi.fn(() => Promise.resolve(true)),
  };
  const service = new TeacherAssessmentsService(
    repository as unknown as TeacherAssessmentsRepository,
    classrooms as unknown as ClassroomsService,
    enrollments as unknown as ClassroomsRepository,
  );
  return { service, repository, classId, childId, current };
}

describe('TeacherAssessmentsService (FR-3.1)', () => {
  it('answers 404 for a teacher outside the class', async () => {
    const { service, classId, childId } = setup({ inClass: false });
    await expect(service.list(teacher, classId, childId)).rejects.toThrow(NotFoundException);
  });

  it('answers 404 when the child is no longer enrolled in that class', async () => {
    const { service, classId, childId } = setup({ enrolledIn: randomUUID() });
    await expect(service.list(teacher, classId, childId)).rejects.toThrow(NotFoundException);
    const none = setup({ enrolledIn: null });
    await expect(none.service.create(teacher, none.classId, none.childId, {
      criterionCode: '43', periodStart: '2026-11-01', periodEnd: '2026-11-30', content: 'x',
    })).rejects.toThrow(NotFoundException);
  });

  it('preserves history but refuses to write for an inactive profile', async () => {
    const { service, repository, classId, childId } = setup({ disabled: true });
    expect(await service.list(teacher, classId, childId)).toHaveLength(1);
    await expect(service.create(teacher, classId, childId, {
      criterionCode: '43', periodStart: '2026-11-01', periodEnd: '2026-11-30', content: 'Bé đếm.',
    })).rejects.toMatchObject({ publicCode: 'CHILD_DISABLED' });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('creates a draft that stores the author and the class the child is in', async () => {
    const { service, repository, classId, childId } = setup({});
    const created = await service.create(teacher, classId, childId, {
      criterionCode: '43', periodStart: '2026-11-01', periodEnd: '2026-11-30', content: 'Bé đếm đến 10.',
    });
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ classId, childId, authorId: teacher.userId }));
    expect(created.status).toBe('DRAFT');
  });

  it('refuses an edit of a published note without a reason, and keeps the replaced values when given one', async () => {
    const published = row({ status: 'PUBLISHED', publishedAt: new Date() });
    const { service, repository, classId, childId } = setup({ note: published });
    await expect(service.update(teacher, classId, childId, published.assessmentId, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', content: 'Mới' }))
      .rejects.toMatchObject({ publicCode: 'ASSESSMENT_REASON_REQUIRED' });
    expect(repository.update).not.toHaveBeenCalled();

    await service.update(teacher, classId, childId, published.assessmentId, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', content: 'Mới', reason: 'Bổ sung sau quan sát' });
    expect(repository.update).toHaveBeenCalledWith(
      published.assessmentId,
      { content: 'Mới' },
      expect.objectContaining({ reason: 'Bổ sung sau quan sát', previous: expect.objectContaining({ content: published.content, status: 'PUBLISHED' }) }),
    );
  });

  it('edits a draft without a reason', async () => {
    const { service, repository, classId, childId, current } = setup({});
    await service.update(teacher, classId, childId, current!.assessmentId, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', content: 'Sửa nháp' });
    expect(repository.update).toHaveBeenCalledOnce();
  });

  it('rejects a period that ends before it starts', async () => {
    const { service, classId, childId, current } = setup({});
    await expect(service.update(teacher, classId, childId, current!.assessmentId, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', periodStart: '2026-12-02' }))
      .rejects.toMatchObject({ publicCode: 'ASSESSMENT_PERIOD_INVALID' });
  });

  it('locks evidence metadata and rejects an outdated review before writing', async () => {
    const { service, classId, childId, current, repository } = setup({ note: row({ evidence: { invalid: true } }) });
    const id = current!.assessmentId;
    const expectedUpdatedAt = current!.updatedAt.toISOString();
    await expect(service.update(teacher, classId, childId, id, { expectedUpdatedAt, criterionCode: '44' })).rejects.toThrow('phạm vi');
    await expect(service.update(teacher, classId, childId, id, { expectedUpdatedAt, periodEnd: '2026-12-01' })).rejects.toThrow('phạm vi');
    await expect(service.publish(teacher, classId, childId, id, expectedUpdatedAt)).rejects.toThrow('Bằng chứng');
    await expect(service.update(teacher, classId, childId, id, { expectedUpdatedAt: new Date(0).toISOString(), content: 'X' })).rejects.toThrow('đã thay đổi');
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.publish).not.toHaveBeenCalled();
  });

  it('publishes only the reviewed draft version once', async () => {
    const { service, repository, classId, childId, current } = setup({});
    repository.publish.mockResolvedValueOnce(false);
    await expect(service.publish(teacher, classId, childId, current!.assessmentId, '2026-11-28T01:00:00.000Z'))
      .rejects.toMatchObject({ publicCode: 'ASSESSMENT_NOT_DRAFT' });

    const publishedRow = row({ ...current, status: 'PUBLISHED', publishedAt: new Date() });
    repository.find.mockResolvedValueOnce(current).mockResolvedValueOnce(publishedRow);
    const result = await service.publish(teacher, classId, childId, current!.assessmentId, '2026-11-28T01:00:00.000Z');
    expect(result.status).toBe('PUBLISHED');
    expect(repository.publish).toHaveBeenCalledWith(current!.assessmentId, expect.any(Date), current!.updatedAt, teacher.userId);
  });

  it('deletes drafts only; a published note stays', async () => {
    const draft = setup({});
    await expect(draft.service.remove(teacher, draft.classId, draft.childId, draft.current!.assessmentId)).resolves.toEqual({ deleted: true });

    const published = setup({ note: row({ status: 'PUBLISHED' }) });
    await expect(published.service.remove(teacher, published.classId, published.childId, published.current!.assessmentId))
      .rejects.toMatchObject({ publicCode: 'ASSESSMENT_PUBLISHED_NOT_DELETABLE' });
    expect(published.repository.deleteDraft).not.toHaveBeenCalled();
  });

  it('returns 404 for a note that belongs to another child', async () => {
    const { service, classId, childId } = setup({ note: null });
    await expect(service.detail(teacher, classId, childId, randomUUID())).rejects.toThrow(NotFoundException);
  });

  it('creates SKILL and OVERALL notes cleanly without requiring criterionCode', async () => {
    const { service, repository, classId, childId } = setup({});
    const skillNote = await service.create(teacher, classId, childId, {
      scope: 'SKILL',
      skillCode: '15',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      content: 'Bé đạt chuẩn 15 tốt.',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'SKILL', skillCode: '15', criterionCode: null }),
    );
    expect(skillNote.scope).toBe('SKILL');
    expect(skillNote.skillCode).toBe('15');

    const overallNote = await service.create(teacher, classId, childId, {
      scope: 'OVERALL',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      content: 'Nhận xét tổng quan tháng 11.',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'OVERALL', skillCode: null, criterionCode: null }),
    );
    expect(overallNote.scope).toBe('OVERALL');
  });

  it('shows a parent only published notes, never drafts', async () => {
    const { service, repository, childId } = setup({});
    repository.list.mockResolvedValueOnce([
      row({ status: 'DRAFT', content: 'nháp' }),
      row({ status: 'PUBLISHED', content: 'đã phát hành' }),
    ] as never);
    const visible = await service.listPublished(childId);
    expect(visible.map((note) => note.content)).toEqual(['đã phát hành']);
    expect(visible[0]).not.toHaveProperty('revisions');
  });
});

describe('TeacherAssessmentsService — note class scope (BR-03)', () => {
  it('shows only the published text of a previous class without draft revisions', async () => {
    const { service, repository, classId, childId, current } = setup({
      note: row({ status: 'PUBLISHED', _count: { revisions: 2 } }),
      noteClass: randomUUID(),
    });
    const list = await service.list(teacher, classId, childId);
    expect(repository.list).toHaveBeenCalledWith(childId, classId);
    expect(list[0].revisionCount).toBe(0);
    const id = current!.assessmentId;
    expect(await service.detail(teacher, classId, childId, id)).toMatchObject({
      content: current!.content, revisionCount: 0, revisions: [],
    });
    expect(repository.revisions).not.toHaveBeenCalled();
    await expect(service.update(teacher, classId, childId, id, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', content: 'x', reason: 'edit' })).rejects.toThrow(NotFoundException);
  });

  it('refuses to edit, publish or delete a note written in a previous class of the same child', async () => {
    const previousClass = randomUUID();
    const { service, repository, classId, childId, current } = setup({
      note: row({ status: 'DRAFT' }),
      noteClass: previousClass,
    });
    const noteId = current!.assessmentId;
    await expect(service.detail(teacher, classId, childId, noteId)).rejects.toThrow(NotFoundException);
    await expect(service.update(teacher, classId, childId, noteId, { expectedUpdatedAt: '2026-11-28T01:00:00.000Z', content: 'x' })).rejects.toThrow(NotFoundException);
    await expect(service.publish(teacher, classId, childId, noteId, '2026-11-28T01:00:00.000Z')).rejects.toThrow(NotFoundException);
    await expect(service.remove(teacher, classId, childId, noteId)).rejects.toThrow(NotFoundException);
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.publish).not.toHaveBeenCalled();
    expect(repository.deleteDraft).not.toHaveBeenCalled();
  });
});
