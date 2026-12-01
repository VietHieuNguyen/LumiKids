import { catalogActivity } from '@lumikids/shared';
import { randomBytes, randomUUID } from 'node:crypto';
import { Logger, UnauthorizedException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  assessmentProfileResponseSchema,
  classificationContentSchema,
  recommendationsResponseSchema,
} from '@lumikids/shared';
import request from 'supertest';
import { renderAssessmentProfile } from '../../web/tests/render-assessment-profile.mjs';
import { AppModule } from '../src/app.module.js';
import { configureHttp } from '../src/common/http/configure-http.js';
import type {
  ChildPrincipal,
  Principal,
} from '../src/common/security/principal.js';
import { ChildAuthService } from '../src/modules/auth/child-auth.service.js';
import { childPrincipalPermissions } from '../src/modules/auth/child-permissions.js';
import { PrismaAssessmentSnapshots } from '../src/modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { adminFixture, stubStorageEnvironment } from './game-asset.fixtures.js';

const testUrl = process.env.TEST_DATABASE_URL;
const anchor = new Date('2026-11-29T10:00:00.000Z');
const yesterday = new Date(+anchor - 86_400_000);
const content = classificationContentSchema.parse({
  schemaVersion: 1,
  gameType: 'CLASSIFICATION',
  instruction: 'Phân loại',
  items: Array.from({ length: 5 }, (_, index) => ({
    id: `item-${index}`,
    assetId: randomUUID(),
    correctGroupId: 'correct',
  })),
  groups: [
    { id: 'correct', label: 'Nhóm đúng' },
    { id: 'wrong', label: 'Nhóm khác' },
  ],
  completionRule: 'ALL_ITEMS_CLASSIFIED_CORRECTLY',
});

function events(retries = 0) {
  return content.items
    .flatMap(({ id }, index) =>
      index < retries
        ? [
            { sourceId: id, targetId: 'wrong' },
            { sourceId: id, targetId: 'correct' },
          ]
        : [{ sourceId: id, targetId: 'correct' }],
    )
    .map((placement, index) => ({
      ...placement,
      schemaVersion: 1,
      actionType: 'CLASSIFY_DROP',
      eventId: randomUUID(),
      attemptIndex: index + 1,
      timestamp: new Date().toISOString(),
      result: placement.targetId === 'correct' ? 'CORRECT' : 'INCORRECT',
    }));
}

