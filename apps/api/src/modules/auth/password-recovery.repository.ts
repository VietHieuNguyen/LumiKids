import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PasswordRecoveryRepository {
  constructor(private readonly db: PrismaService) {}
  findGuardian(email: string) {
    return this.db.user.findFirst({ where: { email, status: 'ACTIVE', guardianProfile: { isNot: null } }, select: { userId: true } });
  }
  find(userId: string) { return this.db.passwordRecovery.findUnique({ where: { userId } }); }
  async issue(userId: string, codeDigest: string, expiresAt: Date): Promise<boolean> {
    const count = await this.db.$executeRaw`INSERT INTO "PasswordRecovery" ("userId", "codeDigest", "expiresAt") VALUES (${userId}::uuid, ${codeDigest}, ${expiresAt}) ON CONFLICT ("userId") DO UPDATE SET "codeDigest" = EXCLUDED."codeDigest", "expiresAt" = EXCLUDED."expiresAt", "attempts" = 0, "sentAt" = CURRENT_TIMESTAMP WHERE "PasswordRecovery"."sentAt" <= CURRENT_TIMESTAMP - INTERVAL '60 seconds'`;
    return count === 1;
  }
  fail(userId: string, codeDigest: string) {
    return this.db.passwordRecovery.updateMany({ where: { userId, codeDigest, attempts: { lt: 5 } }, data: { attempts: { increment: 1 } } });
  }
  consume(userId: string, codeDigest: string, passwordHash: string) {
    return this.db.$transaction(async tx => {
      const claimed = await tx.passwordRecovery.deleteMany({ where: { userId, codeDigest, expiresAt: { gt: new Date() }, attempts: { lt: 5 }, user: { status: 'ACTIVE', guardianProfile: { isNot: null } } } });
      if (claimed.count !== 1) return false;
      const changed = await tx.user.updateMany({ where: { userId, status: 'ACTIVE' }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
      if (changed.count !== 1) throw new Error('Account changed during password recovery.');
      await tx.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      return true;
    });
  }
}
