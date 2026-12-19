var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ForbiddenException, Injectable, UnauthorizedException, } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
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
};
let UsersService = class UsersService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    findForLogin(email) {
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
    async recordFailedLogin(userId, limit, lockMs, now) {
        const row = await this.prisma.user.update({
            where: { userId },
            data: { failedLoginCount: { increment: 1 } },
            select: { failedLoginCount: true },
        });
        if (row.failedLoginCount < limit)
            return { lockedUntil: null };
        const lockedUntil = new Date(now.getTime() + lockMs);
        await this.prisma.user.update({
            where: { userId },
            data: { failedLoginCount: 0, lockedUntil },
        });
        return { lockedUntil };
    }
    async clearFailedLogins(userId) {
        await this.prisma.user.update({
            where: { userId },
            data: { failedLoginCount: 0, lockedUntil: null },
        });
    }
    async requireActivePrincipal(userId, sessionId) {
        const rows = await this.prisma.$queryRaw `
      SELECT u."userId", u."fullName", u.email, u.phone, u.address, u.status,
        COALESCE(array_agg(DISTINCT r.code::text) FILTER (WHERE r.code IS NOT NULL), ARRAY[]::text[]) AS roles,
        COALESCE(array_agg(DISTINCT p.code::text) FILTER (WHERE p.code IS NOT NULL), ARRAY[]::text[]) AS permissions
      FROM "User" u
      LEFT JOIN "UserRole" ur ON ur."userId" = u."userId"
      LEFT JOIN "Role" r ON r."roleId" = ur."roleId"
      LEFT JOIN "RolePermission" rp ON rp."roleId" = r."roleId"
      LEFT JOIN "Permission" p ON p."permissionId" = rp."permissionId"
      WHERE u."userId" = ${userId}::uuid AND u.status = 'ACTIVE'
        AND (${sessionId ?? null}::uuid IS NULL OR EXISTS (
          SELECT 1 FROM "AuthSession" s
          WHERE s."sessionId" = ${sessionId ?? null}::uuid
            AND s."userId" = u."userId" AND s."revokedAt" IS NULL
            AND s."expiresAt" > ${new Date()}
        ))
      GROUP BY u."userId"
    `;
        const account = rows[0];
        if (!account)
            throw new UnauthorizedException('Authentication is required.');
        return account;
    }
    toPrincipal(account) {
        return {
            userId: account.userId,
            fullName: account.fullName,
            email: account.email,
            phone: account.phone,
            address: account.address,
            status: account.status,
            roles: account.roles.map(({ role }) => role.code),
            permissions: [
                ...new Set(account.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.code))),
            ],
        };
    }
    async getOwnAccount(actor, userId) {
        if (!buildAbility(actor).can('READ_OWN_ACCOUNT', subject('Account', { userId })))
            throw new ForbiddenException('You cannot access another account.');
        return this.requireActivePrincipal(userId);
    }
};
UsersService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], UsersService);
export { UsersService };
//# sourceMappingURL=users.service.js.map