describe.skipIf(!testUrl)(
  'Assessment profile through gameplay, HTTP and view on a dedicated test DB',
  () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let ids: Awaited<ReturnType<typeof seedFixture>> | undefined;
    let child: ChildPrincipal;
    const adults = new Map<string, Principal>();
    const secret = randomBytes(48).toString('base64url');
    const testKey = randomBytes(32);

    beforeAll(async () => {
      if (!testUrl) throw new Error('TEST_DATABASE_URL is required.');
      const url = new URL(testUrl);
      if (
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        !decodeURIComponent(url.pathname).endsWith('_test')
      ) {
        throw new Error(
          'A local dedicated database whose name ends in _test is required.',
        );
      }
      prisma = new PrismaService({ url: testUrl }, { key: testKey });
      await prisma.onModuleInit();
      stubStorageEnvironment();
      vi.stubEnv('APP_MODE', 'standard');
      vi.stubEnv('DATABASE_URL', testUrl);
      vi.stubEnv('CHILD_DATA_KEY', testKey.toString('base64'));
      vi.stubEnv('JWT_ACCESS_SECRET', secret);
      vi.stubEnv('JWT_ISSUER', 'lumikids-api');
      vi.stubEnv('JWT_AUDIENCE', 'lumikids-web');
      vi.stubEnv('JWT_ACCESS_TTL_SECONDS', '900');
      vi.stubEnv('AUTH_ALLOWED_ORIGINS', 'http://localhost:3000');
      vi.stubEnv('AUTH_COOKIE_SECURE', 'false');

      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService)
        .useValue(prisma)
        .overrideProvider(UsersService)
        .useValue({
          requireActivePrincipal(userId: string) {
            const principal = adults.get(userId);
            if (!principal) throw new UnauthorizedException();
            return principal;
          },
        })
        .overrideProvider(ChildAuthService)
        .useValue({
          requireActiveChild(childId: string) {
            if (childId !== child?.childId) throw new UnauthorizedException();
            return child;
          },
        })
        .compile();
      app = module.createNestApplication();
      configureHttp(app);
      await app.init();
    });

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(anchor);
      ids = await seedFixture();
      child = {
        childId: ids.childId,
        fullName: 'Test child',
        permissions: [...childPrincipalPermissions],
      };
      adults.set(ids.teacherId, {
        ...adminFixture,
        userId: ids.teacherId,
        roles: ['ROLE_TEACHER'],
        permissions: ['READ_OWN_CLASSROOMS'],
      });
      adults.set(ids.otherTeacherId, {
        ...adminFixture,
        userId: ids.otherTeacherId,
        roles: ['ROLE_TEACHER'],
        permissions: ['READ_OWN_CLASSROOMS'],
      });
      adults.set(ids.guardianId, {
        ...adminFixture,
        userId: ids.guardianId,
        roles: ['ROLE_GUARDIAN'],
        permissions: ['MANAGE_FAMILY'],
      });
      adults.set(ids.unrelatedGuardianId, {
        ...adminFixture,
        userId: ids.unrelatedGuardianId,
        roles: ['ROLE_GUARDIAN'],
        permissions: ['MANAGE_FAMILY'],
      });
      adults.set(adminFixture.userId, {
        ...adminFixture,
        permissions: ['MANAGE_CLASSROOMS'],
      });
    });

    afterEach(async () => {
      vi.restoreAllMocks();
      vi.useRealTimers();
      adults.clear();
      if (!ids) return;
      const fixture = ids;
      ids = undefined;
      await prisma.$transaction(async (tx) => {
        const { childId } = fixture;
        await tx.adaptiveState.deleteMany({ where: { childId } });
        await tx.childDevelopmentProfile.deleteMany({ where: { childId } });
        await tx.skillState.deleteMany({ where: { childId } });
        await tx.criterionState.deleteMany({ where: { childId } });
        await tx.playSession.deleteMany({ where: { childId } });
        await tx.activityAssignment.deleteMany({
          where: {
            assignmentId: {
              in: [fixture.schoolAssignmentId, fixture.homeAssignmentId],
            },
          },
        });
        await tx.sharingConsent.deleteMany({ where: { childId } });
        await tx.classJoinRequest.deleteMany({ where: { childId } });
        await tx.classInvite.deleteMany({
          where: { classId: fixture.classId },
        });
        await tx.classroomEnrollment.deleteMany({ where: { childId } });
        await tx.child.delete({ where: { childId } });
        await tx.classroom.deleteMany({
          where: { schoolYearId: fixture.schoolYearId },
        });
        await tx.schoolYear.delete({
          where: { schoolYearId: fixture.schoolYearId },
        });
        await tx.activityVersionCriterion.deleteMany({
          where: { versionId: { in: fixture.versionIds } },
        });
        await tx.activityVersion.deleteMany({
          where: { versionId: { in: fixture.versionIds } },
        });
        await tx.user.deleteMany({
          where: {
            userId: {
              in: [
                fixture.teacherId,
                fixture.otherTeacherId,
                fixture.guardianId,
                fixture.unrelatedGuardianId,
              ],
            },
          },
        });
      });
    });

    afterAll(async () => {
      if (app) await app.close();
      else await prisma?.$disconnect();
      vi.unstubAllEnvs();
    });

    async function seedFixture() {
      return prisma.$transaction(async (tx) => {
        const user = (guardian = false) =>
          tx.user.create({
            data: {
              email: `${randomUUID()}@example.test`,
              fullName: 'Fixture',
              phone: '',
              address: '',
              passwordHash: 'fixture',
              ...(guardian
                ? { guardianProfile: { create: { relationship: 'OTHER' } } }
                : {}),
            },
            select: { userId: true },
          });
        const { userId: teacherId } = await user();
        const { userId: otherTeacherId } = await user();
        const { userId: guardianId } = await user(true);
        const { userId: unrelatedGuardianId } = await user(true);
        const { schoolYearId } = await tx.schoolYear.create({
          data: {
            name: `Profile ${randomUUID()}`,
            startDate: new Date('2026-09-01'),
            endDate: new Date('2027-05-31'),
          },
        });
        const classroom = (className: string, userId: string) =>
          tx.classroom.create({
            data: {
              className,
              schoolYearId,
              ageGroupId: 'AGE_5_6',
              teachers: { create: { userId } },
            },
          });
        const { classId } = await classroom('Profile', teacherId);
        const { classId: otherClassId } = await classroom(
          'Other class',
          otherTeacherId,
        );
        const { childId } = await tx.child.create({
          data: {
            fullName: 'Test child',
            dob: '2021-01-15',
            gender: 'FEMALE',
            origin: 'FAMILY',
            guardians: { create: { guardianId } },
          },
          select: { childId: true },
        });
        const { enrollmentId } = await tx.classroomEnrollment.create({
          data: { classId, childId, startedAt: new Date('2026-09-01') },
        });
        const { inviteId } = await tx.classInvite.create({
          data: {
            classId,
            createdBy: teacherId,
            codeDigest: randomBytes(32).toString('hex'),
            expiresAt: new Date('2026-12-01'),
            maxUses: 1,
          },
        });
        const { requestId } = await tx.classJoinRequest.create({
          data: {
            classId,
            childId,
            guardianId,
            inviteId,
            status: 'APPROVED',
            consentVersion: 'consent-v1',
            consentScope: ['ASSESSMENT'],
            consentedAt: yesterday,
            decidedBy: teacherId,
            decidedAt: yesterday,
          },
        });
        const { consentId } = await tx.sharingConsent.create({
          data: {
            classId,
            childId,
            guardianId,
            requestId,
            enrollmentId,
            version: 'consent-v1',
            scope: ['ASSESSMENT'],
            grantedAt: yesterday,
          },
        });
        const activityId = catalogActivity('CLASSIFICATION').activityId;
        const versionIds: string[] = [];
        for (const versionNumber of [1, 2]) {
          const { versionId } = await tx.activityVersion.create({
            data: {
              activityId,
              versionNumber: versionNumber + Math.floor(Math.random() * 1_000_000_000) + 1000,
              createdBy: teacherId,
              ageGroupId: 'AGE_5_6',
              saveRequestId: randomUUID(),
              saveFingerprint: '0'.repeat(64),
              difficulty: 'EASY',
              gameType: 'CLASSIFICATION',
              content,
              instruction: content.instruction,
              completionRule: content.completionRule,
              criterions: { create: { criterionCode: '51' } },
            },
          });
          versionIds.push(versionId);
        }
        const assignment = (source: 'TEACHER' | 'GUARDIAN') =>
          tx.activityAssignment.create({
            data: {
              source,
              classId: source === 'TEACHER' ? classId : null,
              createdBy: source === 'TEACHER' ? teacherId : guardianId,
              title: 'Profile fixture',
              targetLabel: 'Test child',
              targetType: 'CHILDREN',
              opensAt: new Date('2026-11-27'),
              items: {
                create: versionIds.map((versionId, position) => ({
                  versionId,
                  position,
                })),
              },
              recipients: { create: { childId } },
            },
          });
        const { assignmentId: schoolAssignmentId } =
          await assignment('TEACHER');
        const { assignmentId: homeAssignmentId } = await assignment('GUARDIAN');
        return {
          childId,
          teacherId,
          otherTeacherId,
          guardianId,
          unrelatedGuardianId,
          classId,
          otherClassId,
          consentId,
          schoolYearId,
          activityId,
          versionIds,
          schoolAssignmentId,
          homeAssignmentId,
        };
      });
    }

    const token = (subject: string, isChild = false) =>
      app.get(JwtService).signAsync(
        { tokenUse: isChild ? 'child_access' : 'access' },
        {
          secret,
          subject,
          issuer: 'lumikids-api',
          audience: 'lumikids-web',
          algorithm: 'HS256',
          expiresIn: 900,
          jwtid: randomUUID(),
        },
      );
    const teacherPath = (classId: string, childId: string) =>
      `/api/v1/teacher/classrooms/${classId}/children/${childId}/assessment-profile`;
    const childPath = (childId: string) =>
      `/api/v1/gameplay/children/${childId}/assessment-profile`;

    async function start(index = 0, home = false) {
      const fixture = ids!;
      const response = await request(app.getHttpServer())
        .post('/api/v1/gameplay/sessions')
        .auth(await token(fixture.childId, true), { type: 'bearer' })
        .send({
          startRequestId: randomUUID(),
          versionId: fixture.versionIds[index],
          assignmentId: home
            ? fixture.homeAssignmentId
            : fixture.schoolAssignmentId,
        })
        .expect(201);
      return response.body.data.sessionId as string;
    }

    async function submit(sessionId: string, batch = events()) {
      return request(app.getHttpServer())
        .post(`/api/v1/gameplay/sessions/${sessionId}/events`)
        .auth(await token(child.childId, true), { type: 'bearer' })
        .send({ events: batch })
        .expect(200);
    }

    it('projects actual scored gameplay through the guarded API and renders the profile', async () => {
      const {
        classId,
        childId,
        teacherId,
        guardianId,
        otherTeacherId,
        otherClassId,
        unrelatedGuardianId,
        consentId,
      } = ids!;
      vi.setSystemTime(yesterday);
      await submit(await start());
      vi.setSystemTime(anchor);
      await submit(await start(1), events(1));
      const third = await start(1);
      const batch = events(2);
      await submit(third, batch);
      expect((await submit(third, batch)).body.data.duplicates).toBe(
        batch.length,
      );
      const abandoned = await start();
      await request(app.getHttpServer())
        .post(`/api/v1/gameplay/sessions/${abandoned}/abandon`)
        .auth(await token(childId, true), { type: 'bearer' })
        .expect(200);
      await submit(await start(0, true));
      expect(
        await prisma.criterionEvaluation.count({
          where: { session: { childId } },
        }),
      ).toBe(4);

      const teacherRead = async (expectedStatus = 200) =>
        request(app.getHttpServer())
          .get(teacherPath(classId, childId))
          .auth(await token(teacherId), { type: 'bearer' })
          .expect(expectedStatus);
      const response = await teacherRead();
      expect(response.headers['cache-control']).toContain('no-store');
      const data = assessmentProfileResponseSchema.parse(response.body.data);
      // v2: one profile combining school (100, 90, 80) and home (100) with consent in force.
      expect(data.contexts).toEqual(['SCHOOL', 'HOME']);
      expect(data.profiles).toHaveLength(1);
      expect(data.profiles[0]).toMatchObject({
        ageGroup: '5-6',
        criteria: [
          {
            criterionCode: '51',
            scoreCS: 92.5,
            level: 'LEVEL_4',
            evidenceSessionCount: 4,
            evidenceDayCount: 2,
            evidenceContentSetCount: 2,
            evidenceBreakdown: {
              context: { SCHOOL: 3, HOME: 1 },
              difficulty: { EASY: 4, MEDIUM: 0, HARD: 0 },
            },
          },
        ],
      });
      expect(response.body.data.profiles[0].criteria[0]).not.toHaveProperty(
        'sessionIds',
      );

      const rendered = renderAssessmentProfile(response.body.data);
      expect(rendered).toContain('gồm lượt chơi ở lớp và ở nhà');

      // ADAPT-1: three EASY sessions averaging 90% raised the target to MEDIUM; the later EASY
      // home session does not count toward the next change.
      const adaptive = await prisma.adaptiveState.findFirstOrThrow({
        where: { childId, criterionCode: '51' },
        orderBy: { computedAt: 'desc' },
      });
      expect(adaptive).toMatchObject({
        ageGroup: '5-6',
        targetDifficulty: 'MEDIUM',
        ruleVersion: 'adapt-v1',
      });
      const suggestions = recommendationsResponseSchema.parse(
        (
          await request(app.getHttpServer())
            .get(
              `/api/v1/teacher/classrooms/${classId}/children/${childId}/recommendations`,
            )
            .auth(await token(teacherId), { type: 'bearer' })
            .expect(200)
        ).body.data,
      );
      expect(suggestions.ageGroup).toBe('5-6');
      expect(suggestions.contexts).toEqual(['SCHOOL', 'HOME']);
      expect(
        suggestions.targets.find((target) => target.criterionCode === '51'),
      ).toMatchObject({
        // No session at MEDIUM since the raise (the home one was EASY), so the raise is reported.
        targetDifficulty: 'MEDIUM',
        decision: 'RAISE',
        previousDifficulty: 'EASY',
      });
      // The fixture only has EASY games for CS 51, so nothing fits its MEDIUM target; every
      // suggestion is at its own criterion's target difficulty.
      for (const item of suggestions.recommendations)
        expect(item.targetDifficulty).toBe(
          suggestions.targets.find(
            (target) => target.criterionCode === item.criterionCode,
          )?.targetDifficulty,
        );
      expect(
        suggestions.recommendations.some((item) => item.criterionCode === '51'),
      ).toBe(false);
      const familySuggestions = await request(app.getHttpServer())
        .get(`/api/v1/family/children/${childId}/recommendations`)
        .auth(await token(guardianId), { type: 'bearer' })
        .expect(200);
      expect(familySuggestions.body.data.targets).toEqual(suggestions.targets);
      await request(app.getHttpServer())
        .get(`/api/v1/family/children/${childId}/recommendations`)
        .auth(await token(unrelatedGuardianId), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(
          `/api/v1/teacher/classrooms/${otherClassId}/children/${childId}/recommendations`,
        )
        .auth(await token(otherTeacherId), { type: 'bearer' })
        .expect(404);

      // FR-4.1 AC-03: the profile over time, with the same access as the profile.
      const trend = (
        await request(app.getHttpServer())
          .get(`/api/v1/family/children/${childId}/assessment-profile/trend`)
          .auth(await token(guardianId), { type: 'bearer' })
          .expect(200)
      ).body.data as {
        contexts: string[];
        trends: { ageGroup: string; points: { day: string; sessionCount: number }[] }[];
      };
      expect(trend.contexts).toEqual(['SCHOOL', 'HOME']);
      const points = trend.trends.find((item) => item.ageGroup === '5-6')?.points ?? [];
      expect(points.length).toBeGreaterThan(0);
      expect(points.map((point) => point.day)).toEqual(
        [...points.map((point) => point.day)].sort(),
      );
      expect(points.every((point) => point.sessionCount > 0)).toBe(true);
      await request(app.getHttpServer())
        .get(`/api/v1/family/children/${childId}/assessment-profile/trend`)
        .auth(await token(unrelatedGuardianId), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(
          `/api/v1/teacher/classrooms/${otherClassId}/children/${childId}/assessment-profile/trend`,
        )
        .auth(await token(otherTeacherId), { type: 'bearer' })
        .expect(404);

      const guardianPath = `/api/v1/family/children/${childId}/assessment-profile`;
      const guardianRead = async (expectedStatus = 200) =>
        request(app.getHttpServer())
          .get(guardianPath)
          .auth(await token(guardianId), { type: 'bearer' })
          .expect(expectedStatus);
      const guardianResponse = await guardianRead();
      expect(guardianResponse.body.data.contexts).toEqual(['SCHOOL', 'HOME']);
      expect(guardianResponse.body.data.profiles).toHaveLength(1);
      const admin = await request(app.getHttpServer())
        .get(`/api/v1/admin/children/${childId}/assessment-profile`)
        .auth(await token(adminFixture.userId), { type: 'bearer' })
        .expect(200);
      expect(admin.body.data.contexts).toEqual(['SCHOOL', 'HOME']);

      await request(app.getHttpServer())
        .get(teacherPath(otherClassId, childId))
        .auth(await token(otherTeacherId), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(teacherPath(classId, childId))
        .auth(await token(otherTeacherId), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(guardianPath)
        .auth(await token(unrelatedGuardianId), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(childPath(childId))
        .auth(await token(childId, true), { type: 'bearer' })
        .expect(200);
      await request(app.getHttpServer())
        .get(childPath(randomUUID()))
        .auth(await token(childId, true), { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(childPath(childId))
        .auth(await token(teacherId), { type: 'bearer' })
        .expect(403);
      await request(app.getHttpServer())
        .get(teacherPath(classId, childId))
        .auth(await token(childId, true), { type: 'bearer' })
        .expect(403);

      const latest = await prisma.criterionState.findFirstOrThrow({
        where: { childId, ruleVersion: 'cs-score-v2' },
        orderBy: { computedAt: 'desc' },
      });
      await prisma.criterionState.update({
        where: { criterionStateId: latest.criterionStateId },
        data: { windowEnd: new Date('2026-11-28') },
      });
      // A snapshot past its windowEnd is recomputed from the evaluations on read; these sessions are
      // still inside the 30-day window, so the result stands (system.md 6.3.2).
      expect(
        (await teacherRead()).body.data.profiles[0].criteria[0],
      ).toMatchObject({
        scoreCS: 92.5,
        level: 'LEVEL_4',
        lastSufficient: { level: 'LEVEL_4', score: 92.5 },
      });
      await prisma.sharingConsent.update({
        where: { consentId },
        data: { revokedAt: anchor },
      });
      await teacherRead(404);
      await guardianRead(404);
    });

    it('preserves eight simultaneous completions at one millisecond and one current snapshot', async () => {
      const fixture = ids!;
      // Prepare the overlapping starts directly. The normal start flow abandons earlier open sessions.
      const sessionIds = Array.from({ length: 8 }, () => randomUUID());
      await prisma.playSession.createMany({
        data: sessionIds.map((sessionId, index) => ({
          sessionId,
          childId: fixture.childId,
          startRequestId: randomUUID(),
          assignmentId: fixture.schoolAssignmentId,
          versionId: fixture.versionIds[index % 2],
          ageGroup: '5-6',
          context: 'SCHOOL',
          difficulty: 'EASY',
          startedAt: new Date(+anchor - 1000),
        })),
      });
      const responses = await Promise.all(sessionIds.map((id) => submit(id)));
      expect(
        responses.every((result) => result.body.data.status === 'COMPLETED'),
      ).toBe(true);
      const sessions = await prisma.playSession.findMany({
        where: { childId: fixture.childId },
        select: { endedAt: true, performance: true },
      });
      expect(sessions.map(({ endedAt }) => endedAt)).toEqual(
        sessionIds.map(() => anchor),
      );
      expect(
        sessions.every(
          (row) =>
            !Object.hasOwn(
              row.performance as object,
              'assessmentProfilePending',
            ),
        ),
      ).toBe(true);
      expect(
        await prisma.criterionEvaluation.count({
          where: { session: { childId: fixture.childId } },
        }),
      ).toBe(8);

      const criteria = await prisma.criterionState.findMany({
        where: { childId: fixture.childId },
        orderBy: { computedAt: 'asc' },
      });
      expect(criteria.map(({ computedAt }) => +computedAt)).toEqual(
        sessionIds.map((_, index) => +anchor + index),
      );
      expect(criteria.at(-1)).toMatchObject({
        evidenceSessionCount: 8,
        evidenceTaskCount: 40,
      });
      expect(
        await prisma.skillState.count({ where: { childId: fixture.childId } }),
      ).toBe(8);
      expect(
        await prisma.childDevelopmentProfile.count({
          where: { childId: fixture.childId },
        }),
      ).toBe(8);
      const profile = await request(app.getHttpServer())
        .get(teacherPath(fixture.classId, fixture.childId))
        .auth(await token(fixture.teacherId), { type: 'bearer' })
        .expect(200);
      expect(profile.body.data.profiles[0].criteria).toEqual([
        expect.objectContaining({
          evidenceSessionCount: 8,
          computedAt: new Date(+anchor + 7).toISOString(),
        }),
      ]);
    });

    it('keeps a retryable marker when aggregation fails and never logs the error payload', async () => {
      const { childId } = ids!;
      const writer = app.get(PrismaAssessmentSnapshots);
      vi.spyOn(writer, 'refreshCompletedSession').mockRejectedValueOnce(
        new Error('fixture name, score and login code'),
      );
      const errors = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});
      const sessionId = await start();
      expect((await submit(sessionId)).body.data.status).toBe('COMPLETED');
      const saved = await prisma.playSession.findUniqueOrThrow({
        where: { sessionId },
      });
      expect(saved.performance).toMatchObject({
        assessmentProfilePending: true,
      });
      expect(
        await prisma.criterionEvaluation.count({ where: { sessionId } }),
      ).toBe(1);
      expect(await prisma.criterionState.count({ where: { childId } })).toBe(0);
      expect(errors.mock.calls).toEqual([
        ['ASSESSMENT_PROFILE_REFRESH_FAILED'],
      ]);

      await writer.refreshCompletedSession(sessionId);
      await writer.refreshCompletedSession(sessionId);
      expect(await prisma.criterionState.count({ where: { childId } })).toBe(1);
      const recovered = await prisma.playSession.findUniqueOrThrow({
        where: { sessionId },
      });
      expect(recovered.performance).not.toHaveProperty(
        'assessmentProfilePending',
      );
    });
  },
);
