import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AuthSessionsRepository } from '../src/modules/auth/auth-sessions.repository.js';
import { PasswordService } from '../src/modules/auth/password.service.js';
import { newRefreshToken } from '../src/modules/auth/refresh-token.js';
import { UsersService } from '../src/modules/users/users.service.js';

const testUrl = process.env.TEST_DATABASE_URL;

// Never falls back to DATABASE_URL or applies migrations automatically.
describe.skipIf(!testUrl)(
  'Auth sessions with real PostgreSQL (explicit test DB only)',
  () => {
    let prisma: PrismaService;
    let sessions: AuthSessionsRepository;
    let userId: string;

    beforeAll(async () => {
      if (!testUrl) throw new Error('TEST_DATABASE_URL is required.');
      let safeTarget = false;
      try {
        const url = new URL(testUrl);
        const database = decodeURIComponent(url.pathname.slice(1));
        safeTarget =
          ['postgresql:', 'postgres:'].includes(url.protocol) &&
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
          database.endsWith('_test') &&
          database !== 'lumikids_db';
      } catch {
        /* Never print a connection string. */
      }
      if (!safeTarget)
        throw new Error(
          'Integration tests require a local dedicated database whose name ends in _test.',
        );
      prisma = new PrismaService(
        { url: testUrl },
        { key: Buffer.alloc(32, 7) },
      );
      sessions = new AuthSessionsRepository(prisma);
      await prisma.onModuleInit();
    });
    beforeEach(async () => {
      userId = randomUUID();
      await prisma.user.create({
        data: {
          userId,
          email: `${userId}@example.test`,
          fullName: 'Integration fixture',
          phone: '',
          address: '',
          status: 'ACTIVE',
          passwordHash: await new PasswordService().hash(
            randomBytes(24).toString('base64url'),
          ),
        },
      });
    });
    afterEach(async () => {
      if (prisma && userId) await prisma.user.deleteMany({ where: { userId } });
    });
    afterAll(async () => {
      if (prisma) await prisma.onModuleDestroy();
    });

    it.each(['valid', 'revoked', 'expired', 'unknown'])(
      'checks %s session together with current principal',
      async (kind) => {
        const { sessionId } = await prisma.authSession.create({
          data: {
            userId,
            expiresAt: new Date(
              Date.now() + (kind === 'expired' ? -60000 : 60000),
            ),
            revokedAt: kind === 'revoked' ? new Date() : null,
          },
        });
        const users = new UsersService(prisma);
        const read = () =>
          users.requireActivePrincipal(
            userId,
            kind === 'unknown' ? randomUUID() : sessionId,
          );
        if (kind === 'valid') expect(await read()).toMatchObject({ userId });
        else
          await expect(read()).rejects.toThrow('Authentication is required.');
      },
    );

    it('isolates concurrent sessions and checks revocation again on the next read', async () => {
      const users = new UsersService(prisma);
      const { sessionId } = await sessions.create(
        userId, newRefreshToken(), new Date(Date.now() + 60000),
      );
      const results = await Promise.allSettled([
        users.requireActivePrincipal(userId, randomUUID()),
        users.requireActivePrincipal(userId, sessionId),
        users.requireActivePrincipal(randomUUID(), sessionId),
        users.requireActivePrincipal(userId),
      ]);
      expect(results.map((r) => r.status)).toEqual([
        'rejected', 'fulfilled', 'rejected', 'fulfilled',
      ]);
      await prisma.authSession.update({
        where: { sessionId }, data: { revokedAt: new Date() },
      });
      await expect(users.requireActivePrincipal(userId, sessionId)).rejects.toThrow(
        'Authentication is required.',
      );
    });
    it('rejects an active session belonging to another user', async () => {
      const other = await prisma.user.create({
        data: {
          email: randomUUID() + '@example.test',
          fullName: 'Fixture',
          phone: '',
          address: '',
          passwordHash: 'fixture',
        },
      });
      try {
        const { sessionId } = await prisma.authSession.create({
          data: {
            userId: other.userId,
            expiresAt: new Date(Date.now() + 60000),
          },
        });
        await expect(
          new UsersService(prisma).requireActivePrincipal(userId, sessionId),
        ).rejects.toThrow('Authentication is required.');
      } finally {
        await prisma.user.delete({ where: { userId: other.userId } });
      }
    });

    it('reads current principal without roles and rejects missing or disabled users', async () => {
      const users = new UsersService(prisma);
      expect(await users.requireActivePrincipal(userId)).toMatchObject({
        userId,
        roles: [],
        permissions: [],
      });
      await expect(users.requireActivePrincipal(randomUUID())).rejects.toThrow(
        'Authentication is required.',
      );
      await prisma.user.update({
        where: { userId },
        data: { status: 'DISABLED' },
      });
      await expect(users.requireActivePrincipal(userId)).rejects.toThrow(
        'Authentication is required.',
      );
    });

    it('reads distinct current permissions and applies role revocation immediately', async () => {
      const users = new UsersService(prisma);
      const teacher = await prisma.role.upsert({
        where: { code: 'ROLE_TEACHER' },
        update: {},
        create: { code: 'ROLE_TEACHER' },
      });
      const guardian = await prisma.role.upsert({
        where: { code: 'ROLE_GUARDIAN' },
        update: {},
        create: { code: 'ROLE_GUARDIAN' },
      });
      const permission = await prisma.permission.upsert({
        where: { code: 'READ_OWN_ACCOUNT' },
        update: {},
        create: { code: 'READ_OWN_ACCOUNT' },
      });
      for (const role of [teacher, guardian])
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.roleId,
              permissionId: permission.permissionId,
            },
          },
          update: {},
          create: {
            roleId: role.roleId,
            permissionId: permission.permissionId,
          },
        });
      await prisma.userRole.createMany({
        data: [teacher, guardian].map((r) => ({ userId, roleId: r.roleId })),
      });
      const result = await users.requireActivePrincipal(userId);
      const expected = users.toPrincipal(
        await prisma.user.findUniqueOrThrow({
          where: { userId },
          include: {
            roles: {
              include: {
                role: {
                  include: { permissions: { include: { permission: true } } },
                },
              },
            },
          },
        }),
      );
      expect({
        ...result,
        roles: result.roles.toSorted(),
        permissions: result.permissions.toSorted(),
      }).toEqual({
        ...expected,
        roles: expected.roles.toSorted(),
        permissions: expected.permissions.toSorted(),
      });
      expect(new Set(result.permissions).size).toBe(result.permissions.length);
      await prisma.userRole.deleteMany({ where: { userId } });
      expect(await users.requireActivePrincipal(userId)).toMatchObject({
        roles: [],
        permissions: [],
      });
    });

    it('binds current permissions to a live session of the same account', async () => {
      const users = new UsersService(prisma);
      const { sessionId } = await sessions.create(userId, newRefreshToken(), new Date(Date.now() + 60000));
      await expect(users.requireActivePrincipal(userId, sessionId)).resolves.toMatchObject({ userId });
      await expect(users.requireActivePrincipal(userId, randomUUID())).rejects.toThrow();
      const other = await prisma.user.create({
        data: { fullName: 'Other', email: randomUUID() + '@example.test', phone: '', address: '', status: 'ACTIVE', passwordHash: 'fixture' },
      });
      try {
        await expect(users.requireActivePrincipal(other.userId, sessionId)).rejects.toThrow();
      } finally {
        await prisma.user.delete({ where: { userId: other.userId } });
      }
      await prisma.authSession.update({ where: { sessionId }, data: { revokedAt: new Date() } });
      await expect(users.requireActivePrincipal(userId, sessionId)).rejects.toThrow();
      const expired = await sessions.create(userId, newRefreshToken(), new Date(0));
      await expect(users.requireActivePrincipal(userId, expired.sessionId)).rejects.toThrow();
    });

    it('serializes simultaneous rotations and commits replay revocation', async () => {
      const first = newRefreshToken();
      const session = await sessions.create(
        userId,
        first,
        new Date(Date.now() + 60000),
      );
      const results = await Promise.all([
        sessions.rotate(first.tokenId, first.value, newRefreshToken()),
        sessions.rotate(first.tokenId, first.value, newRefreshToken()),
      ]);
      expect(results.sort((a, b) => a.localeCompare(b))).toEqual([
        'reused',
        'rotated',
      ]);
      expect(
        (
          await prisma.authSession.findUniqueOrThrow({
            where: { sessionId: session.sessionId },
          })
        ).revokedAt,
      ).not.toBeNull();
      const tokens = await prisma.refreshToken.findMany({
        where: { sessionId: session.sessionId },
      });
      expect(tokens).toHaveLength(2);
      expect(tokens.filter((token) => token.usedAt === null)).toHaveLength(1);
      expect(JSON.stringify(tokens)).not.toContain(first.value);
    });
    it('does not revoke a session for a forged verifier and rejects refresh after logout', async () => {
      const token = newRefreshToken();
      const session = await sessions.create(
        userId,
        token,
        new Date(Date.now() + 60000),
      );
      const forged = `${token.tokenId}.${newRefreshToken().value.split('.')[1]}`;
      expect(
        await sessions.rotate(token.tokenId, forged, newRefreshToken()),
      ).toBe('invalid');
      expect(
        (
          await prisma.authSession.findUniqueOrThrow({
            where: { sessionId: session.sessionId },
          })
        ).revokedAt,
      ).toBeNull();
      await sessions.revoke(token.tokenId, token.value);
      expect(
        await sessions.rotate(token.tokenId, token.value, newRefreshToken()),
      ).toBe('invalid');
    });
    it('rejects an expired refresh token without issuing a successor', async () => {
      const token = newRefreshToken();
      const session = await sessions.create(userId, token, new Date(0));
      expect(
        await sessions.rotate(token.tokenId, token.value, newRefreshToken()),
      ).toBe('invalid');
      expect(
        await prisma.refreshToken.count({
          where: { sessionId: session.sessionId },
        }),
      ).toBe(1);
    });
  },
);
