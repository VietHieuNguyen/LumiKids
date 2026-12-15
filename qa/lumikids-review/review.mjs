import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { PrismaService } from './dist/prisma/prisma.service.js';
import { ClassroomsRepository } from './dist/modules/classrooms/classrooms.repository.js';
import { AssignmentsRepository } from './dist/modules/learning-content/assignments.repository.js';
import { loginCodeDigest } from './dist/modules/auth/child-login-code.js';
import cfg from './dist/common/config/child-auth.config.js';
import { catalogActivity, gameContentSchema } from '@lumikids/shared';
const url = process.env.DATABASE_URL;
if (
  url !== 'postgresql://postgres:local_6813@127.0.0.1:55349/lumi_preview_test' ||
  process.env.NODE_ENV === 'production'
)
  throw Error('local sandbox required');
const db = new PrismaService({ url }, { key: Buffer.from(process.env.CHILD_DATA_KEY, 'base64') });
await db.onModuleInit();
try {
  const c = new ClassroomsRepository(db),
    a = new AssignmentsRepository(db);
  const user = async (name) =>
    (await db.user.findUniqueOrThrow({ where: { email: name + '@lumikids.local' } })).userId;
  const teacher = await user('hieunguyen'),
    guardian = await user('viethieu');
  const date = (d) => new Date(Date.now() + 86400000 * d);
  const year =
    (await db.schoolYear.findFirst()) ??
    (await c.createSchoolYear({
      name: '2026 - 2027',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-01'),
    }));
  const room = async (className) =>
    (await db.classroom.findFirst({ where: { className } })) ??
    (await c.createClassroom({
      className,
      schoolYearId: year.schoolYearId,
      ageGroupId: 'AGE_5_6',
      teacherUserIds: [teacher],
    }));
  const { classId } = await room('Lá 1 · Hướng Dương');
  const other = (await room('Lá 2 · Mặt Trời')).classId;
  const kids = [];
  for (const [i, fullName] of [
    'Nguyễn Minh An',
    'Lê Gia Bình',
    'Trần Bảo Chi',
    'Đỗ Hồng Hà',
    'Phạm Anh Thư',
    'Võ Đức Nam',
  ].entries()) {
    const loginCodeDigestValue = loginCodeDigest('ANAB234' + (i + 2), cfg().codeSecret);
    const row =
      (await db.child.findFirst({ where: { loginCodeDigest: loginCodeDigestValue } })) ??
      (await c.createChild(
        { fullName, dob: '2021-0' + (i + 2) + '-08', gender: [0, 1, 5].includes(i) ? 'MALE' : 'FEMALE' },
        classId,
        date(-85),
      ));
    await db.child.update({
      where: { childId: row.childId },
      data: { loginCodeDigest: loginCodeDigestValue, loginCodeIssuedAt: new Date() },
    });
    kids.push(row.childId);
  }
  const childId = kids[0];
  for (const id of kids.slice(0, 2))
    await db.guardianChild.upsert({
      where: { guardianId_childId: { guardianId: guardian, childId: id } },
      create: { guardianId: guardian, childId: id },
      update: {},
    });
  for (const id of kids.slice(0, 2)) {
    await db.child.update({ where: { childId: id }, data: { origin: 'FAMILY' } });
    const enrollment = await db.classroomEnrollment.findFirst({
      where: { classId, childId: id },
      include: { consent: true },
    });
    if (!enrollment.consent)
      await db.$transaction(async (tx) => {
        const { inviteId } = await tx.classInvite.create({
          data: {
            classId,
            createdBy: teacher,
            codeDigest: randomUUID().replaceAll('-', '').repeat(2),
            expiresAt: date(7),
            maxUses: 1,
          },
        });
        const scope = ['PROFILE', 'ASSESSMENT', 'PLAY_RESULTS'];
        const { requestId } = await tx.classJoinRequest.create({
          data: {
            classId,
            childId: id,
            guardianId: guardian,
            inviteId,
            status: 'APPROVED',
            consentVersion: 'consent-v2',
            consentScope: scope,
            consentedAt: date(-86),
            decidedBy: teacher,
            decidedAt: date(-85),
          },
        });
        await tx.sharingConsent.create({
          data: {
            classId,
            childId: id,
            guardianId: guardian,
            requestId,
            enrollmentId: enrollment.enrollmentId,
            version: 'consent-v2',
            scope,
            grantedAt: date(-85),
          },
        });
      });
  }
  for (const id of kids.slice(0, 2)) {
    const row = await db.classJoinRequest.findFirstOrThrow({ where: { childId: id, classId } });
    await db.classJoinRequest.update({
      where: { requestId: row.requestId },
      data: { requestedAt: row.consentedAt },
    });
    await db.classInvite.update({
      where: { inviteId: row.inviteId },
      data: { useCount: 1, createdAt: date(-87), expiresAt: date(-80) },
    });
  }
  const activityId = catalogActivity('CLOCK_TIME').activityId;
  const content = gameContentSchema.parse({
    schemaVersion: 1,
    gameType: 'CLOCK_TIME',
    instruction: 'Bé hãy quay kim giờ và kim phút rồi bấm xác nhận nhé!',
    questions: [
      {
        id: 'q1',
        hour: 3,
        minute: 0,
        start: { hour: 7, minute: 20 },
        instruction: 'Bé hãy chỉnh đồng hồ về ba giờ đúng nhé!',
      },
      {
        id: 'q2',
        hour: 9,
        minute: 30,
        start: { hour: 2, minute: 0 },
        instruction: 'Bé hãy chỉnh đồng hồ về chín giờ ba mươi phút nhé!',
      },
    ],
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
  const versions = [];
  for (const [i, difficulty] of ['EASY', 'MEDIUM', 'HARD'].entries()) {
    const where = { activityId, versionNumber: 1 + i };
    const v =
      (await db.activityVersion.findFirst({ where })) ??
      (await db.activityVersion.create({
        data: {
          ...where,
          createdBy: teacher,
          ageGroupId: 'AGE_5_6',
          description: 'Chiếc đồng hồ của bé',
          saveRequestId: randomUUID(),
          saveFingerprint: String(i).repeat(64),
          difficulty,
          gameType: 'CLOCK_TIME',
          content,
          instruction: content.instruction,
          completionRule: content.completionRule,
          criterions: { create: { criterionCode: '49' } },
        },
      }));
    versions.push(v.versionId);
  }
  const versionId = versions[0];
  const plan =
    (await db.lessonPlan.findFirst()) ??
    (await db.lessonPlan.create({
      data: {
        createdBy: teacher,
        updatedBy: teacher,
        title: 'Một ngày của bé',
        topic: 'Thời gian',
        activityName: 'Làm quen với đồng hồ',
        ageGroupId: 'AGE_5_6',
        skillCode: '16',
        durationMinutes: 25,
        objectives: 'Bé nhận biết kim giờ và kim phút.',
        preparation: 'Đồng hồ mô hình và thẻ thời gian.',
        evaluation: 'Quan sát bé chỉnh giờ theo yêu cầu.',
        status: 'COMPLETE',
        blocks: {
          create: [
            {
              title: 'Buổi sáng của bé',
              position: 0,
              instruction: 'Kể cho cô nghe con thức dậy lúc nào.',
              durationMinutes: 5,
            },
            {
              title: 'Thử tài xem giờ',
              position: 1,
              instruction: 'Bé chỉnh hai kim đồng hồ.',
              durationMinutes: 20,
              versionId,
            },
          ],
        },
      },
    }));
  const create = async (title, start, end, maxPlays, extra = {}) =>
    (await db.activityAssignment.findFirst({ where: { title } }))?.assignmentId ??
    a.create({
      title,
      classId,
      createdBy: teacher,
      source: 'TEACHER',
      targetType: 'CLASS',
      targetLabel: 'Cả lớp',
      note: 'Con hãy quan sát kỹ hai kim đồng hồ nhé!',
      opensAt: date(start),
      dueAt: end == null ? null : date(end),
      childIds: kids,
      versionIds: [versionId],
      maxPlays,
      ...extra,
    });
  const open = await create('Đồng hồ của An', -10, 7, 3, {
    lesson: { lessonPlanId: plan.lessonPlanId, revision: plan.revision },
  });
  const limit = await create('Thử thách một lượt', -5, 4, 1);
  const expired = await create('Buổi sáng của bé', -14, -2, 1);
  const closed = await create('Đồng hồ cuối tuần', -9, -1);
  const future = await create('Ngày mai mình cùng chơi', 1, 5);
  const adaptive = await create('Xem giờ theo năng lực', -2, 10, 2, {
    versionIds: versions,
    adaptive: {
      activityIds: [activityId],
      allocations: kids.map((id, i) => ({
        childId: id,
        activityId,
        versionId: i === 5 ? null : versions[i % 3],
        targetDifficulty: ['EASY', 'MEDIUM', 'HARD'][i % 3],
        chosenBy: 'SYSTEM',
        reason: 'Phân bổ mẫu',
      })),
    },
  });
  const home = await create('Luyện tập ở nhà', -3, null, undefined, {
    source: 'GUARDIAN',
    classId: null,
    createdBy: guardian,
    childIds: [childId],
    targetType: 'CHILDREN',
    targetLabel: 'An',
  });
  writeFileSync(
    '../../ids.json',
    JSON.stringify({
      teacher,
      guardian,
      classId,
      other,
      childId,
      kids,
      versionId,
      versions,
      plan: plan.lessonPlanId,
      open,
      limit,
      expired,
      closed,
      future,
      adaptive,
      home,
    }),
  );
} finally {
  await db.onModuleDestroy();
}
