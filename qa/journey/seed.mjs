import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
import { ClassroomsRepository } from '../../apps/api/dist/modules/classrooms/classrooms.repository.js';
import { loginCodeDigest } from '../../apps/api/dist/modules/auth/child-login-code.js';
import { catalogActivity, gameContentSchema, SHARING_CONSENT_SCOPE, SHARING_CONSENT_VERSION } from '../../packages/shared/dist/index.js';
import { ids, clockContent, png } from './fixtures/data.mjs';

const target = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV !== 'test' || target.hostname !== '127.0.0.1' ||
    !target.port || target.port === '5432' || target.pathname !== '/lumikids_db') {
  throw Error('Expected an isolated test container');
}
const db = new PrismaService({ url: target.href }, { key: Buffer.from(process.env.CHILD_DATA_KEY, 'base64') });
await db.onModuleInit();
try {
  const rooms = new ClassroomsRepository(db);
  const { userId } = await db.user.findUniqueOrThrow({ where: { email: 'teacher1@lumikids.local' } });
  const year = new Date().getUTCFullYear();
  const schoolYear = await rooms.createSchoolYear({
    name: `${year} - ${year + 1}`,
    startDate: new Date(Date.UTC(year, 0, 1)),
    endDate: new Date(Date.UTC(year + 1, 0, 1)),
  });
  const { classId } = await rooms.createClassroom({
    className: 'Lớp Hoa Nắng', schoolYearId: schoolYear.schoolYearId,
    ageGroupId: 'AGE_5_6', teacherUserIds: [userId],
  });
  const { childId } = await rooms.createChild(
    { fullName: 'Bé Mây', dob: `${year - 5}-01-01`, gender: 'FEMALE' },
    classId, new Date(Date.now() - 60_000),
  );
  await db.child.update({
    where: { childId },
    data: { loginCodeDigest: loginCodeDigest('ANAB2342', process.env.CHILD_LOGIN_CODE_SECRET), loginCodeIssuedAt: new Date() },
  });
  const content = gameContentSchema.parse({
    schemaVersion: 1, gameType: 'CLOCK_TIME', instruction: 'Bé hãy chỉnh đồng hồ.',
    questions: [
      { id: 'q1', hour: 3, minute: 0, start: { hour: 4, minute: 0 }, instruction: 'Chỉnh về ba giờ đúng.' },
      { id: 'q2', hour: 9, minute: 30, start: { hour: 9, minute: 25 }, instruction: 'Chỉnh về chín giờ rưỡi.' },
    ],
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
  await db.activityVersion.create({ data: {
    activityId: catalogActivity('CLOCK_TIME').activityId, versionNumber: 1,
    createdBy: userId, ageGroupId: 'AGE_5_6', description: 'Đồng hồ lớp Hoa Nắng',
    saveRequestId: randomUUID(), saveFingerprint: '1'.repeat(64), difficulty: 'EASY',
    gameType: 'CLOCK_TIME', content, instruction: content.instruction,
    completionRule: content.completionRule, criterions: { create: { criterionCode: '49' } },
  } });

  // Each suite owns its accounts and mutable children, including across Playwright workers.
  const people = {};
  for (const [role, names] of [
    ['teacher', ['game', 'lesson', 'assessment', 'invite', 'other']],
    ['guardian', ['family', 'linked', 'join', 'other', 'counting']],
  ]) {
    const original = await db.user.findUniqueOrThrow({ where: { email: `${role}1@lumikids.local` } });
    const roleRow = await db.role.findUniqueOrThrow({ where: { code: role === 'teacher' ? 'ROLE_TEACHER' : 'ROLE_GUARDIAN' } });
    for (const name of names) {
      const user = await db.user.create({ data: {
        email: `${role}-${name}@lumikids.local`, fullName: `E2E ${role} ${name}`, phone: '', address: '',
        passwordHash: original.passwordHash, status: 'ACTIVE', roles: { create: { roleId: roleRow.roleId } },
        ...(role === 'teacher' ? { teacherProfile: { create: {} } } : { guardianProfile: { create: { relationship: 'OTHER' } } }),
      } });
      people[`${role}-${name}`] = user.userId;
    }
  }
  for (const [classId, className, owner] of [
    [ids.classroom, 'Lớp Đánh Giá E2E', 'assessment'], [ids.inviteClass, 'Lớp Mã Mời E2E', 'invite'],
  ]) await db.classroom.create({ data: { classId, className, schoolYearId: schoolYear.schoolYearId,
    ageGroupId: 'AGE_5_6', teachers: { create: { userId: people[`teacher-${owner}`] } } } });
  const past = new Date(Date.now() - 7 * 86400000);
  for (const [childId, fullName, code, owner, inClass] of [
    [ids.freshChild, 'Bé Điểm Mới', 'FRES2345', 'linked', true],
    [ids.evidenceChild, 'Bé Đủ Bằng Chứng', 'ASMT2345', 'linked', true],
    [ids.countingChild, 'Bé Đếm E2E', 'CNTT2345', 'counting', false],
    [ids.familyChild, 'Bé Gia Đình E2E', 'FMMY2345', 'family', false],
    [ids.joinChild, 'Bé Xin Vào Lớp', 'JNNN2345', 'join', false],
  ]) {
    await db.child.create({ data: { childId, fullName, dob: `${year - 5}-01-01`, gender: 'FEMALE', origin: 'FAMILY',
      loginCodeDigest: loginCodeDigest(code, process.env.CHILD_LOGIN_CODE_SECRET), loginCodeIssuedAt: new Date(),
      guardians: { create: { guardianId: people[`guardian-${owner}`] } },
    } });
    if (inClass) {
      const enrollment = await db.classroomEnrollment.create({ data: { childId, classId: ids.classroom, startedAt: past } });
      const invite = await db.classInvite.create({ data: { classId: ids.classroom, createdBy: people['teacher-assessment'],
        codeDigest: randomUUID().replaceAll('-', '').repeat(2), maxUses: 1, expiresAt: new Date(Date.now() + 86400000) } });
      const request = await db.classJoinRequest.create({ data: { classId: ids.classroom, childId,
        guardianId: people['guardian-linked'], inviteId: invite.inviteId, status: 'APPROVED',
        consentVersion: SHARING_CONSENT_VERSION, consentScope: [...SHARING_CONSENT_SCOPE], consentedAt: past,
        decidedAt: past, decidedBy: people['teacher-assessment'] } });
      await db.sharingConsent.create({ data: { requestId: request.requestId, enrollmentId: enrollment.enrollmentId,
        classId: ids.classroom, childId, guardianId: people['guardian-linked'], version: SHARING_CONSENT_VERSION,
        scope: [...SHARING_CONSENT_SCOPE], grantedAt: past } });
    }
  }
  await db.gameAsset.create({ data: { id: ids.asset, name: 'Bóng đỏ E2E', objectKey: `game-assets/${ids.asset}.png`,
    originalFileName: 'ball.png', mimeType: 'image/png', sizeBytes: png.length, objectType: 'BALL',
    tags: ['ball', 'red', 'bóng', 'đỏ'], attributes: { color: 'RED' }, createdBy: userId } });
  const counting = gameContentSchema.parse({
    schemaVersion: 1, gameType: 'COUNTING', instruction: 'Con đếm bóng nhé!',
    items: ['a', 'b'].map(id => ({ id, assetId: ids.asset })),
    choices: [{ id: 'one', value: 1 }, { id: 'two', value: 2 }],
    correctChoiceId: 'two', completionRule: 'CORRECT_CHOICE',
  });
  await db.activityVersion.create({ data: {
    versionId: ids.familyCounting, activityId: catalogActivity('COUNTING').activityId, versionNumber: 7,
    createdBy: people['guardian-counting'], ageGroupId: 'AGE_5_6', description: 'Đếm bóng E2E',
    scope: 'FAMILY', saveRequestId: randomUUID(), saveFingerprint: '3'.repeat(64), difficulty: 'EASY',
    gameType: 'COUNTING', content: counting, instruction: counting.instruction, completionRule: counting.completionRule,
  } });
  for (const [versionId, number, scope, owner] of [
    [ids.clock, 2, 'LIBRARY', people['teacher-assessment']],
    [ids.clockOther, 3, 'LIBRARY', people['teacher-assessment']],
    [ids.familyClock, 4, 'FAMILY', people['guardian-family']],
  ]) await db.activityVersion.create({ data: {
    versionId, activityId: catalogActivity('CLOCK_TIME').activityId, versionNumber: number,
    createdBy: owner, ageGroupId: 'AGE_5_6', description: `Đồng hồ E2E ${scope} ${number}`,
    scope,
    saveRequestId: randomUUID(), saveFingerprint: '2'.repeat(64), difficulty: 'EASY', gameType: 'CLOCK_TIME',
    content: gameContentSchema.parse(versionId === ids.clockOther ? { ...clockContent,
      questions: clockContent.questions.map(q => ({ ...q, hour: q.hour + 1, start: { hour: q.hour + 2, minute: 0 } })) } : clockContent),
    instruction: clockContent.instruction, completionRule: clockContent.completionRule,
    ...(scope === 'LIBRARY' ? { criterions: { create: { criterionCode: '49' } } } : {}),
  } });
  for (const [assignmentId, assignedChild] of [[ids.freshAssignment, ids.freshChild], [ids.evidenceAssignment, ids.evidenceChild]]) {
    await db.activityAssignment.create({ data: { assignmentId, classId: ids.classroom, createdBy: people['teacher-assessment'],
      title: `Đồng hồ ${assignedChild === ids.freshChild ? 'mới' : 'đủ bằng chứng'}`, targetType: 'CHILDREN', targetLabel: '1 trẻ', opensAt: past,
      items: { create: [ids.clock, ids.clockOther].map((versionId, position) => ({ versionId, position })) },
      recipients: { create: { childId: assignedChild } },
    } });
  }
  // Two historical sessions, each 5 first-try answers worth 100. No snapshots are seeded.
  // The browser supplies the third session; expected CS = (100+100+100)/3 = 100.
  for (const [index, versionId] of [ids.clock, ids.clockOther].entries()) {
    const endedAt = new Date(Date.now() - (index + 1) * 86400000);
    const performance = { totalItemCount: 5, finalizedItemCount: 5, attemptCount: 5, completionDurationSeconds: 10,
      criterionCode: '49', activeDurationSeconds: 10, dataCompleteness: 'COMPLETE',
      criterionPerformance: { totalScoredItems: 5, finalizedScoredItems: 5, firstAttemptCorrectCount: 5,
        retryCorrectCount: 0, secondAttemptCorrectCount: 0, thirdAttemptCorrectCount: 0, hintCorrectCount: 0, hintCount: 0, attemptCount: 5 } };
    await db.playSession.create({ data: { childId: ids.evidenceChild, versionId, assignmentId: ids.evidenceAssignment,
      startRequestId: randomUUID(), context: 'SCHOOL', ageGroup: '5-6', difficulty: 'EASY', status: 'COMPLETED',
      startedAt: new Date(+endedAt - 10000), endedAt, lastEventAt: endedAt, lastSyncAt: endedAt,
      activeMs: 10000, performance, dataCompleteness: 'COMPLETE', eventCount: 5,
      evaluation: { create: { criterionCode: '49', score: 100, level: 'LEVEL_4', minimumItemsMet: true, ruleVersion: 'ce-score-v3', evaluatedAt: endedAt } },
      interactions: { create: clockContent.questions.map((q, i) => ({ eventId: randomUUID(), eventType: 'SET_CLOCK',
        actionData: { sourceId: q.id, hands: { hour: q.hour + index, minute: 0 }, adjustmentCount: 1 },
        result: 'CORRECT', attemptIndex: i + 1, sequenceNo: i + 1, durationMs: 2000,
        schemaVersion: 1, receivedAt: endedAt, clientTimestamp: new Date(+endedAt - (4 - i) * 2000) })) },
    } });
  }
} finally {
  await db.onModuleDestroy();
}
