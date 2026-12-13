import { createHash } from 'node:crypto';
import { draftSnapshotSchema, type DraftSnapshot } from '@lumikids/shared';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AssessmentSkillCode,
  CreateTeacherAssessmentInput,
  TeacherAssessment,
  TeacherAssessmentDetail,
  TeacherAssessmentScope,
  UpdateTeacherAssessmentInput,
} from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import type { Principal } from '../../common/security/principal.js';
import { ClassroomsRepository } from './classrooms.repository.js';
import { ClassroomsService } from './classrooms.service.js';
import {
  TeacherAssessmentsRepository,
  type AssessmentRow,
  type AssessmentSnapshot,
} from './teacher-assessments.repository.js';

const NOT_FOUND = 'Không tìm thấy nhận xét.';

const iso = (value: Date) => value.toISOString().slice(0, 10);

function normalizeTarget(
  scope: TeacherAssessmentScope,
  skillCode: string | null | undefined,
  criterionCode: string | null | undefined,
): { scope: TeacherAssessmentScope; skillCode: AssessmentSkillCode | null; criterionCode: string | null } {
  if (scope === 'OVERALL') {
    return { scope: 'OVERALL', skillCode: null, criterionCode: null };
  }
  if (scope === 'SKILL') {
    if (!skillCode || !['15', '16', '17', '18'].includes(skillCode)) {
      throw new BadRequestException('Chọn chuẩn phát triển (15–18).');
    }
    return { scope: 'SKILL', skillCode: skillCode as AssessmentSkillCode, criterionCode: null };
  }
  if (!criterionCode) {
    throw new BadRequestException('Chọn chỉ số nhận xét (42–52).');
  }
  return { scope: 'CRITERION', skillCode: null, criterionCode };
}

function view(row: AssessmentRow): TeacherAssessment {
  const scope: TeacherAssessmentScope = row.scope ?? (row.criterionCode ? 'CRITERION' : row.skillCode ? 'SKILL' : 'OVERALL');
  return {
    assessmentId: row.assessmentId,
    childId: row.childId,
    classId: row.classId,
    authorId: row.authorId,
    authorName: row.author.fullName, lastEditorName:row.lastEditor?.fullName??null, editedAt:row.editedAt?.toISOString()??null,
    scope,
    skillCode: (row.skillCode as AssessmentSkillCode | null) ?? null,
    criterionCode: row.criterionCode ?? null,
    periodStart: iso(row.periodStart),
    periodEnd: iso(row.periodEnd),
    content: row.content,
    status: row.status,
    publishedBy: row.publishedBy,
    publisherName: row.publisher?.fullName ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    revisionCount: row._count.revisions,
  };
}

/**
 * FR-3.1 for teachers. Only a teacher of the class where the child is enrolled now may read or write the
 * child's notes (BR-03). Anything else answers 404, so a note's existence is not revealed.
 */
@Injectable()
export class TeacherAssessmentsService {
  constructor(
    private readonly repository: TeacherAssessmentsRepository,
    private readonly classrooms: ClassroomsService,
    private readonly enrollments: ClassroomsRepository,
  ) {}

  private async requireChildInClass(teacher: Principal, classId: string, childId: string, writing = false) {
    await this.classrooms.requireTeacherOf(teacher, classId);
    const enrollment = await this.enrollments.findCurrentEnrollment(childId);
    if (!enrollment || enrollment.classId !== classId) throw new NotFoundException(NOT_FOUND);
    if (writing && enrollment.child?.status === 'DISABLED') throw new ApiProblem('CHILD_DISABLED');
  }

  /** A note belongs to the class it was written in (BR-03): another class's teacher gets NOT_FOUND. */
  private async requireNote(classId: string, childId: string, assessmentId: string) {
    const row = await this.repository.find(childId, assessmentId);
    if (!row || row.classId !== classId) throw new NotFoundException(NOT_FOUND);
    return row;
  }

  async list(teacher: Principal, classId: string, childId: string): Promise<TeacherAssessment[]> {
    await this.requireChildInClass(teacher, classId, childId);
    const rows = await this.repository.list(childId, classId);
    return rows.map((row) =>
      row.classId === classId ? { ...view(row), draftSource: draftSnapshotSchema.safeParse(row.evidence).data?.source, draftAgeGroup: draftSnapshotSchema.safeParse(row.evidence).data?.ageGroup } : { ...view(row), revisionCount: 0 },
    );
  }

