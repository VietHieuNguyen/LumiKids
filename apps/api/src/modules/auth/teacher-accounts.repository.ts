import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { adminWordFilters } from '../../common/admin/word-search.js';
import type { TeacherQuery } from '@lumikids/shared';
import type { AccountStatus } from '../../generated/prisma/enums.js';

const teacherWhere = {
  roles: { some: { role: { code: 'ROLE_TEACHER' } } },
} satisfies Prisma.UserWhereInput;

const teacherSelect = {
  userId: true,
  fullName: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  lockedUntil: true,
  teacherProfile: { select: { specialization: true } },
  authSessions: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { createdAt: true },
  },
  classrooms: {
    orderBy: { classroom: { className: 'asc' } },
    select: {
      classroom: {
        select: {
          classId: true,
          className: true,
          status: true,
          schoolYear: { select: { name: true } },
        },
      },
    },
  },
} as const satisfies Prisma.UserSelect;

export type TeacherRow = Prisma.UserGetPayload<{
  select: typeof teacherSelect;
}>;

const activeClassCount = Prisma.sql`(
  SELECT count(*) FROM "ClassroomTeacher" ct JOIN "Classroom" c USING ("classId")
  WHERE ct."userId" = u."userId" AND c.status = 'ACTIVE'
)`;

function teacherPageSql(query: TeacherQuery, limit: number, offset: number) {
  const filters: Prisma.Sql[] = [];
  if (query.status)
    filters.push(Prisma.sql`u.status = ${query.status}::"AccountStatus"`);
  if (query.classes === 'HAS')
    filters.push(Prisma.sql`${activeClassCount} > 0`);
  if (query.classes === 'NONE')
    filters.push(Prisma.sql`${activeClassCount} = 0`);
  if (query.from)
    filters.push(
      Prisma.sql`u."createdAt" >= (${query.from}::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`,
    );
  if (query.to)
    filters.push(
      Prisma.sql`u."createdAt" < ((${query.to}::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`,
    );
  filters.push(
    ...adminWordFilters(
      query.q,
      Prisma.sql`concat_ws(' ', u."fullName", u.email, u.phone, u."userId", t.specialization)`,
    ),
  );
  const direction = query.dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const sorts = {
    name: Prisma.sql`lower(regexp_replace(trim(u."fullName"), '^.*[[:space:]]+', ''))`,
    classes: activeClassCount,
    lastLogin: Prisma.sql`coalesce((SELECT max(s."createdAt") FROM "AuthSession" s WHERE s."userId" = u."userId"), '-infinity')`,
    createdAt: Prisma.sql`u."createdAt"`,
  };
  return Prisma.sql`
    WITH matching AS (
      SELECT u."userId", u."fullName", ${sorts[query.sort]} AS ordering
      FROM "User" u
      JOIN "UserRole" ur ON ur."userId" = u."userId"
      JOIN "Role" r ON r."roleId" = ur."roleId" AND r.code = 'ROLE_TEACHER'
      LEFT JOIN "Teacher" t ON t."userId" = u."userId"
      ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
    )
    SELECT
      ARRAY(SELECT "userId" FROM matching ORDER BY ordering ${direction}, lower("fullName") ${direction}, "userId" LIMIT ${limit} OFFSET ${offset}) AS ids,
      (SELECT count(*)::int FROM matching) AS total`;
}

/** Teacher accounts for the admin. Every write that locks someone out also revokes their sessions. */
@Injectable()
export class TeacherAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.user.findMany({
      where: teacherWhere,
      select: teacherSelect,
      orderBy: { fullName: 'asc' },
    });
  }

  async page(query: TeacherQuery) {
    return this.prisma.$transaction(
      async (tx) => {
        const [{ ids, total }] = await tx.$queryRaw<
          { ids: string[]; total: number }[]
        >(
          teacherPageSql(
            query,
            query.pageSize,
            (query.page - 1) * query.pageSize,
          ),
        );
        const rows = await tx.user.findMany({
          where: { userId: { in: ids }, ...teacherWhere },
          select: teacherSelect,
        });
        const byId = new Map(rows.map((row) => [row.userId, row]));
        return { total, rows: ids.flatMap((id) => byId.get(id) ?? []) };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async selection(query: TeacherQuery, limit: number) {
    const [{ ids, total }] = await this.prisma.$queryRaw<
      { ids: string[]; total: number }[]
    >(teacherPageSql(query, limit, 0));
    const rows = await this.prisma.user.findMany({
      where: { userId: { in: ids }, ...teacherWhere },
      select: { userId: true, fullName: true },
    });
    const byId = new Map(rows.map((row) => [row.userId, row]));
    return {
      items: ids.flatMap((id) => byId.get(id) ?? []),
      truncated: total > limit,
    };
  }

  find(userId: string) {
    return this.prisma.user.findFirst({
      where: { userId, ...teacherWhere },
      select: teacherSelect,
    });
  }

  /** Assignments the teacher gave and games they saved, for the admin detail panel. */
  async workCounts(userId: string) {
    const [assignmentCount, gameCount] = await Promise.all([
      this.prisma.activityAssignment.count({ where: { createdBy: userId } }),
      this.prisma.activityVersion.count({ where: { createdBy: userId } }),
    ]);
    return { assignmentCount, gameCount };
  }

  /** Throws Prisma P2002 when the email already has an account (of any role). */
  async create(data: {
    fullName: string;
    email: string;
    phone: string;
    specialization: string;
    passwordHash: string;
  }): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({
        where: { code: 'ROLE_TEACHER' },
        select: { roleId: true },
      });
      const { specialization, ...account } = data;
      const user = await tx.user.create({
        data: {
          ...account,
          address: '',
          status: 'ACTIVE',
          roles: { create: { roleId: role.roleId } },
          teacherProfile: { create: { specialization } },
        },
        select: { userId: true },
      });
      return user.userId;
    });
  }

  async update(
    userId: string,
    data: {
      fullName?: string;
      phone?: string;
      specialization?: string;
      status?: AccountStatus;
    },
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { specialization, ...account } = data;
      await tx.user.update({ where: { userId }, data: account });
      if (specialization !== undefined)
        await tx.teacher.upsert({
          where: { userId },
          create: { userId, specialization },
          update: { specialization },
        });
      if (data.status === 'DISABLED')
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
    });
  }

  /** New password hash; every open session of the account is revoked in the same transaction. */
  /** Admin unlock: the wrong-password count and lock end are cleared. */
  clearLoginLock(userId: string) {
    return this.prisma.user.update({
      where: { userId },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
  }

  async setPassword(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { userId }, data: { passwordHash } });
      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  findPasswordHash(userId: string) {
    return this.prisma.user.findUnique({
      where: { userId },
      select: { passwordHash: true },
    });
  }
}
