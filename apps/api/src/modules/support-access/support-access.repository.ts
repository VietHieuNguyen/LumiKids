import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class SupportAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Only a guardian linked to the child may grant support for it. */
  guardianOwnsChild(guardianId: string, childId: string) {
    return this.prisma.guardianChild.findUnique({
      where: { guardianId_childId: { guardianId, childId } },
      select: { childId: true },
    });
  }

  createGrant(childId: string, guardianId: string, expiresAt: Date, hours: number) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.supportGrant.create({
        data: { childId, guardianId, expiresAt },
        select: grantSelect,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: guardianId,
          action: 'SUPPORT_GRANT_CREATED',
          targetType: 'Child',
          targetId: childId,
          detail: { grantId: row.grantId, hours },
        },
      });
      return row;
    });
  }

  listGrants(guardianId: string, childId: string) {
    return this.prisma.supportGrant.findMany({
      where: { guardianId, childId },
      orderBy: { grantedAt: 'desc' },

      select: grantSelect,
    });
  }

  /** Revokes only a grant that is still running; a finished grant is left as it is. */
  async revokeGrant(grantId: string, guardianId: string, childId: string, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.supportGrant.updateMany({
        where: { grantId, guardianId, childId, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (result.count)
        await tx.auditLog.create({
          data: {
            actorUserId: guardianId,
            action: 'SUPPORT_GRANT_REVOKED',
            targetType: 'Child',
            targetId: childId,
            detail: { grantId },
          },
        });
      return result.count === 1;
    });
  }

  findGrant(grantId: string, guardianId: string, childId: string) {
    return this.prisma.supportGrant.findFirst({
      where: { grantId, guardianId, childId },
      select: grantSelect,
    });
  }

  /** The running grant (if any) that lets support staff see this child right now. */
  activeGrant(childId: string, now: Date) {
    return this.prisma.supportGrant.findFirst({
      where: { childId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { expiresAt: 'desc' },
      select: grantSelect,
    });
  }

  /** Running grants across all children, for the support staff list. */
  activeGrants(now: Date) {
    return this.prisma.supportGrant.findMany({
      where: { revokedAt: null, expiresAt: { gt: now } },
      orderBy: { expiresAt: 'asc' },
      take: 100,
      select: { grantId: true, childId: true, expiresAt: true, child: { select: { fullName: true } } },
    });
  }

  child(childId: string) {
    return this.prisma.child.findUnique({
      where: { childId },
      select: { childId: true, fullName: true, dob: true, gender: true, status: true },
    });
  }

  /** Recent play of the child, all contexts: support needs the home history that school staff cannot see. */
  sessions(childId: string) {
    return this.prisma.playSession.findMany({
      where: { childId },
      orderBy: { startedAt: 'desc' },
      take: 50,
      select: {
        sessionId: true,
        startedAt: true,
        endedAt: true,
        status: true,
        context: true,
        eventCount: true,
      },
    });
  }
}

export const grantSelect = {
  grantId: true,
  childId: true,
  grantedAt: true,
  expiresAt: true,
  revokedAt: true,
} as const;