  async detail(
    teacher: Principal,
    classId: string,
    childId: string,
    assessmentId: string,
  ): Promise<TeacherAssessmentDetail> {
    await this.requireChildInClass(teacher, classId, childId);
    const row = await this.repository.find(childId, assessmentId);
    if (!row) throw new NotFoundException(NOT_FOUND);
    if (row.classId !== classId) {
      // Previous revisions can contain private drafts, even after publication.
      if (row.status !== 'PUBLISHED') throw new NotFoundException(NOT_FOUND);
      return { ...view(row), revisionCount: 0, revisions: [] };
    }
    const snapshot = draftSnapshotSchema.safeParse(row.evidence).data;
    const evidence = snapshot && await this.repository.canReadEvidence(
      childId, classId, teacher.userId, snapshot.contexts.includes('HOME'),
    ) ? snapshot : undefined;
    const revisions = await this.repository.revisions(assessmentId);
    return {
      ...view(row),
      ...(evidence ? { evidence } : {}),
      revisions: revisions.map((revision) => ({
        revisionNo: revision.revisionNo,
        changedAt: revision.changedAt.toISOString(),
        changedByName: revision.changedByName,
        reason: revision.reason,
        previous: {
          scope: revision.previous.scope ?? (revision.previous.criterionCode ? 'CRITERION' : revision.previous.skillCode ? 'SKILL' : 'OVERALL'),
          skillCode: (revision.previous.skillCode as AssessmentSkillCode | null) ?? null,
          criterionCode: revision.previous.criterionCode ?? null,
          periodStart: String(revision.previous.periodStart).slice(0, 10),
          periodEnd: String(revision.previous.periodEnd).slice(0, 10),
          content: revision.previous.content,
          status: revision.previous.status,
        },
      })),
    };
  }

  async create(
    teacher: Principal,
    classId: string,
    childId: string,
    input: CreateTeacherAssessmentInput & { evidence?: DraftSnapshot },
  ): Promise<TeacherAssessment> {
    await this.requireChildInClass(teacher, classId, childId, true);
    const target = normalizeTarget(input.scope ?? 'CRITERION', input.skillCode, input.criterionCode);
    const row = await this.repository.create({
      childId,
      classId,
      authorId: teacher.userId,
      scope: target.scope,
      skillCode: target.skillCode,
      criterionCode: target.criterionCode,
      periodStart: new Date(`${input.periodStart}T00:00:00.000Z`),
      periodEnd: new Date(`${input.periodEnd}T00:00:00.000Z`),
      content: input.content,
      evidence: input.evidence,
      draftKey: input.evidence ? createHash('sha256').update(JSON.stringify([
        classId, childId, target.scope, target.skillCode, target.criterionCode,
        input.evidence.ageGroup, input.periodStart, input.periodEnd,
      ])).digest('hex') : undefined,
    });
    return view(row);
  }

