import { lockClass, lockForEnrollment } from './enrollment-lock.js';
import { SHARING_CONSENT_VERSION } from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import { Injectable } from '@nestjs/common';
import { teacherPlayEnrollment } from './teacher-play-access.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { batchReads } from '../../prisma/read-batch.js';
import { Prisma } from '../../generated/prisma/client.js';
import { adminWordFilters } from '../../common/admin/word-search.js';
import type { Gender } from '../../generated/prisma/enums.js';
import type { AdminChildFilter, AdminChildQuery, AdminClassroomQuery } from '@lumikids/shared';

const summaryInclude = {
  schoolYear: true,
  ageGroup: true,
  _count: {
    select: { teachers: true, enrollments: { where: { endedAt: null } } },
  },
} as const satisfies Prisma.ClassroomInclude;

const childSelect = {
  childId: true,
  fullName: true,
  dob: true,
  gender: true,
  status: true,
  loginCodeIssuedAt: true,
} as const satisfies Prisma.ChildSelect;

const directoryChildSelect = {
  ...childSelect,
  createdAt: true,
  _count: { select: { guardians: true } },
  enrollments: {
    where: { endedAt: null },
    take: 1,
    select: {
      startedAt: true,
      classroom: {
        select: {
          classId: true,
          className: true,
          schoolYear: { select: { name: true } },
          ageGroup: { select: { name: true } },
        },
      },
    },
  },
} as const satisfies Prisma.ChildSelect;

/**
 * FR-1.7 AC-02: school staff see school children only. A home profile that never joined a class belongs to
 * the family; support access is the only way staff reach it.
 */
export const schoolChildWhere: Prisma.ChildWhereInput = {
  OR: [{ origin: 'SCHOOL' }, { enrollments: { some: { endedAt: null } } }],
};

/** Names are sealed in the database, so name search runs on decrypted rows in memory (see nameWords). */
export function nameWords(query: string): string[] {
  return query.split(/\s+/).filter(Boolean).map((word) => word.toLowerCase());
}
export function matchesAllWords(fullName: string, words: readonly string[]): boolean {
  const name = fullName.toLowerCase();
  return words.every((word) => name.includes(word));
}

function childDirectoryWhere(filter: AdminChildFilter, includeHome = false): Prisma.ChildWhereInput {
  const and: Prisma.ChildWhereInput[] = includeHome ? [] : [schoolChildWhere];
  if (filter.classId === 'none') and.push({ enrollments: { none: { endedAt: null } } });
  else if (filter.classId) and.push({ enrollments: { some: { endedAt: null, classId: filter.classId } } });
  if (filter.managed === 'FAMILY') and.push({ guardians: { some: {} } });
  if (filter.managed === 'SCHOOL') and.push({ guardians: { none: {} } });
  if (filter.code === 'HAS') and.push({ loginCodeIssuedAt: { not: null } });
  if (filter.code === 'NONE') and.push({ loginCodeIssuedAt: null });
  if (filter.status) and.push({ status: filter.status });
  return { AND: and };
}

const detailInclude = {
  ...summaryInclude,
  teachers: {
    orderBy: { addedAt: 'asc' },
    select: {
      teacher: { select: { userId: true, fullName: true, email: true } },
    },
  },
  enrollments: {
    where: { endedAt: null },
    orderBy: { child: { fullName: 'asc' } },
    select: { startedAt: true, child: { select: childSelect } },
  },
} as const satisfies Prisma.ClassroomInclude;

export type ClassroomSummaryRow = Prisma.ClassroomGetPayload<{
  include: typeof summaryInclude;
}>;
export type ClassroomDetailRow = Prisma.ClassroomGetPayload<{
  include: typeof detailInclude;
}>;
export type ChildRow = Prisma.ChildGetPayload<{ select: typeof childSelect }>;
export interface Period {
  startedAt: Date;
  endedAt: Date | null;
}
export interface ChildProfileData {
  fullName: string;
  /** YYYY-MM-DD; stored sealed (see common/crypto). */
  dob: string;
  gender: Gender;
}

