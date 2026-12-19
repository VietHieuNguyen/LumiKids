import { PromptRoster } from '../src/common/security/prompt-privacy.js';
import { catalogActivity } from '@lumikids/shared';
import { adminChildQuerySchema } from '@lumikids/shared';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ClassroomsRepository } from '../src/modules/classrooms/classrooms.repository.js';
import { FamilyRepository } from '../src/modules/family/family.repository.js';
import { NotificationsRepository } from '../src/modules/notifications/notifications.repository.js';
import { NotificationOutbox } from '../src/modules/notifications/notification-outbox.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { ChildAuthRepository } from '../src/modules/auth/child-auth.repository.js';
import { newRefreshToken } from '../src/modules/auth/refresh-token.js';

const testUrl = process.env.TEST_DATABASE_URL;

// Never falls back to DATABASE_URL or applies migrations automatically.
describe.skipIf(!testUrl)(
  'Classrooms with real PostgreSQL (explicit test DB only)',
  () => {
    let prisma: PrismaService;
    let classrooms: ClassroomsRepository;
    let childAuth: ChildAuthRepository;
    let schoolYearId: string;
    let classA: string;
    let classB: string;
    const fixtures: (() => Promise<void>)[] = [];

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
      prisma = new PrismaService({ url: testUrl }, { key: Buffer.alloc(32, 7) });
      classrooms = new ClassroomsRepository(prisma);
      childAuth = new ChildAuthRepository(prisma);
      await prisma.onModuleInit();
    });
    beforeEach(async () => {
      const year = await classrooms.createSchoolYear({
        name: `Fixture ${randomUUID()}`,
        startDate: new Date('2026-09-01T00:00:00.000Z'),
        endDate: new Date('2027-05-31T00:00:00.000Z'),
      });
      schoolYearId = year.schoolYearId;
      classA = (
        await classrooms.createClassroom({
          className: 'A',
          schoolYearId,
          ageGroupId: 'AGE_5_6',
        })
      ).classId;
      classB = (
        await classrooms.createClassroom({
          className: 'B',
          schoolYearId,
          ageGroupId: 'AGE_5_6',
        })
      ).classId;
    });
    afterEach(async () => {
      for (const cleanup of fixtures.splice(0)) await cleanup();
      const ids = [classA, classB];
      const children = await prisma.classroomEnrollment.findMany({
        where: { classId: { in: ids } },
        select: { childId: true },
      });
      const childIds = [...new Set(children.map((row) => row.childId))];
      await prisma.playSession.deleteMany({
        where: { childId: { in: childIds } },
      });
      await prisma.classroomEnrollment.deleteMany({
        where: { classId: { in: ids } },
      });
      await prisma.child.deleteMany({ where: { childId: { in: childIds } } });
      await prisma.classroom.deleteMany({ where: { classId: { in: ids } } });
      await prisma.schoolYear.deleteMany({ where: { schoolYearId } });
    });
    afterAll(async () => {
      await prisma?.onModuleDestroy();
    });

    const profile = {
      fullName: 'Integration child',
      dob: '2021-05-01',
      gender: 'FEMALE' as const,
    };

    it.each(['update', 'createManyAndReturn', 'updateManyAndReturn'])(
      'seals child fields at rest for %s and returns readable values',
      async (operation) => {
        const childId = randomUUID();
        const where = { childId };
        fixtures.push(async () => { await prisma.child.deleteMany({ where }); });
        if (operation === 'createManyAndReturn') {
          await prisma.child.createManyAndReturn({ data: [{ childId, ...profile }] });
        } else {
          await prisma.child.create({ data: { ...profile, childId, fullName: 'Old', dob: '2020-01-01' } });
          const data = { fullName: { set: profile.fullName }, dob: { set: profile.dob } };
          if (operation === 'update') await prisma.child.update({ where, data });
          else await prisma.child.updateManyAndReturn({ where, data });
        }
        const [raw] = await prisma.$queryRaw<{ fullName: string; dob: string }[]>
          `SELECT "fullName", dob FROM "Child" WHERE "childId" = ${childId}::uuid`;
        expect(raw.fullName).toMatch(/^v1:/);
        expect(raw.dob).toMatch(/^v1:/);
        expect(await prisma.child.findUniqueOrThrow({ where })).toMatchObject(profile);
      },
    );

    it('rolls back the child status when its mandatory audit cannot be written', async () => {
      const { childId } = await classrooms.createChild(profile, classA, new Date());
      await expect(classrooms.setChildStatus(childId, 'DISABLED', 'invalid-uuid', 'rollback')).rejects.toThrow();
      expect(await classrooms.findChild(childId)).toMatchObject({ status: 'ACTIVE' });
      expect(await prisma.auditLog.count({ where: { targetId: childId } })).toBe(0);
    });

    it('serializes an archive against a transfer and rejects disabled children', async () => {
      const { childId } = await classrooms.createChild(profile, classA, new Date());
      const current = (await classrooms.findCurrentEnrollment(childId))!;
      const results = await Promise.allSettled([
        classrooms.updateClassroom(classB, { status: 'ARCHIVED' }),
        classrooms.transfer(current, childId, classB, new Date()),
      ]);
      expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
      const target = await classrooms.findClassroom(classB);
      expect(await classrooms.countCurrentChildren(classB)).toBe(target?.status === 'ACTIVE' ? 1 : 0);
      await classrooms.setChildStatus(childId, 'DISABLED', randomUUID(), 'test');
      await expect(classrooms.placeSchoolChild(childId, classA, new Date())).rejects.toMatchObject({ publicCode: 'CHILD_DISABLED' });
      expect(await prisma.auditLog.count({ where: { targetId: childId, action: 'CHILD_STATUS_CHANGED' } })).toBe(1);
    });

    it('keeps one open enrollment per child and a closed history on transfer', async () => {
      const start = new Date();
      const { childId } = await classrooms.createChild(profile, classA, start);
      // The database itself refuses a second open enrollment.
      await expect(
        prisma.classroomEnrollment.create({
          data: { classId: classB, childId },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
      const current = await classrooms.findCurrentEnrollment(childId);
      expect(current?.classId).toBe(classA);
      if (!current) return;
      expect(await classrooms.transfer(current, childId, classB, start)).toBe(
        true,
      );
      // The same open enrollment cannot be closed twice (a concurrent transfer loses).
      expect(
        await classrooms.transfer(current, childId, classA, new Date()),
      ).toBe(false);
      const inA = await classrooms.listPeriods(classA, childId);
      const inB = await classrooms.listPeriods(classB, childId);
      expect(inA).toHaveLength(1);
      expect(inA[0].endedAt).not.toBeNull();
      expect(inB).toEqual([{ startedAt: inA[0].endedAt, endedAt: null }]);
    });

    /** A child who joined class A through a guardian's approved request, with a live consent. */
    async function joinedThroughGuardian(version = 'consent-v2') {
      const { childId } = await prisma.child.create({ data: { ...profile, origin: 'FAMILY' } });
      const guardian = await prisma.user.create({
        data: {
          fullName: 'Guardian', email: `${randomUUID()}@example.test`, address: '', passwordHash: 'fixture', phone: '', status: 'ACTIVE',
          guardianProfile: { create: { relationship: 'MOTHER', children: { create: { childId } } } },
        },
      });
      const guardianId = guardian.userId;
      const joinedAt = new Date('2026-09-05T00:00:00.000Z');
      const scope = ['ASSESSMENT', 'PLAY_RESULTS'];
      const { inviteId } = await prisma.classInvite.create({
        data: {
          classId: classA, createdBy: guardianId, maxUses: 1,
          codeDigest: randomUUID().replaceAll('-', '').repeat(2),
          expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      });
      const { requestId } = await prisma.classJoinRequest.create({
        data: {
          classId: classA, childId, guardianId, inviteId, status: 'APPROVED',
          consentVersion: version, consentScope: scope, consentedAt: joinedAt,
          decidedBy: guardianId, decidedAt: joinedAt,
        },
      });
      const { enrollmentId } = await prisma.classroomEnrollment.create({
        data: { classId: classA, childId, startedAt: joinedAt },
      });
      await prisma.sharingConsent.create({
        data: {
          classId: classA, childId, guardianId, requestId, enrollmentId,
          version, scope, grantedAt: joinedAt,
        },
      });
      fixtures.push(async () => {
        await prisma.sharingConsent.deleteMany({ where: { childId } });
        await prisma.classJoinRequest.deleteMany({ where: { childId } });
        await prisma.classInvite.delete({ where: { inviteId } });
        await prisma.classroomEnrollment.deleteMany({ where: { childId } });
        await prisma.child.delete({ where: { childId } });
        await prisma.user.delete({ where: { userId: guardianId } });
      });
      return { childId, guardianId, requestId };
    }
    async function moveToClassB(childId: string) {
      const current = await classrooms.findCurrentEnrollment(childId);
      if (!current) throw new Error('The fixture child has no class.');
      const now = new Date('2026-10-01T00:00:00.000Z');
      expect(await classrooms.transfer(current, childId, classB, now)).toBe(true);
    }

    it('keeps class-only consent until its original guardian confirms this enrollment', async () => {
      const { childId, guardianId } = await joinedThroughGuardian('consent-v1');
      const family = new FamilyRepository(prisma);
      const from = await classrooms.findCurrentEnrollment(childId);
      if (!from) throw new Error('No current enrollment');
      const now = new Date('2026-09-22T08:00:00.000Z');
      await expect(classrooms.transfer(from, childId, classB, now)).rejects.toMatchObject({ publicCode: 'TRANSFER_CONSENT_REQUIRED' });
      expect(await classrooms.findCurrentEnrollment(childId)).toEqual(from);
      expect(await family.renewConsent(randomUUID(), childId, from.enrollmentId, now)).toBe(false);
      expect(await family.renewConsent(guardianId, childId, randomUUID(), now)).toBe(false);
      expect(await family.renewConsent(guardianId, childId, from.enrollmentId, now)).toBe(true);
      expect(await family.renewConsent(guardianId, childId, from.enrollmentId, now)).toBe(false);
      await moveToClassB(childId);
      const saved = await prisma.sharingConsent.findFirstOrThrow({ where: { childId }, include: { request: true } });
      expect(saved).toMatchObject({
        classId: classB, version: 'consent-v2', grantedAt: now,
        request: { classId: classA, consentVersion: 'consent-v1' },
      });
    });

    it('carries the live sharing consent to the new class on transfer', async () => {
      const { childId } = await joinedThroughGuardian();
      await moveToClassB(childId);
      expect(await classrooms.teacherPlayAccess(classA, childId)).toBeNull();
      expect(await classrooms.teacherPlayAccess(classB, childId)).toEqual({ includeHome: true });
      expect(await classrooms.sharesPlayResults(classB, childId)).toBe(true);
      expect(await classrooms.sharesPlayResults(classA, childId)).toBe(false);
      const consents = await prisma.sharingConsent.findMany({ where: { childId } });
      expect(consents).toHaveLength(1);
      expect(consents[0]).toMatchObject({ classId: classB, revokedAt: null });
    });

    it('cannot approve a pending join while archiving the same class', async () => {
      const { childId, guardianId, requestId } = await joinedThroughGuardian();
      await prisma.sharingConsent.deleteMany({ where: { childId } });
      await prisma.classroomEnrollment.deleteMany({ where: { childId } });
      await prisma.classJoinRequest.update({ where: { requestId }, data: { status: 'PENDING', decidedBy: null, decidedAt: null } });
      const family = new FamilyRepository(prisma);
      const request = await family.findJoinRequest(classA, requestId);
      const results = await Promise.allSettled([
        family.approve(request!, guardianId, new Date()),
        classrooms.updateClassroom(classA, { status: 'ARCHIVED' }),
      ]);
      expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
      const target = await classrooms.findClassroom(classA);
      expect(await classrooms.countCurrentChildren(classA)).toBe(target?.status === 'ACTIVE' ? 1 : 0);
      expect((await family.findJoinRequest(classA, requestId))?.status).toBe(target?.status === 'ACTIVE' ? 'APPROVED' : 'PENDING');
    });

    it('lets the guardian leave the new class after a transfer', async () => {
      const { childId, guardianId } = await joinedThroughGuardian();
      await moveToClassB(childId);
      const left = await new FamilyRepository(prisma).leaveClass(
        guardianId, childId, new Date('2026-11-01T00:00:00.000Z'),
      );
      expect(left).toBe(true);
      expect(await classrooms.findCurrentEnrollment(childId)).toBeNull();
    });

    it('stores one class transfer notification per guardian, even when sent twice', async () => {
      const { childId, guardianId } = await joinedThroughGuardian();
      const from = await classrooms.findCurrentEnrollment(childId);
      if (!from) throw new Error('The fixture child has no class.');
      await moveToClassB(childId);
      const notifications = new NotificationsService(new NotificationsRepository(prisma));
      const transfer = { childId, fromEnrollmentId: from.enrollmentId, fromClassId: classA, toClassId: classB };
      const eventId = 'transfer:' + from.enrollmentId;
      const event = await prisma.notificationOutbox.findUniqueOrThrow({ where: { eventId } });
      expect(event.payload).toEqual(transfer);
      const outbox = new NotificationOutbox(prisma, notifications);
      const deliver = vi.spyOn(notifications, 'notifyClassTransferred');
      deliver.mockImplementationOnce(async () => { throw new Error('offline'); });
      await prisma.notificationOutbox.update({ where: { eventId }, data: { availableAt: new Date(0) } });
      await outbox.flush();
      expect(await prisma.notificationOutbox.findUnique({ where: { eventId } })).toMatchObject({ attempts: 1, lastError: 'DELIVERY_FAILED' });
      await prisma.notificationOutbox.update({ where: { eventId }, data: { availableAt: new Date(0) } });
      await outbox.flush();
      expect(await prisma.notificationOutbox.findUnique({ where: { eventId } })).toBeNull();
      expect(await prisma.notificationDelivery.findUnique({where:{eventId}})).toMatchObject({attempts:2,latencyMs:expect.any(BigInt)});
      await prisma.notificationDelivery.delete({where:{eventId}});
      expect(await notifications.notifyClassTransferred(transfer)).toBe(0);
      const rows = await prisma.notification.findMany({ where: { userId: guardianId } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ type: 'CLASS_TRANSFERRED', title: 'Lớp mới: B' });
      expect(rows[0].body).toContain('đã đồng ý chia sẻ');
    });

    it('hides the earlier class period too once the guardian revokes a carried consent', async () => {
      const { childId } = await joinedThroughGuardian();
      await moveToClassB(childId);
      expect(await classrooms.listPeriods(classA, childId)).toHaveLength(1);
      await prisma.sharingConsent.updateMany({
        where: { childId },
        data: { revokedAt: new Date('2026-11-01T00:00:00.000Z') },
      });
      expect(await classrooms.teacherPlayAccess(classB, childId)).toBeNull();
      expect(await classrooms.listPeriods(classA, childId)).toEqual([]);
    });

    it('lists only the school play sessions started inside the given periods', async () => {
      const { childId } = await classrooms.createChild(
        profile,
        classA,
        new Date('2026-09-05T00:00:00.000Z'),
      );
      expect(await classrooms.teacherPlayAccess(classA, childId)).toEqual({ includeHome: false });
      // A throw-away author and game; sessions only need a version to point at.
      const author = await prisma.user.create({
        data: {
          email: `${randomUUID()}@example.test`,
          fullName: 'Integration author',
          phone: '',
          address: '',
          passwordHash: 'not-a-real-hash',
        },
      });
      const activity = { activityId: catalogActivity('COUNTING').activityId };
      const version = await prisma.activityVersion.create({
        data: {
          activityId: activity.activityId,
          versionNumber: Math.floor(Math.random() * 1_000_000_000) + 1000,
          createdBy: author.userId,
          ageGroupId: 'AGE_5_6',
          saveRequestId: randomUUID(),
          saveFingerprint: '0'.repeat(64),
          instruction: 'Fixture',
          difficulty: 'EASY',
          gameType: 'COUNTING',
          content: {},
          completionRule: 'CORRECT_CHOICE',
        },
      });
      fixtures.push(async () => {
        await prisma.playSession.deleteMany({
          where: { versionId: version.versionId },
        });
        await prisma.activityVersion.delete({
          where: { versionId: version.versionId },
        });
        await prisma.user.delete({ where: { userId: author.userId } });
      });
      for (const startedAt of ['2026-09-10', '2026-10-10', '2026-12-10'])
        await prisma.playSession.create({
          data: {
            childId,
            versionId: version.versionId,
            startRequestId: randomUUID(),
            startedAt: new Date(`${startedAt}T08:00:00.000Z`),
          },
        });
      // Inside the period too: school work is listed; home practice only with consent (includeHome).
      for (const [startedAt, context] of [['2026-10-15', 'SCHOOL'], ['2026-10-20', 'HOME']] as const)
        await prisma.playSession.create({
          data: {
            childId,
            versionId: version.versionId,
            startRequestId: randomUUID(),
            startedAt: new Date(`${startedAt}T08:00:00.000Z`),
            context,
          },
        });
      const page = await classrooms.listPlaySessions(
        childId,
        [
          {
            startedAt: new Date('2026-09-01T00:00:00.000Z'),
            endedAt: new Date('2026-11-01T00:00:00.000Z'),
          },
        ],
        1,
        20,
        false,
      );
      expect(page.total).toBe(1);
      expect(
        page.rows.map((row) => row.startedAt.toISOString().slice(0, 10)),
      ).toEqual(['2026-10-15']);
      const all = await classrooms.listPlaySessions(childId, [
        { startedAt: new Date('2026-09-01'), endedAt: new Date('2026-11-01') },
      ], 1, 20, true);
      expect(all.rows.filter(r => r.context === null)).toHaveLength(2);
    });

    it('places a child without a class and lists unassigned children', async () => {
      const { childId } = await prisma.child.create({
        data: profile,
        select: { childId: true },
      });
      try {
        const before = await classrooms.listUnassignedChildren();
        expect(before.map((row) => row.childId)).toContain(childId);
        await classrooms.placeSchoolChild(childId, classA, new Date());
        const after = await classrooms.listUnassignedChildren();
        expect(after.map((row) => row.childId)).not.toContain(childId);
        await expect(
          classrooms.placeSchoolChild(childId, classB, new Date()),
        ).resolves.toBe('HAS_CLASS');
      } finally {
        await prisma.classroomEnrollment.deleteMany({ where: { childId } });
        await prisma.child.delete({ where: { childId } });
      }
    });

    it('only opens enrolled names from the requesting teacher’s classes for prompt filtering', async () => {
      await classrooms.createChild(profile, classA, new Date());
      await classrooms.createChild({ ...profile, fullName: 'Other class' }, classB, new Date());
      const teacher = await prisma.user.create({
        data: { fullName: 'Teacher', email: `${randomUUID()}@example.test`, address: '', passwordHash: 'fixture', phone: '' },
      });
      fixtures.push(async () => {
        await prisma.classroomTeacher.deleteMany({ where: { userId: teacher.userId } });
        await prisma.user.delete({ where: { userId: teacher.userId } });
      });
      await prisma.classroomTeacher.create({ data: { classId: classA, userId: teacher.userId } });
      const roster = new PromptRoster(prisma);
      expect(await roster.childNamesOfTeacher(teacher.userId)).toEqual([profile.fullName]);
      expect(await roster.childNamesOfTeacher(randomUUID())).toEqual([]);
    });

    it('issues a first login code once under concurrent requests and checks the class and teacher', async () => {
      const { childId } = await classrooms.createChild(profile, classA, new Date());
      const teacher = await prisma.user.create({
        data: { fullName: 'Teacher', email: `${randomUUID()}@example.test`, address: '', passwordHash: 'fixture', phone: '' },
      });
      fixtures.push(async () => {
        await prisma.classroomTeacher.deleteMany({ where: { userId: teacher.userId } });
        await prisma.user.delete({ where: { userId: teacher.userId } });
      });
      await prisma.classroomTeacher.create({ data: { classId: classA, userId: teacher.userId } });
      const now = new Date();
      await expect(childAuth.insertFirstClassCode(childId, classA, randomUUID(), 'a'.repeat(64), now)).resolves.toBe('NOT_ELIGIBLE');
      await expect(childAuth.insertFirstClassCode(childId, classB, teacher.userId, 'a'.repeat(64), now)).resolves.toBe('NOT_ELIGIBLE');
      const codes = await Promise.all(['a', 'b'].map((character) =>
        childAuth.insertFirstClassCode(childId, classA, teacher.userId, character.repeat(64), now),
      ));
      expect(codes.sort()).toEqual(['NOT_ELIGIBLE', 'SAVED']);
      const current = await prisma.child.findUniqueOrThrow({ where: { childId } });
      await expect(childAuth.insertFirstClassCode(childId, classA, teacher.userId, 'c'.repeat(64), now)).resolves.toBe('NOT_ELIGIBLE');
      expect((await prisma.child.findUniqueOrThrow({ where: { childId } })).loginCodeDigest).toBe(current.loginCodeDigest);
    });

    it('places school children and leaves family profiles for consented enrollment', async () => {
      const school = await prisma.child.create({ data: profile });
      const home = await prisma.child.create({ data: profile });
      const guardian = await prisma.user.create({
        data: {
          fullName: 'Guardian', email: `${randomUUID()}@example.test`, address: '', passwordHash: 'fixture', phone: '',
          guardianProfile: { create: { relationship: 'MOTHER', children: { create: { childId: home.childId } } } },
        },
      });
      fixtures.push(async () => {
        await prisma.user.delete({ where: { userId: guardian.userId } });
        await prisma.child.delete({ where: { childId: home.childId } });
      });
      await expect(classrooms.placeSchoolChild(home.childId, classA, new Date())).resolves.toBe('FAMILY_PROFILE');
      await expect(classrooms.placeSchoolChild(school.childId, classA, new Date())).resolves.toBe('COMPLETED');
      await expect(classrooms.placeSchoolChild(school.childId, classB, new Date())).resolves.toBe('HAS_CLASS');
      expect(await classrooms.findCurrentEnrollment(home.childId)).toBeNull();
      // The directory filters run in the database.
      const page = (value: object) => classrooms.pageChildren(adminChildQuerySchema.parse(value));
      const inA = await page({ classId: classA });
      expect(inA.rows.map((row) => row.childId)).toEqual([school.childId]);
      expect(inA.rows[0].enrollments[0].classroom.classId).toBe(classA);
      const family = await page({ classId: 'none', managed: 'FAMILY' });
      expect(family.rows.map((row) => row.childId)).toContain(home.childId);
      expect(family.rows.map((row) => row.childId)).not.toContain(school.childId);
      expect((await page({ classId: classA, pageSize: 1, page: 2 })).rows).toHaveLength(0);
      expect(await classrooms.childIds(adminChildQuerySchema.parse({ classId: classA }), 10)).toEqual([
        { childId: school.childId, fullName: profile.fullName, status: 'ACTIVE', classId: classA, managedByFamily: false },
      ]);
      expect((await classrooms.findCurrentEnrollment(school.childId))?.classId).toBe(classA);
    });

    it('keeps login lock independent from status, invalidates exposed codes and never revives sessions', async () => {
      const { childId } = await classrooms.createChild(profile, classA, new Date());
      const admin = await prisma.user.create({ data: {
        email: randomUUID() + '@example.test', fullName: 'Admin', phone: '', address: '', passwordHash: 'x',
      } });
      fixtures.push(async () => {
        await prisma.childLoginLock.deleteMany({ where: { childId } });
        await prisma.childAuthSession.deleteMany({ where: { childId } });
        await prisma.user.delete({ where: { userId: admin.userId } });
      });
      const digest = 'b'.repeat(64);
      await childAuth.replaceLoginCode(childId, digest, new Date(), { actorUserId: childId, detail: { channel: 'ADMIN' } });
      const session = await childAuth.createSession(childId, newRefreshToken(), new Date(Date.now() + 3600000));
      expect(await childAuth.isActiveSession(childId, session.sessionId)).toBe(true);
      await childAuth.createLoginLock(childId, 'Lộ mã', admin.userId, new Date(), true);
      expect(await childAuth.findByCodeDigest(digest)).toBeNull();
      await classrooms.setChildStatus(childId, 'DISABLED', admin.userId, 'test');
      await classrooms.setChildStatus(childId, 'ACTIVE', admin.userId, 'test');
      expect(await childAuth.activeLoginLock(childId)).toBeTruthy();
      expect(await prisma.auditLog.count({ where: { targetId: childId, action: 'CHILD_LOGIN_LOCKED' } })).toBe(1);
      await childAuth.unlockLoginLock(childId, admin.userId, new Date(), 'Đã xác minh');
      expect(await childAuth.isActiveSession(childId, session.sessionId)).toBe(false);
      expect(await childAuth.lockHistory(childId)).toMatchObject([{ unlockReason: 'Đã xác minh' }]);
    });

    it('replacing a login code revokes the child sessions', async () => {
      const { childId } = await classrooms.createChild(
        profile,
        classA,
        new Date(),
      );
      const token = newRefreshToken();
      await childAuth.createSession(
        childId,
        token,
        new Date(Date.now() + 3600_000),
      );
      const digest = 'a'.repeat(64);
      expect(
        await childAuth.replaceLoginCode(childId, digest, new Date(), { actorUserId: childId, detail: { channel: 'ADMIN' } }),
      ).toBe(true);
      expect(await childAuth.findByCodeDigest(digest)).toMatchObject({
        childId,
      });
      const session = await childAuth.findToken(token.tokenId);
      expect(session?.session.revokedAt).not.toBeNull();
      await prisma.childAuthSession.deleteMany({ where: { childId } });
    });
  },
);
