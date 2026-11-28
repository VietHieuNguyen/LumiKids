import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AccountStatus } from '../../generated/prisma/enums.js';
import type { GuardianFilter, GuardianQuery } from '@lumikids/shared';

const guardianWhere = {
  roles: { some: { role: { code: 'ROLE_GUARDIAN' } } },
} satisfies Prisma.UserWhereInput;

const guardianSelect = {
  userId: true,
  fullName: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  lockedUntil: true,
  guardianProfile: {
    select: {
      relationship: true,
      children: {
        orderBy: { child: { fullName: 'asc' } },
        select: {
          child: {
            select: {
              childId: true,
              fullName: true,
              dob: true,
              enrollments: {
                where: { endedAt: null },
                take: 1,
                select: {
                  classroom: { select: { classId: true, className: true } },
                },
              },
            },
          },
        },
      },
    },
  },
  authSessions: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { createdAt: true },
  },
} as const satisfies Prisma.UserSelect;

/** Guardian ids whose child name contains the word; child names are sealed, so matching runs in memory. */
function guardianIdsWithChildNamed(
  rows: { userId: string; children: { child: { fullName: string } }[] }[],
  word: string,
): string[] {
  const needle = word.toLowerCase();
  return rows
    .filter((row) => row.children.some((link) => link.child.fullName.toLowerCase().includes(needle)))
    .map((row) => row.userId);
}

function guardianListWhere(filter: GuardianFilter, childNameIdsByWord: ReadonlyMap<string, readonly string[]>): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [guardianWhere];
  for (const word of filter.q.split(/\s+/).filter(Boolean))
    and.push({
      OR: [
        { fullName: { contains: word, mode: 'insensitive' } },
        { email: { contains: word, mode: 'insensitive' } },
        { userId: { in: [...(childNameIdsByWord.get(word) ?? [])] } },
      ],
    });
  if (filter.status) and.push({ status: filter.status });
  if (filter.children === 'NONE') and.push({ OR: [{ guardianProfile: null }, { guardianProfile: { children: { none: {} } } }] });
  if (filter.children === 'UNPLACED')
    and.push({ guardianProfile: { children: { some: { child: { enrollments: { none: { endedAt: null } } } } } } });
  return { AND: and };
}

export type GuardianRow = Prisma.UserGetPayload<{
  select: typeof guardianSelect;
}>;

/** Guardian accounts for the admin. Locking or a new password revokes every open session. */
@Injectable()
export class GuardianAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** For each search word, the guardian ids with a child whose name contains it (decrypted in memory). */
  private async childNameIdsByWord(q: string): Promise<Map<string, string[]>> {
    const words = q.split(/\s+/).filter(Boolean);
    const map = new Map<string, string[]>();
    if (!words.length) return map;
    const rows = await this.prisma.user.findMany({
      where: { ...guardianWhere, guardianProfile: { children: { some: {} } } },
      select: {
        userId: true,
        guardianProfile: { select: { children: { select: { child: { select: { fullName: true } } } } } },
      },
    });
    const shaped = rows.map((row) => ({ userId: row.userId, children: row.guardianProfile?.children ?? [] }));
    for (const word of words) map.set(word, guardianIdsWithChildNamed(shaped, word));
    return map;
  }

  /** One page, filtered and sorted in the database, plus the unfiltered counts for the KPI row. */
  async page(query: GuardianQuery) {
    const where = guardianListWhere(query, await this.childNameIdsByWord(query.q));
    const orderBy: Prisma.UserOrderByWithRelationInput =
      query.sort === 'name' ? { fullName: query.dir } : { createdAt: query.dir };
    const guardianChild = { guardians: { some: { guardian: { user: guardianWhere } } } } satisfies Prisma.ChildWhereInput;
    const [total, rows, all, active, pending, disabled, children, unplacedChildren] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: guardianSelect,
        orderBy: [orderBy, { userId: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where: guardianWhere }),
      this.prisma.user.count({ where: { ...guardianWhere, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { ...guardianWhere, status: 'PENDING_VERIFICATION' } }),
      this.prisma.user.count({ where: { ...guardianWhere, status: 'DISABLED' } }),
      this.prisma.child.count({ where: guardianChild }),
      this.prisma.child.count({ where: { ...guardianChild, enrollments: { none: { endedAt: null } } } }),
    ]);
    return { total, rows, counts: { all, active, pending, disabled, children, unplacedChildren } };
  }

  async ids(filter: GuardianFilter, limit: number) {
    const rows = await this.prisma.user.findMany({
      where: guardianListWhere(filter, await this.childNameIdsByWord(filter.q)),
      select: { userId: true, fullName: true, status: true },
      orderBy: [{ createdAt: 'desc' }, { userId: 'asc' }],
      take: limit + 1,
    });
    return rows;
  }

  find(userId: string) {
    return this.prisma.user.findFirst({
      where: { userId, ...guardianWhere },
      select: guardianSelect,
    });
  }

  /** Per child of this guardian: current consent, a pending join request, and the last play. */
  childExtras(guardianId: string, childIds: readonly string[]) {
    return this.prisma.child.findMany({
      where: { childId: { in: [...childIds] } },
      select: {
        childId: true,
        enrollments: {
          where: { endedAt: null },
          take: 1,
          select: {
            consent: { select: { grantedAt: true, revokedAt: true } },
          },
        },
        joinRequests: {
          where: { guardianId, status: 'PENDING' },
          orderBy: { requestedAt: 'desc' },
          take: 1,
          select: { classroom: { select: { className: true } } },
        },
        playSessions: {
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: { startedAt: true },
        },
      },
    });
  }

  async setStatus(userId: string, status: AccountStatus): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { userId }, data: { status } });
      if (status === 'DISABLED')
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
    });
  }

  /** Admin unlock: the wrong-password count and lock end are cleared. */
  clearLoginLock(userId: string) {
    return this.prisma.user.update({ where: { userId }, data: { failedLoginCount: 0, lockedUntil: null } });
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
}