@Injectable()
export class ClassroomsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Catalogues ----------

  listAgeGroups() {
    return this.prisma.ageGroup.findMany({ orderBy: { displayOrder: 'asc' } });
  }
  findAgeGroup(ageGroupId: string) {
    return this.prisma.ageGroup.findUnique({ where: { ageGroupId } });
  }
  listSchoolYears() {
    return this.prisma.schoolYear.findMany({ orderBy: { startDate: 'desc' } });
  }
  /** Age groups with what uses them: classes (all and active), saved games, lesson plans. */
  async ageGroupUsage() {
    const [groups, active] = await Promise.all([
      this.prisma.ageGroup.findMany({
        orderBy: { displayOrder: 'asc' },
        include: {
          _count: {
            select: { classrooms: true, versions: true, lessonPlans: true },
          },
        },
      }),
      this.prisma.classroom.groupBy({
        by: ['ageGroupId'],
        where: { status: 'ACTIVE' },
        _count: { _all: true },
      }),
    ]);
    const activeBy = new Map(
      active.map((row) => [row.ageGroupId, row._count._all]),
    );
    return groups.map((group) => ({
      ...group,
      activeClassroomCount: activeBy.get(group.ageGroupId) ?? 0,
    }));
  }
  renameAgeGroup(ageGroupId: string, name: string) {
    return this.prisma.ageGroup.update({
      where: { ageGroupId },
      data: { name },
    });
  }
  async reorderAgeGroups(ageGroupIds: readonly string[]) {
    await this.prisma.$transaction(
      ageGroupIds.map((ageGroupId, index) =>
        this.prisma.ageGroup.update({
          where: { ageGroupId },
          data: { displayOrder: index + 1 },
        }),
      ),
    );
  }
  /** School years with their classes and the children enrolled in them now. */
  async schoolYearUsage() {
    const [years, classes] = await Promise.all([
      this.prisma.schoolYear.findMany({ orderBy: { startDate: 'desc' } }),
      this.prisma.classroom.findMany({
        select: {
          schoolYearId: true,
          status: true,
          _count: { select: { enrollments: { where: { endedAt: null } } } },
        },
      }),
    ]);
    return years.map((year) => {
      const own = classes.filter(
        (item) => item.schoolYearId === year.schoolYearId,
      );
      return {
        ...year,
        classroomCount: own.length,
        activeClassroomCount: own.filter((item) => item.status === 'ACTIVE')
          .length,
        childCount: own.reduce((sum, item) => sum + item._count.enrollments, 0),
      };
    });
  }
  findSchoolYear(schoolYearId: string) {
    return this.prisma.schoolYear.findUnique({ where: { schoolYearId } });
  }
  createSchoolYear(data: { name: string; startDate: Date; endDate: Date }) {
    return this.prisma.schoolYear.create({ data });
  }
  updateSchoolYear(
    schoolYearId: string,
    data: { name?: string; startDate?: Date; endDate?: Date },
  ) {
    return this.prisma.schoolYear.update({ where: { schoolYearId }, data });
  }

  // ---------- Classrooms ----------

  private readonly teacherLists = batchReads<string, ClassroomSummaryRow[]>(async (ids) => {
    // Bind a single list so burst size does not change the prepared statement.
    // Keep dates as native columns and count all teachers, not just those requesting a list.
    type Row = Omit<ClassroomSummaryRow, 'schoolYear'> &
      Omit<ClassroomSummaryRow['schoolYear'], 'createdAt'> & {
        userId: string;
        yearCreatedAt: Date;
      };
    const rows = await this.prisma.rows<Row>`
      SELECT ct."userId", c."classId", c."className", c.status, c."schoolYearId",
        c."ageGroupId", c."createdAt", c."updatedAt",
        y.name, y."startDate"::timestamp AT TIME ZONE 'UTC' AS "startDate",
        y."endDate"::timestamp AT TIME ZONE 'UTC' AS "endDate", y."createdAt" AS "yearCreatedAt",
        row_to_json(a) AS "ageGroup",
        json_build_object(
          'teachers', (SELECT count(*) FROM "ClassroomTeacher" t WHERE t."classId" = c."classId"),
          'enrollments', (SELECT count(*) FROM "ClassroomEnrollment" e
                          WHERE e."classId" = c."classId" AND e."endedAt" IS NULL)
        ) AS "_count"
      FROM jsonb_array_elements_text(${JSON.stringify([...new Set(ids)])}::jsonb) AS requested(id)
      JOIN "ClassroomTeacher" ct ON ct."userId" = requested.id::uuid
      JOIN "Classroom" c ON c."classId" = ct."classId"
      JOIN "SchoolYear" y ON y."schoolYearId" = c."schoolYearId"
      JOIN "AgeGroup" a ON a."ageGroupId" = c."ageGroupId"
      ORDER BY y."startDate" DESC, c."className" ASC
    `;
    const lists = new Map<string, ClassroomSummaryRow[]>();
    for (const { userId, name, startDate, endDate, yearCreatedAt, ...room } of rows) {
      const schoolYear = {
        schoolYearId: room.schoolYearId, name, startDate, endDate, createdAt: yearCreatedAt,
      };
      const list = lists.get(userId) ?? [];
      list.push({ ...room, schoolYear });
      lists.set(userId, list);
    }
    return ids.map((id) => lists.get(id) ?? []);
  });

  async listClassrooms(filter: {
    schoolYearId?: string;
    status?: 'ACTIVE' | 'ARCHIVED';
    teacherUserId?: string;
  }) {
    if (filter.teacherUserId && !filter.schoolYearId && !filter.status)
      return this.teacherLists(filter.teacherUserId.toLowerCase());
    const rows = await this.prisma.classroom.findMany({
      where: {
        schoolYearId: filter.schoolYearId,
        status: filter.status,
        ...(filter.teacherUserId
          ? { teachers: { some: { userId: filter.teacherUserId } } }
          : {}),
      },
      include: { _count: summaryInclude._count },
      orderBy: [{ schoolYear: { startDate: 'desc' } }, { className: 'asc' }],
    });
    if (!rows.length) return [];
    const [years, ages] = await Promise.all([
      this.prisma.schoolYear.findMany({
        where: {
          schoolYearId: {
            in: [...new Set(rows.map((row) => row.schoolYearId))],
          },
        },
      }),
      this.prisma.ageGroup.findMany({
        where: {
          ageGroupId: { in: [...new Set(rows.map((row) => row.ageGroupId))] },
        },
      }),
    ]);
    const yearById = new Map(years.map((year) => [year.schoolYearId, year]));
    const ageById = new Map(ages.map((age) => [age.ageGroupId, age]));
    return rows.map((row) => ({
      ...row,
      schoolYear: yearById.get(row.schoolYearId)!,
      ageGroup: ageById.get(row.ageGroupId)!,
    }));
  }

  async adminClassroomPage(query: AdminClassroomQuery) {
    const teacherCount = Prisma.sql`(SELECT count(*) FROM "ClassroomTeacher" ct WHERE ct."classId" = c."classId")`;
    const filters = [Prisma.sql`c."schoolYearId" = ${query.schoolYearId}::uuid`, ...adminWordFilters(query.q, Prisma.sql`concat_ws(' ', c."className", a.name)`)];
    if (query.status) filters.push(Prisma.sql`c.status = ${query.status}::"ClassroomStatus"`);
    if (query.age) filters.push(Prisma.sql`c."ageGroupId" = ${query.age}`);
    if (query.teachers === 'NONE') filters.push(Prisma.sql`${teacherCount} = 0`);
    const sorts = {
      name: Prisma.sql`lower(c."className")`,
      age: Prisma.sql`a."minAge"`,
      teachers: teacherCount,
      children: Prisma.sql`(SELECT count(*) FROM "ClassroomEnrollment" e WHERE e."classId" = c."classId" AND e."endedAt" IS NULL)`,
    };
    const direction = query.dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
    return this.prisma.$transaction(async (tx) => {
      const [{ ids, total }] = await tx.$queryRaw<{ ids: string[]; total: number }[]>(Prisma.sql`
        WITH matching AS (
          SELECT c."classId", c."className", ${sorts[query.sort]} AS ordering
          FROM "Classroom" c JOIN "AgeGroup" a USING ("ageGroupId")
          WHERE ${Prisma.join(filters, ' AND ')}
        )
        SELECT ARRAY(SELECT "classId" FROM matching ORDER BY ordering ${direction}, lower("className") ${direction}, "classId" LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}) AS ids,
               (SELECT count(*)::int FROM matching) AS total`);
      const rows = await tx.classroom.findMany({ where: { classId: { in: ids } }, include: summaryInclude });
      const byId = new Map(rows.map((row) => [row.classId, row]));
      return { total, rows: ids.flatMap((id) => byId.get(id) ?? []) };
    }, { isolationLevel: 'RepeatableRead' });
  }
  findClassroom(classId: string) {
    return this.prisma.classroom.findUnique({
      where: { classId },
      include: detailInclude,
    });
  }
  createClassroom(data: {
    className: string;
    schoolYearId: string;
    ageGroupId: string;
    teacherUserIds?: readonly string[];
  }) {
    // The service requires at least one teacher; the data layer only stores what it is given.
    const { teacherUserIds = [], ...fields } = data;
    return this.prisma.classroom.create({
      data: {
        ...fields,
        teachers: { create: teacherUserIds.map((userId) => ({ userId })) },
      },
      select: { classId: true },
    });
  }
  teacherIds(classId: string) {
    return this.prisma.classroomTeacher
      .findMany({ where: { classId }, select: { userId: true } })
      .then((rows) => rows.map((row) => row.userId));
  }
  updateClassroom(
    classId: string,
    data: {
      className?: string;
      ageGroupId?: string;
      status?: 'ACTIVE' | 'ARCHIVED';
    },
  ) {
    return this.prisma.$transaction(async tx => {
      await lockClass(tx, classId);
      if (data.status === 'ARCHIVED' && await tx.classroomEnrollment.count({ where: { classId, endedAt: null } }))
        throw new ApiProblem('CLASSROOM_NOT_EMPTY');
      return tx.classroom.update({ where: { classId }, data });
    });
  }
  countCurrentChildren(classId: string) {
    return this.prisma.classroomEnrollment.count({
      where: { classId, endedAt: null },
    });
  }

  // ---------- Teachers ----------

  teacherOptions(query: string) {
    const filters = adminWordFilters(query, Prisma.sql`concat_ws(' ', u."fullName", u.email, u.phone)`);
    return this.prisma.$queryRaw<{ userId: string; fullName: string; email: string }[]>(Prisma.sql`
      SELECT u."userId", u."fullName", u.email FROM "User" u
      JOIN "UserRole" ur ON ur."userId" = u."userId"
      JOIN "Role" r ON r."roleId" = ur."roleId" AND r.code = 'ROLE_TEACHER'
      WHERE u.status = 'ACTIVE' ${filters.length ? Prisma.sql`AND ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
      ORDER BY lower(u."fullName"), u."userId" LIMIT 30`);
  }

  listActiveTeachers() {
    return this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        roles: { some: { role: { code: 'ROLE_TEACHER' } } },
      },
      select: { userId: true, fullName: true, email: true },
      orderBy: { fullName: 'asc' },
    });
  }
  async isActiveTeacher(userId: string): Promise<boolean> {
    const count = await this.prisma.user.count({
      where: {
        userId,
        status: 'ACTIVE',
        roles: { some: { role: { code: 'ROLE_TEACHER' } } },
      },
    });
    return count > 0;
  }
  async isClassTeacher(classId: string, userId: string): Promise<boolean> {
    const row = await this.prisma.classroomTeacher.findUnique({
      where: { classId_userId: { classId, userId } },
      select: { classId: true },
    });
    return row !== null;
  }
  async addTeacher(classId: string, userId: string): Promise<void> {
    await this.prisma.classroomTeacher.createMany({
      data: [{ classId, userId }],
      skipDuplicates: true,
    });
  }
  async removeTeacher(classId: string, userId: string): Promise<void> {
    await this.prisma.classroomTeacher.deleteMany({
      where: { classId, userId },
    });
  }

  // ---------- Children ----------

  findChild(childId: string) {
    return this.prisma.child.findUnique({
      where: { childId },
      select: childSelect,
    });
  }
  /** The child and the first enrollment, with one clock (the API's) for every period boundary. */
  createChild(profile: ChildProfileData, classId: string | null, now: Date) {
    return this.prisma.$transaction(async tx => {
      if (classId) await lockForEnrollment(tx, classId);
      return tx.child.create({
        data: {
          ...profile,
          ...(classId ? { enrollments: { create: { classId, startedAt: now } } } : {}),
        },
        select: { childId: true },
      });
    });
  }
  updateChild(
    childId: string,
    data: Partial<ChildProfileData> & { status?: 'ACTIVE' | 'DISABLED' },
  ) {
    return this.prisma.child.update({ where: { childId }, data });
  }
  /** One page of the admin directory, filtered and sorted in the database. */
  async pageChildren(query: AdminChildQuery, includeHome = false) {
    // Dev mode (includeHome) lists family children too; counts follow the same scope.
    const within = (where: Prisma.ChildWhereInput): Prisma.ChildWhereInput =>
      includeHome ? where : { AND: [schoolChildWhere, where] };
    const words = nameWords(query.q);
    const sortByCreated = query.sort === 'createdAt' && words.length === 0;
    const where = childDirectoryWhere(query, includeHome);
    // Sealed name and date: a name search or a name/date sort happens on decrypted rows in memory.
    const listing = sortByCreated
      ? this.prisma.$transaction([
          this.prisma.child.count({ where }),
          this.prisma.child.findMany({
            where,
            orderBy: [{ createdAt: query.dir }, { childId: 'asc' }],
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
            select: directoryChildSelect,
          }),
        ]).then(([total, rows]) => ({ total, rows }))
      : this.prisma.child
          .findMany({ where: childDirectoryWhere({ ...query, q: '' }, includeHome), select: directoryChildSelect })
          .then((candidates) => {
            const matched = candidates.filter((child) => matchesAllWords(child.fullName, words));
            const direction = query.dir === 'desc' ? -1 : 1;
            matched.sort((a, b) => {
              const key =
                query.sort === 'dob'
                  ? a.dob.localeCompare(b.dob)
                  : query.sort === 'createdAt'
                    ? a.createdAt.getTime() - b.createdAt.getTime()
                    : a.fullName.localeCompare(b.fullName, 'vi');
              return key * direction || a.childId.localeCompare(b.childId);
            });
            const start = (query.page - 1) * query.pageSize;
            return { total: matched.length, rows: matched.slice(start, start + query.pageSize) };
          });
    const [{ total, rows }, all, unassigned, withoutCode, disabled] = await Promise.all([
      listing,
      this.prisma.child.count({ where: includeHome ? {} : schoolChildWhere }),
      this.prisma.child.count({
        where: within({ ...(includeHome ? {} : { origin: 'SCHOOL' }), enrollments: { none: { endedAt: null } } }),
      }),
      this.prisma.child.count({ where: within({ status: 'ACTIVE', loginCodeIssuedAt: null }) }),
      this.prisma.child.count({ where: within({ status: 'DISABLED' }) }),
    ]);
    return { total, rows, counts: { all, unassigned, withoutCode, disabled } };
  }
  /** Ids matching the directory filters, one more than `limit` to tell when the list was cut. */
  async childIds(filter: AdminChildFilter, limit: number) {
    const words = nameWords(filter.q);
    const candidates = await this.prisma.child.findMany({
      where: childDirectoryWhere({ ...filter, q: '' }),
      select: {
        childId: true,
        fullName: true,
        status: true,
        _count: { select: { guardians: true } },
        enrollments: { where: { endedAt: null }, take: 1, select: { classId: true } },
      },
    });
    // Sealed names: filter and sort decrypted rows here, then keep one more than the limit.
    const rows = candidates
      .filter((child) => matchesAllWords(child.fullName, words))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi') || a.childId.localeCompare(b.childId))
      .slice(0, limit + 1);
    return rows.map((row) => ({
      childId: row.childId,
      fullName: row.fullName,
      status: row.status,
      classId: row.enrollments[0]?.classId ?? null,
      managedByFamily: row._count.guardians > 0,
    }));
  }
  countGuardians(childId: string) {
    return this.prisma.guardianChild.count({ where: { childId } });
  }
  /** True when the status changed; a child already in that status is left alone. */
  async setChildStatus(childId: string, status: 'ACTIVE' | 'DISABLED', actorUserId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.child.updateMany({ where: { childId, status: { not: status } }, data: { status } });
      if (result.count) await tx.auditLog.create({ data: {
        actorUserId, action: 'CHILD_STATUS_CHANGED', targetType: 'Child', targetId: childId, detail: { status, reason },
      } });
      if (result.count && status === 'DISABLED') {
        await tx.childAuthSession.updateMany({ where: { childId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      return result.count === 1;
    });
  }
  /** Children with no open enrollment (e.g. profiles created before classrooms existed). */
  listUnassignedChildren() {
    return this.prisma.child.findMany({
      where: { enrollments: { none: { endedAt: null } } },
      orderBy: { fullName: 'asc' },
      select: { ...childSelect, _count: { select: { guardians: true } } },
    });
  }
  async placeSchoolChild(childId: string, classId: string, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      await lockForEnrollment(tx, classId, childId);
      const child = await tx.child.findUnique({
        where: { childId },
        select: {
          status: true,
          _count: { select: { guardians: true, enrollments: { where: { endedAt: null } } } },
        },
      });
      if (!child || child.status !== 'ACTIVE') return 'NOT_ELIGIBLE' as const;
      if (child._count.guardians) return 'FAMILY_PROFILE' as const;
      if (child._count.enrollments) return 'HAS_CLASS' as const;
      const target = await tx.classroom.findFirst({ where: { classId, status: 'ACTIVE' }, select: { classId: true } });
      if (!target) return 'NOT_ELIGIBLE' as const;
      await tx.classroomEnrollment.create({ data: { classId, childId, startedAt: now } });
      return 'COMPLETED' as const;
    });
  }
  findCurrentEnrollment(childId: string) {
    return this.prisma.classroomEnrollment.findFirst({
      where: { childId, endedAt: null },
      select: { enrollmentId: true, classId: true, startedAt: true, child: { select: { status: true } } },
    });
  }
  /**
   * Closes the open enrollment and opens one in the new class atomically. Returns false when the open
   * enrollment changed meanwhile (a concurrent transfer); the partial unique index guards the rest.
   */
  async transfer(
    current: { enrollmentId: string; startedAt: Date },
    childId: string,
    classId: string,
    now: Date,
  ): Promise<boolean> {
    // A period never ends before (or exactly when) it starts, even for an immediate correction.
    const endedAt = new Date(
      Math.max(now.getTime(), current.startedAt.getTime() + 1),
    );
    return this.prisma.$transaction(async (tx) => {
      await lockForEnrollment(tx, classId, childId);
      const from = await tx.classroomEnrollment.findUniqueOrThrow({ where: { enrollmentId: current.enrollmentId }, select: { classId: true } });
      const closed = await tx.classroomEnrollment.updateMany({
        where: { enrollmentId: current.enrollmentId, endedAt: null },
        data: { endedAt },
      });
      if (closed.count !== 1) return false;
      const legacy = await tx.sharingConsent.findFirst({
        where: { enrollmentId: current.enrollmentId, revokedAt: null, version: { not: SHARING_CONSENT_VERSION } },
        select: { consentId: true },
      });
      if (legacy) throw new ApiProblem('TRANSFER_CONSENT_REQUIRED');
      const opened = await tx.classroomEnrollment.create({
        data: { classId, childId, startedAt: endedAt },
        select: { enrollmentId: true },
      });
      // Joining the school covers moves inside it: the guardian's live consent follows the child, so the
      // new class sees what was shared and the guardian can still leave. The join request keeps the
      // original class, version and time of the confirmation.
      await tx.sharingConsent.updateMany({
        where: { enrollmentId: current.enrollmentId, revokedAt: null },
        data: { enrollmentId: opened.enrollmentId, classId },
      });
      await tx.notificationOutbox.create({ data: {
        eventId: 'transfer:' + current.enrollmentId, kind: 'transfer',
        payload: { childId, fromEnrollmentId: current.enrollmentId, fromClassId: from.classId, toClassId: classId },
      } });
      return true;
    });
  }
  async teacherPlayAccess(classId: string, childId: string) {
    const enrollment = await this.prisma.classroomEnrollment.findFirst({
      where: { childId, ...teacherPlayEnrollment(classId) },
      select: { consent: { select: { consentId: true } } },
    });
    if (!enrollment) return null;
    return { includeHome: enrollment.consent !== null };
  }

  /** The child's current enrollment in this class carries a live consent to share play results. */
  async sharesPlayResults(classId: string, childId: string): Promise<boolean> {
    const enrollment = await this.prisma.classroomEnrollment.findFirst({
      where: {
        classId,
        childId,
        endedAt: null,
        consent: { revokedAt: null, scope: { has: 'PLAY_RESULTS' } },
      },
      select: { enrollmentId: true },
    });
    return enrollment !== null;
  }

  findClassroomHeader(classId: string) {
    return this.prisma.classroom.findUnique({
      where: { classId },
      select: {
        classId: true,
        className: true,
        ageGroup: { select: { name: true } },
        schoolYear: { select: { name: true } },
        teachers: {
          orderBy: { addedAt: 'asc' },
          select: { teacher: { select: { fullName: true } } },
        },
      },
    });
  }

  childGuardians(childId: string) {
    return this.prisma.guardianChild.findMany({
      where: { childId },
      orderBy: { createdAt: 'asc' },
      select: {
        guardian: {
          select: { relationship: true, user: { select: { fullName: true } } },
        },
      },
    });
  }

  /**
   * The child's periods in this class, oldest first. A period under a guardian's consent that was later
   * revoked is left out: the class no longer sees that child's data (BR-16). A transfer carries the
   * consent to the next class, so earlier periods are matched by the time the consent was in force.
   */
  async listPeriods(classId: string, childId: string): Promise<Period[]> {
    const [periods, revoked] = await Promise.all([
      this.prisma.classroomEnrollment.findMany({
        where: {
          classId,
          childId,
          OR: [{ consent: null }, { consent: { revokedAt: null } }],
        },
        orderBy: { startedAt: 'asc' },
        select: { startedAt: true, endedAt: true },
      }),
      this.prisma.sharingConsent.findMany({
        where: { childId, revokedAt: { not: null } },
        select: { grantedAt: true, revokedAt: true },
      }),
    ]);
    return periods.filter(
      ({ startedAt, endedAt }) =>
        !revoked.some(
          ({ grantedAt, revokedAt }) =>
            endedAt !== null && revokedAt !== null && grantedAt <= startedAt && endedAt <= revokedAt,
        ),
    );
  }

  // ---------- For other modules (assignments) ----------

  /** Children currently enrolled in the class. */
  async currentChildren(classId: string) {
    const rows = await this.prisma.classroomEnrollment.findMany({
      where: { classId, endedAt: null },
      orderBy: { child: { fullName: 'asc' } },
      select: {
        child: { select: { childId: true, fullName: true, status: true } },
      },
    });
    return rows.map((row) => row.child);
  }
  childNames(childIds: readonly string[]) {
    return this.prisma.child.findMany({
      where: { childId: { in: [...childIds] } },
      select: { childId: true, fullName: true },
    });
  }

  // ---------- Groups ----------

  listGroups(classId: string) {
    return this.prisma.classGroup.findMany({
      where: { classId },
      orderBy: { name: 'asc' },
      select: {
        groupId: true,
        name: true,
        members: {
          where: {
            child: { enrollments: { some: { classId, endedAt: null } } },
          },
          select: { childId: true },
        },
      },
    });
  }
  findGroup(classId: string, groupId: string) {
    return this.prisma.classGroup.findFirst({
      where: { classId, groupId },
      select: {
        groupId: true,
        name: true,
        members: {
          where: {
            child: { enrollments: { some: { classId, endedAt: null } } },
          },
          select: { childId: true },
        },
      },
    });
  }
  createGroup(
    classId: string,
    name: string,
    childIds: readonly string[],
    createdBy: string,
  ) {
    return this.prisma.classGroup.create({
      data: {
        classId,
        name,
        createdBy,
        members: { create: childIds.map((childId) => ({ childId })) },
      },
      select: { groupId: true },
    });
  }
  /** Renames and/or replaces the member list in one transaction. */
  async updateGroup(
    groupId: string,
    data: { name?: string; childIds?: readonly string[] },
  ) {
    await this.prisma.$transaction(async (tx) => {
      if (data.name !== undefined)
        await tx.classGroup.update({
          where: { groupId },
          data: { name: data.name },
        });
      if (data.childIds) {
        await tx.classGroupMember.deleteMany({ where: { groupId } });
        await tx.classGroupMember.createMany({
          data: data.childIds.map((childId) => ({ groupId, childId })),
        });
      }
    });
  }
  async deleteGroup(groupId: string): Promise<void> {
    await this.prisma.classGroup.delete({ where: { groupId } });
  }

  // ---------- Play history ----------

  /**
   * @param includeHome Home practice is shown to the family, and to staff only while the guardian's
   * consent to share play results is in force (BR-15, FR-3.6 AC-03). Legacy sessions have no context.
   */
  async listPlaySessions(
    childId: string,
    periods: readonly Period[],
    page: number,
    pageSize: number,
    includeHome: boolean,
    scope: 'LIBRARY' | 'FAMILY' = 'LIBRARY',
    filters: {
      skillCode?: string;
      criterionCode?: string;
      context?: 'SCHOOL' | 'HOME';
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
      status?: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
    } = {},
  ) {
    // Never reveal HOME sessions to a viewer without home-sharing permission.
    if (!includeHome && filters.context === 'HOME') {
      return { total: 0, rows: [] };
    }
    const andClauses: Prisma.PlaySessionWhereInput[] = [];
    if (filters.context === 'HOME') {
      andClauses.push({ context: 'HOME' });
    } else if (filters.context === 'SCHOOL' || !includeHome) {
      andClauses.push({ context: 'SCHOOL' });
    }
    if (filters.difficulty) {
      andClauses.push({
        OR: [
          { difficulty: filters.difficulty },
          { difficulty: null, version: { difficulty: filters.difficulty } },
        ],
      });
    }
    if (filters.status) {
      andClauses.push({ status: filters.status });
    }
    const where: Prisma.PlaySessionWhereInput = {
      childId,
      version: {
        scope,
        ...(filters.skillCode || filters.criterionCode
          ? {
              criterions: {
                some: {
                  ...(filters.criterionCode ? { criterionCode: filters.criterionCode } : {}),
                  ...(filters.skillCode ? { criterion: { skillCode: filters.skillCode } } : {}),
                },
              },
            }
          : {}),
      },
      ...(andClauses.length ? { AND: andClauses } : {}),
      OR: periods.map((period) => ({
        startedAt: {
          gte: period.startedAt,
          ...(period.endedAt ? { lt: period.endedAt } : {}),
        },
      })),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.playSession.count({ where }),
      this.prisma.playSession.findMany({
        where,
        orderBy: [{ startedAt: 'desc' }, { sessionId: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          sessionId: true,
          versionId: true,
          status: true,
          context: true,
          difficulty: true,
          eventCount: true,
          startedAt: true,
          endedAt: true,
          performance: true,
          activeMs: true,
          dataCompleteness: true,
          evaluation: {
            select: {
              criterionCode: true,
              score: true,
              level: true,
              summary: true,
              minimumItemsMet: true,
              ruleVersion: true,
              criterion: { select: { description: true } },
            },
          },
          version: {
            select: {
              gameType: true,
              versionNumber: true,
              scope: true,
              difficulty: true,
              activity: { select: { name: true } },
            },
          },
        },
      }),
    ]);
    return { total, rows };
  }
}
