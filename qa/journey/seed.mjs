import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
import { ClassroomsRepository } from '../../apps/api/dist/modules/classrooms/classrooms.repository.js';
import { loginCodeDigest } from '../../apps/api/dist/modules/auth/child-login-code.js';
import { catalogActivity, gameContentSchema } from '../../packages/shared/dist/index.js';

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
} finally {
  await db.onModuleDestroy();
}
