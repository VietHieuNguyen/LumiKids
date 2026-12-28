import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { batchReads } from '../../prisma/read-batch.js';
import type { Principal } from '../../common/security/principal.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { subject } from '@casl/ability';
import { buildAbility } from '../../common/security/ability.js';

const accountSelect = {
  userId: true,
  fullName: true,
  email: true,
  phone: true,
  address: true,
  status: true,
  roles: {
    select: {
      role: {
        select: {
          code: true,
          permissions: { select: { permission: { select: { code: true } } } },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findForLogin(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: {
        ...accountSelect,
        passwordHash: true,
        failedLoginCount: true,
        lockedUntil: true,
      },
    });
  }

  /** Counts one wrong password; at the limit, locks sign-in until `lockedUntil`. Returns the new state. */
  async recordFailedLogin(
    userId: string,
    limit: number,
    lockMs: number,
    now: Date,
  ) {
    const row = await this.prisma.user.update({
      where: { userId },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    if (row.failedLoginCount < limit) return { lockedUntil: null };
    const lockedUntil = new Date(now.getTime() + lockMs);
    await this.prisma.user.update({
      where: { userId },
      data: { failedLoginCount: 0, lockedUntil },
    });
    return { lockedUntil };
  }

  async clearFailedLogins(userId: string) {
    await this.prisma.user.update({
      where: { userId },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
  }

  async requireActivePrincipal(
    userId: string,
    sessionId?: string,
  ): Promise<Principal> {
    const account = await this.readPrincipal({ userId, sessionId });
    if (!account)
      throw new UnauthorizedException('Authentication is required.');
    return account;
  }

  // Match each session to its own user, including when one user has several sessions.
  // Every batch reads current permissions, revocation and expiration from PostgreSQL.
  private readonly readPrincipal = batchReads<
    { userId: string; sessionId?: string }, Principal | undefined
  >(async (requests) => {
    const input = requests.map((request, idx) => ({ ...request, idx }));
    const rows = await this.prisma.$queryRaw<(Principal & { idx: number })[]>`
      SELECT q.idx, u."userId", u."fullName", u.email, u.phone, u.address, u.status,
        COALESCE(array_agg(DISTINCT r.code::text) FILTER (WHERE r.code IS NOT NULL), ARRAY[]::text[]) AS roles,
        COALESCE(array_agg(DISTINCT p.code::text) FILTER (WHERE p.code IS NOT NULL), ARRAY[]::text[]) AS permissions
      FROM jsonb_to_recordset(${JSON.stringify(input)}::jsonb)
        AS q(idx int, "userId" uuid, "sessionId" uuid)
      JOIN "User" u ON u."userId" = q."userId" AND u.status = 'ACTIVE'
      LEFT JOIN "UserRole" ur ON ur."userId" = u."userId"
      LEFT JOIN "Role" r ON r."roleId" = ur."roleId"
      LEFT JOIN "RolePermission" rp ON rp."roleId" = r."roleId"
      LEFT JOIN "Permission" p ON p."permissionId" = rp."permissionId"
      WHERE q."sessionId" IS NULL OR EXISTS (
          SELECT 1 FROM "AuthSession" s
          WHERE s."sessionId" = q."sessionId" AND s."userId" = u."userId"
            AND s."revokedAt" IS NULL AND s."expiresAt" > CURRENT_TIMESTAMP
        )
      GROUP BY q.idx, u."userId"
    `;
    const result = Array.from<Principal | undefined>({ length: requests.length });
    for (const { idx, ...account } of rows) result[idx] = account;
    return result;
  }, 2); // Allow adjacent socket events to share the same authorization query.

  toPrincipal(account: Account): Principal {
    return {
      userId: account.userId,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      address: account.address,
      status: account.status,
      roles: account.roles.map(({ role }) => role.code),
      permissions: [
        ...new Set(
          account.roles.flatMap(({ role }) =>
            role.permissions.map(({ permission }) => permission.code),
          ),
        ),
      ],
    };
  }

  async getOwnAccount(actor: Principal, userId: string): Promise<Principal> {
    // Permission checks do not replace this resource ownership check.
    if (
      !buildAbility(actor).can(
        'READ_OWN_ACCOUNT',
        subject('Account', { userId }),
      )
    )
      throw new ForbiddenException('You cannot access another account.');
    return this.requireActivePrincipal(userId);
  }
}
