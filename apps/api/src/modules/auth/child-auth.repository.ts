import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { verifierMatches } from './refresh-token.js';
import type { RotationResult } from './auth-sessions.repository.js';

const childSelect = {
  childId: true,
  fullName: true,
  status: true,
} as const satisfies Prisma.ChildSelect;

export type ChildAccount = Prisma.ChildGetPayload<{
  select: typeof childSelect;
}>;

/**
 * Children and their sign-in sessions. The refresh-token rotation mirrors AuthSessionsRepository on the
 * ChildAuthSession/ChildRefreshToken tables (same reuse detection and row locking).
 */
@Injectable()
export class ChildAuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The lock that is still running for this child, if any. */
  activeLoginLock(childId: string) {
    return this.prisma.childLoginLock.findFirst({
      where: { childId, unlockedAt: null },
      select: { lockId: true },
    });
  }

  currentLoginLock(childId: string) {
    return this.prisma.childLoginLock.findFirst({
      where: { childId, unlockedAt: null },
      select: { reason: true, lockedAt: true },
    });
  }

  async isActiveSession(childId: string, sessionId: string) {
    return !!await this.prisma.childAuthSession.findFirst({
      where: { childId, sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { sessionId: true },
    });
  }

  lockHistory(childId: string) {
    return this.prisma.childLoginLock.findMany({
      where: { childId }, orderBy: { lockedAt: 'desc' },
      select: {
        lockedBy: { select: { fullName: true } }, unlockedBy: { select: { fullName: true } },
        reason: true, lockedAt: true, unlockedAt: true, unlockReason: true,
      },
    });
  }

  /** Locks the sign-in and signs the child out everywhere, in one transaction. */
  async createLoginLock(childId: string, reason: string, lockedById: string, now: Date, invalidateCode: boolean): Promise<string> {
    const lockId = randomUUID();
    await this.prisma.$transaction([
      this.prisma.auditLog.create({ data: { actorUserId: lockedById, action: 'CHILD_LOGIN_LOCKED', targetType: 'Child', targetId: childId, detail: { lockId, channel: 'ADMIN', invalidateCode } } }),
      this.prisma.child.update({
        where: { childId },
        data: invalidateCode ? { loginCodeDigest: null, loginCodeIssuedAt: null } : { updatedAt: now },
      }),
      this.prisma.childLoginLock.create({
        data: { lockId, childId, reason, lockedById, lockedAt: now },
        select: { lockId: true },
      }),
      this.prisma.childAuthSession.updateMany({
        where: { childId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    return lockId;
  }

  async unlockLoginLock(childId: string, unlockedById: string, now: Date, unlockReason: string): Promise<boolean> {
    return this.prisma.$transaction(async tx => {
      const result = await tx.childLoginLock.updateMany({
        where: { childId, unlockedAt: null },
        data: { unlockedAt: now, unlockedById, unlockReason },
      });
      if (result.count) await tx.auditLog.create({ data: {
        actorUserId: unlockedById, action: 'CHILD_LOGIN_UNLOCKED', targetType: 'Child', targetId: childId, detail: { channel: 'ADMIN' },
      } });
      return result.count > 0;
    });
  }

  /** Running locks on children who are in this class now, for the class teacher. */
  locksForClass(classId: string) {
    return this.prisma.childLoginLock.findMany({
      where: {
        unlockedAt: null,
        child: { enrollments: { some: { classId, endedAt: null } } },
      },
      orderBy: { lockedAt: 'asc' },
      select: {
        lockId: true,
        childId: true,
        reason: true,
        lockedAt: true,
        child: { select: { fullName: true } },
        lockedBy: { select: { fullName: true } },
      },
    });
  }

  findByCodeDigest(loginCodeDigest: string) {
    return this.prisma.child.findUnique({
      where: { loginCodeDigest },
      select: childSelect,
    });
  }

  findById(childId: string) {
    return this.prisma.child.findUnique({
      where: { childId },
      select: childSelect,
    });
  }

  /**
   * A child may sign in while enrolled in a class that is still active, or while a guardian manages
   * the child at home (family flow: the guardian picks the games).
   */
  async hasCurrentClass(childId: string): Promise<boolean> {
    const [enrolled, guardians] = await Promise.all([
      this.prisma.classroomEnrollment.count({
        where: { childId, endedAt: null, classroom: { status: 'ACTIVE' } },
      }),
      this.prisma.guardianChild.count({
        where: { childId, guardian: { user: { status: 'ACTIVE' } } },
      }),
    ]);
    return enrolled + guardians > 0;
  }

  /** Atomically installs a first code only while the teacher still manages this active enrollment. */
  insertFirstClassCode(childId: string, classId: string, teacherId: string, digest: string, issuedAt: Date) {
    return this.insertFirstCode(childId, teacherId, digest, issuedAt, classId);
  }

  async insertFirstCode(childId: string, actorUserId: string, digest: string, issuedAt: Date, classId?: string) {
    try {
      return await this.prisma.$transaction(async tx => {
        const result = await tx.child.updateMany({
          where: {
            childId, status: 'ACTIVE', loginLocks: { none: { unlockedAt: null } }, loginCodeDigest: null, loginCodeIssuedAt: null,
            ...(classId ? {
              enrollments: { some: { classId, endedAt: null, classroom: { status: 'ACTIVE', teachers: { some: { userId: actorUserId } } } } },
            } : {
              guardians: { some: { guardianId: actorUserId } }, enrollments: { none: { endedAt: null } },
            }),
          },
          data: { loginCodeDigest: digest, loginCodeIssuedAt: issuedAt },
        });
        if (result.count) await tx.auditLog.create({ data: {
          actorUserId, action: 'CHILD_LOGIN_CODE_ISSUED', targetType: 'Child', targetId: childId,
          detail: classId ? { channel: 'CLASS_INITIAL', classId } : { channel: 'GUARDIAN_INITIAL' },
        } });
        return result.count ? 'SAVED' as const : 'NOT_ELIGIBLE' as const;
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002')
        return 'COLLISION' as const;
      throw error;
    }
  }

  /**
   * Replaces the child's login code and signs the child out everywhere: whoever held the old code (or a
   * session opened with it) loses access at once. False if the digest collides with another child's code.
   */
  async replaceLoginCode(
    childId: string,
    loginCodeDigest: string,
    issuedAt: Date,
    audit: CodeAudit,
  ): Promise<boolean> {
    try {
      await this.prisma.$transaction([
        this.prisma.auditLog.create({ data: { ...audit, action: 'CHILD_LOGIN_CODE_ISSUED', targetType: 'Child', targetId: childId } }),
        this.prisma.child.update({
          where: { childId, status: 'ACTIVE', loginLocks: { none: { unlockedAt: null } } },
          data: { loginCodeDigest, loginCodeIssuedAt: issuedAt },
        }),
        this.prisma.childAuthSession.updateMany({
          where: { childId, revokedAt: null },
          data: { revokedAt: issuedAt },
        }),
      ]);
      return true;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      )
        return false;
      throw error;
    }
  }

  createSession(
    childId: string,
    token: { tokenId: string; verifier: string },
    expiresAt: Date,
  ) {
    return this.prisma.childAuthSession.create({
      data: {
        childId,
        expiresAt,
        tokens: {
          create: {
            tokenId: token.tokenId,
            verifier: token.verifier,
            expiresAt,
          },
        },
      },
    });
  }

  findToken(tokenId: string) {
    return this.prisma.childRefreshToken.findUnique({
      where: { tokenId },
      include: { session: true },
    });
  }

  private async lockSession(
    tx: Prisma.TransactionClient,
    sessionId: string,
  ): Promise<void> {
    await tx.$queryRaw`SELECT "sessionId" FROM "ChildAuthSession" WHERE "sessionId" = ${sessionId}::uuid FOR UPDATE`;
  }

  async rotate(
    tokenId: string,
    value: string,
    replacement: { tokenId: string; verifier: string },
  ): Promise<RotationResult> {
    return this.prisma.$transaction(
      async (tx) => {
        const candidate = await tx.childRefreshToken.findUnique({
          where: { tokenId },
        });
        if (!candidate || !verifierMatches(value, candidate.verifier))
          return 'invalid';
        await this.lockSession(tx, candidate.sessionId);
        const token = await tx.childRefreshToken.findUnique({
          where: { tokenId },
          include: { session: true },
        });
        const now = new Date();
        if (
          !token ||
          token.session.revokedAt ||
          token.session.expiresAt <= now ||
          token.expiresAt <= now
        )
          return 'invalid';
        if (token.usedAt) {
          // Return rather than throw so the replay revocation commits.
          await tx.childAuthSession.update({
            where: { sessionId: token.sessionId },
            data: { revokedAt: now },
          });
          return 'reused';
        }
        const claimed = await tx.childRefreshToken.updateMany({
          where: { tokenId, usedAt: null },
          data: { usedAt: now },
        });
        if (claimed.count !== 1) return 'invalid';
        await tx.childRefreshToken.create({
          data: {
            tokenId: replacement.tokenId,
            verifier: replacement.verifier,
            sessionId: token.sessionId,
            expiresAt: token.session.expiresAt,
          },
        });
        return 'rotated';
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  async revoke(tokenId: string, value: string): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        const token = await tx.childRefreshToken.findUnique({
          where: { tokenId },
        });
        if (!token || !verifierMatches(value, token.verifier)) return;
        await this.lockSession(tx, token.sessionId);
        await tx.childAuthSession.updateMany({
          where: { sessionId: token.sessionId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}

export type CodeAudit = { actorUserId: string; detail: { channel: 'CLASS' | 'ADMIN' | 'GUARDIAN'; classId?: string } };