  /**
   * Any edit keeps the replaced values. A published note needs a reason, since the official note is being
   * changed. Editing a note never changes SkillState or any adaptive decision.
   */
  async update(
    teacher: Principal,
    classId: string,
    childId: string,
    assessmentId: string,
    input: UpdateTeacherAssessmentInput,
  ): Promise<TeacherAssessment> {
    await this.requireChildInClass(teacher, classId, childId, true);
    const current = await this.requireNote(classId, childId, assessmentId);
    if (input.expectedUpdatedAt !== current.updatedAt.toISOString())
      throw new ConflictException('Nhận xét đã thay đổi. Hãy tải lại trước khi sửa.');
    const reason = input.reason ?? null;
    if (current.status === 'PUBLISHED' && !reason) throw new ApiProblem('ASSESSMENT_REASON_REQUIRED');

    const currentScope: TeacherAssessmentScope =
      current.scope ?? (current.criterionCode ? 'CRITERION' : current.skillCode ? 'SKILL' : 'OVERALL');
    const patch: Partial<AssessmentSnapshot> = {};
    if (input.scope !== undefined || input.skillCode !== undefined || input.criterionCode !== undefined) {
      const nextScope = input.scope ?? currentScope;
      const target = normalizeTarget(
        nextScope,
        input.skillCode !== undefined ? input.skillCode : current.skillCode,
        input.criterionCode !== undefined ? input.criterionCode : current.criterionCode,
      );
      patch.scope = target.scope;
      patch.skillCode = target.skillCode;
      patch.criterionCode = target.criterionCode;
    }
    if (input.content !== undefined) patch.content = input.content;
    if (input.periodStart !== undefined) patch.periodStart = new Date(`${input.periodStart}T00:00:00.000Z`);
    if (input.periodEnd !== undefined) patch.periodEnd = new Date(`${input.periodEnd}T00:00:00.000Z`);
    const start = patch.periodStart ?? current.periodStart;
    const end = patch.periodEnd ?? current.periodEnd;
    if (start > end) throw new ApiProblem('ASSESSMENT_PERIOD_INVALID');
    if (Object.keys(patch).length === 0) return view(current);

    if (current.evidence && (
      +start !== +current.periodStart || +end !== +current.periodEnd ||
      (patch.scope ?? currentScope) !== currentScope ||
      (patch.skillCode !== undefined && patch.skillCode !== current.skillCode) ||
      (patch.criterionCode !== undefined && patch.criterionCode !== current.criterionCode)
    )) throw new BadRequestException('Kỳ và phạm vi gắn với bằng chứng. Hãy tạo nhận xét mới nếu cần đổi.');
    const row = await this.repository.update(assessmentId, patch, {
      updatedAt: current.updatedAt,
      changedBy: teacher.userId,
      reason,
      previous: {
        scope: currentScope,
        skillCode: current.skillCode ?? null,
        criterionCode: current.criterionCode ?? null,
        periodStart: current.periodStart,
        periodEnd: current.periodEnd,
        content: current.content,
        status: current.status,
      },
    });
    return view(row);
  }

  /** Publishing makes the note the official one. Only a draft can be published. */
  async publish(
    teacher: Principal,
    classId: string,
    childId: string,
    assessmentId: string,
    expectedUpdatedAt: string,
  ): Promise<TeacherAssessment> {
    await this.requireChildInClass(teacher, classId, childId, true);
    const draft = await this.requireNote(classId, childId, assessmentId);
    if (draft.status !== 'DRAFT') throw new ApiProblem('ASSESSMENT_NOT_DRAFT');
    if (expectedUpdatedAt !== draft.updatedAt.toISOString()) throw new ConflictException('Nhận xét đã thay đổi. Hãy tải lại trước khi duyệt.');
    if (draft.evidence != null) {
      const snapshot = draftSnapshotSchema.safeParse(draft.evidence).data;
      if (!snapshot || snapshot.scope !== draft.scope || snapshot.code !== (draft.skillCode ?? draft.criterionCode ?? null)
        || snapshot.current.periodStart !== iso(draft.periodStart) || snapshot.current.periodEnd !== iso(draft.periodEnd))
        throw new BadRequestException('Bằng chứng không khớp. Hãy tạo lại nháp.');
    }
    if (!(await this.repository.publish(assessmentId, new Date(), new Date(expectedUpdatedAt), teacher.userId)))
      throw new ApiProblem('ASSESSMENT_NOT_DRAFT');
    const published = await this.requireNote(classId, childId, assessmentId);
    return view(published);
  }

  /** Parents see only published notes, never drafts or the edit history (FR-4.3). The caller checks the guardian link. */
  async listPublished(childId: string): Promise<TeacherAssessment[]> {
    return (await this.repository.list(childId))
      .filter((row) => row.status === 'PUBLISHED')
      .map(view);
  }

  /** Only a draft is deleted. A published note stays in the record, so its history is kept. */
  async remove(teacher: Principal, classId: string, childId: string, assessmentId: string) {
    await this.requireChildInClass(teacher, classId, childId, true);
    const row = await this.requireNote(classId, childId, assessmentId);
    if (row.status !== 'DRAFT') throw new ApiProblem('ASSESSMENT_PUBLISHED_NOT_DELETABLE');
    if (!(await this.repository.deleteDraft(assessmentId)))
      throw new ApiProblem('ASSESSMENT_PUBLISHED_NOT_DELETABLE');
    return { deleted: true };
  }
}
