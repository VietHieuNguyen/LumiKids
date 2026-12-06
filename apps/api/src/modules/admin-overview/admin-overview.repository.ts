import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { DayRow } from './overview-calendar.js';

const teacherRole = {
  roles: { some: { role: { code: 'ROLE_TEACHER' } } },
} satisfies Prisma.UserWhereInput;

/**
 * FR-1.7 AC-02: school staff's dashboard counts only school data. A home profile that never joined a class
 * (origin FAMILY) and home play (context HOME) are left out; they stay visible to the family and to support
 * access only. Legacy sessions with no context predate home practice, so they count as school.
 */
const schoolChild = Prisma.sql`(c."origin" = 'SCHOOL' OR EXISTS (
  SELECT 1 FROM "ClassroomEnrollment" ce WHERE ce."childId" = c."childId" AND ce."endedAt" IS NULL))`;
const schoolSession = Prisma.sql`(p."context" IS NULL OR p."context" = 'SCHOOL')`;

/**
 * Read-only reporting over several modules' tables. A dashboard aggregate is the one place a
 * repository reads outside its module: nothing here writes, and no business rule is decided here.
 */
@Injectable()
export class AdminOverviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  schoolYears() {
    return this.prisma.schoolYear.findMany({
      select: {
        schoolYearId: true,
        name: true,
        startDate: true,
        endDate: true,
      },
    });
  }

  activeClasses(now: Date) {
    return this.prisma.classroom.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { className: 'asc' },
      select: {
        classId: true,
        className: true,
        ageGroup: { select: { name: true } },
        teachers: {
          where: { teacher: { status: 'ACTIVE' } },
          select: { userId: true },
        },
        _count: {
          select: {
            enrollments: { where: { endedAt: null } },
            assignments: {
              where: {
                status: 'ACTIVE',
                opensAt: { lte: now },
                OR: [{ dueAt: null }, { dueAt: { gt: now } }],
              },
            },
          },
        },
      },
    });
  }

  activeTeachers() {
    return this.prisma.user.findMany({
      where: { status: 'ACTIVE', ...teacherRole },
      select: {
        userId: true,
        fullName: true,
        classrooms: {
          where: { classroom: { status: 'ACTIVE' } },
          select: { classId: true },
        },
        authSessions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
      },
    });
  }

  libraryGames() {
    return this.prisma.activityVersion.count({ where: { status: 'ACTIVE', scope: 'LIBRARY' } });
  }

  /** `includeHome` (dev mode only) counts family-created children as well. */
  unassignedChildren(includeHome = false) {
    return this.prisma.child.count({
      where: {
        status: 'ACTIVE',
        ...(includeHome ? {} : { origin: 'SCHOOL' }),
        enrollments: { none: { endedAt: null } },
      },
    });
  }

  childrenWithoutCode() {
    return this.prisma.child.count({
      where: {
        status: 'ACTIVE',
        loginCodeIssuedAt: null,
        enrollments: {
          some: { endedAt: null, classroom: { status: 'ACTIVE' } },
        },
      },
    });
  }

  /** Games of open assignments that were archived afterwards: children see them greyed out. */
  async archivedGamesInOpenAssignments(now: Date) {
    const openAssignment = {
      status: 'ACTIVE' as const,
      opensAt: { lte: now },
      OR: [{ dueAt: null }, { dueAt: { gt: now } }],
    };
    const [fixed, adaptive] = await Promise.all([
      this.prisma.activityAssignmentItem.count({
        where: {
          version: { status: { not: 'ACTIVE' } },
          assignment: openAssignment,
        },
      }),
      this.prisma.activityRecipientGame.findMany({
        where: {
          versionId: { not: null },
          version: { is: { status: { not: 'ACTIVE' } } },
          recipient: { assignment: openAssignment },
        },
        distinct: ['assignmentId', 'versionId'],
        select: { assignmentId: true, versionId: true },
      }),
    ]);
    return fixed + adaptive.length;
  }

  pendingReplayRequests() {
    return this.prisma.replayRequest.count({
      where: {
        status: 'PENDING',
        recipient: { assignment: { status: 'ACTIVE' } },
      },
    });
  }

  /** Sessions per school-local day from `fromDay` (inclusive). */
  daily(fromDay: string, timeZone: string, includeHome = false, endExclusive?: string) {
    const childScope = includeHome ? Prisma.sql`TRUE` : schoolChild;
    const sessionScope = includeHome ? Prisma.sql`TRUE` : schoolSession;
    return this.prisma.$queryRaw<DayRow[]>(Prisma.sql`
      SELECT to_char((p."startedAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day,
             count(*)::int AS sessions,
             (count(*) FILTER (WHERE p.status = 'COMPLETED'))::int AS completed,
             count(DISTINCT p."childId")::int AS children
      FROM "PlaySession" p
      JOIN "Child" c ON c."childId" = p."childId"
      WHERE p."startedAt" >= (${fromDay}::date::timestamp AT TIME ZONE ${timeZone})
        ${endExclusive ? Prisma.sql`AND p."startedAt" < (${endExclusive}::date::timestamp AT TIME ZONE ${timeZone})` : Prisma.empty}
        AND ${childScope} AND ${sessionScope}
      GROUP BY 1`);
  }

  /** Distinct children who played since `fromDay`, overall and per current class. */
  async activeChildren(fromDay: string, timeZone: string, includeHome = false) {
    const childScope = includeHome ? Prisma.sql`TRUE` : schoolChild;
    const sessionScope = includeHome ? Prisma.sql`TRUE` : schoolSession;
    const [total] = await this.prisma.$queryRaw<{ children: number }[]>(
      Prisma.sql`
        SELECT count(DISTINCT p."childId")::int AS children
        FROM "PlaySession" p
        JOIN "Child" c ON c."childId" = p."childId"
        WHERE (p."startedAt" AT TIME ZONE ${timeZone})::date >= ${fromDay}::date
          AND ${childScope} AND ${sessionScope}`,
    );
    const perClass = await this.prisma.$queryRaw<
      { classId: string; children: number }[]
    >(Prisma.sql`
      SELECT e."classId" AS "classId", count(DISTINCT p."childId")::int AS children
      FROM "PlaySession" p
      JOIN "Child" c ON c."childId" = p."childId"
      JOIN "ClassroomEnrollment" e ON e."childId" = p."childId" AND e."endedAt" IS NULL
      WHERE (p."startedAt" AT TIME ZONE ${timeZone})::date >= ${fromDay}::date
        AND ${sessionScope}
      GROUP BY 1`);
    return { total: total?.children ?? 0, perClass };
  }
}
