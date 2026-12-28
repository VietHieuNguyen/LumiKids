import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ClassroomsRepository } from '../src/modules/classrooms/classrooms.repository.js';
import { LessonPlansRepository } from '../src/modules/lesson-plans/lesson-plans.repository.js';

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)(
  'List query payload and tenant isolation on PostgreSQL',
  () => {
    let db: PrismaService;
    let rooms: ClassroomsRepository;
    let plans: LessonPlansRepository;
    const owner = randomUUID(),
      other = randomUUID(),
      childId = randomUUID();
    const years = [randomUUID(), randomUUID()];
    const classes = [randomUUID(), randomUUID(), randomUUID()];
    const stamp = new Date('2026-12-01T00:00:00Z');
    const select = {
      lessonPlanId: true,
      title: true,
      topic: true,
      ageGroupId: true,
      ageGroup: { select: { name: true } },
      skillCode: true,
      skill: { select: { name: true } },
      durationMinutes: true,
      status: true,
      revision: true,
      createdAt: true,
      updatedAt: true,
      blocks: { select: { versionId: true } },
    } as const;
    beforeAll(async () => {
      const target = new URL(url!);
      if (
        !['postgresql:', 'postgres:'].includes(target.protocol) ||
        !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) ||
        !decodeURIComponent(target.pathname).endsWith('_test')
      )
        throw Error('Dedicated local test DB required');
      db = new PrismaService({ url: url! }, { key: Buffer.alloc(32, 7) });
      await db.onModuleInit();
      rooms = new ClassroomsRepository(db);
      plans = new LessonPlansRepository(db);
      await db.user.createMany({
        data: [owner, other].map((userId) => ({
          userId,
          email: userId + '@example.test',
          fullName: 'Fixture',
          phone: '',
          address: '',
          passwordHash: 'fixture',
        })),
      });
      await db.schoolYear.createMany({
        data: years.map((schoolYearId, i) => ({
          schoolYearId,
          name: 'List ' + schoolYearId,
          startDate: new Date(Date.UTC(2026 - i, 8, 1)),
          endDate: new Date(Date.UTC(2027 - i, 5, 1)),
        })),
      });
      for (let i = 0; i < 3; i++)
        await db.classroom.create({
          data: {
            classId: classes[i],
            className: 'Class ' + i,
            schoolYearId: years[i === 1 ? 1 : 0],
            ageGroupId: i === 1 ? 'AGE_4_5' : 'AGE_5_6',
            teachers: { create: { userId: i === 2 ? other : owner } },
          },
        });
      await db.child.create({
        data: {
          childId,
          fullName: 'Synthetic child',
          dob: '2021-01-01',
          gender: 'FEMALE',
        },
      });
      await db.classroomEnrollment.createMany({
        data: [
          { childId, classId: classes[0], startedAt: new Date('2026-09-01') },
          {
            childId,
            classId: classes[0],
            startedAt: new Date('2025-09-01'),
            endedAt: new Date('2026-05-01'),
          },
        ],
      });
      const rows = await db.lessonPlan.createManyAndReturn({
        data: Array.from({ length: 52 }, (_, i) => ({
          title: 'Fruit ' + i,
          topic: 'Math',
          createdBy: owner,
          updatedBy: owner,
          updatedAt: stamp,
          status: i < 4 ? ('COMPLETE' as const) : ('DRAFT' as const),
          ageGroupId: i < 2 ? 'AGE_5_6' : null,
          skillCode: i < 2 ? '15' : null,
        })),
      });
      await db.lessonPlan.create({
        data: {
          title: 'Fruit foreign',
          createdBy: other,
          updatedBy: other,
          updatedAt: stamp,
        },
      });
      await db.lessonBlock.createMany({
        data: rows
          .slice(0, 2)
          .flatMap((row) =>
            [0, 1].map((position) => ({
              lessonPlanId: row.lessonPlanId,
              position,
              title: 'Block ' + position,
              instruction: 'Fixture',
            })),
          ),
      });
    });
    afterAll(async () => {
      if (!db) return;
      await db.lessonPlan.deleteMany({
        where: { createdBy: { in: [owner, other] } },
      });
      await db.classroomEnrollment.deleteMany({ where: { childId } });
      await db.child.deleteMany({ where: { childId } });
      await db.classroom.deleteMany({ where: { classId: { in: classes } } });
      await db.schoolYear.deleteMany({
        where: { schoolYearId: { in: years } },
      });
      await db.user.deleteMany({ where: { userId: { in: [owner, other] } } });
      await db.onModuleDestroy();
    });
    it('separates concurrent lists, repeated owners and individual first-page limits', async () => {
      const ids = [other, owner, randomUUID(), owner];
      const lists = await Promise.all(ids.map(async (teacherUserId) => {
        const [classes, lessons] = await Promise.all([
          rooms.listClassrooms({ teacherUserId }),
          plans.list(teacherUserId, { search: '' }),
        ]);
        return { classes: classes.map((room) => room.classId), lessons };
      }));
      expect(lists[0].classes).toEqual([classes[2]]);
      expect(lists[0].lessons.map((p) => p.title)).toEqual(['Fruit foreign']);
      expect(lists[1].classes).toEqual(classes.slice(0, 2));
      expect(lists[1].lessons).toHaveLength(50);
      expect(lists[1].lessons.every((p) => !p.title.includes('foreign'))).toBe(true);
      expect(lists[2]).toEqual({ classes: [], lessons: [] });
      expect(lists[3]).toEqual(lists[1]);
    });
    it('returns empty lists for an unrelated owner', async () => {
      const stranger = randomUUID();
      expect(await rooms.listClassrooms({ teacherUserId: stranger })).toEqual(
        [],
      );
      expect(await plans.list(stranger, { search: '' })).toEqual([]);
    });
    it('keeps shared classes and counts all teachers without exposing unrelated classes', async () => {
      const link = { classId: classes[0], userId: other };
      await db.classroomTeacher.create({ data: link });
      try {
        const [mine, theirs] = await Promise.all([
          rooms.listClassrooms({ teacherUserId: owner }),
          rooms.listClassrooms({ teacherUserId: other }),
        ]);
        expect(mine.map((room) => room.classId)).toEqual([classes[0], classes[1]]);
        expect(theirs.map((room) => room.classId)).toEqual([classes[0], classes[2]]);
        expect(mine[0]._count).toEqual({ teachers: 2, enrollments: 1 });
        expect(theirs[0]).toEqual(mine[0]);
      } finally {
        await db.classroomTeacher.deleteMany({ where: link });
      }
      expect(await rooms.listClassrooms({ teacherUserId: other })).toHaveLength(1);
    });
    it('preserves classroom relations, dates, counts, ordering and teacher scope', async () => {
      const expected = await db.classroom.findMany({
        where: { teachers: { some: { userId: owner } } },
        include: {
          schoolYear: true,
          ageGroup: true,
          _count: {
            select: {
              teachers: true,
              enrollments: { where: { endedAt: null } },
            },
          },
        },
        orderBy: [{ schoolYear: { startDate: 'desc' } }, { className: 'asc' }],
      });
      expect(await rooms.listClassrooms({ teacherUserId: owner })).toEqual(
        expected,
      );
      expect(expected.map((r) => r.classId)).toEqual(classes.slice(0, 2));
      expect(expected[0]._count).toEqual({ teachers: 1, enrollments: 1 });
      expect(
        await rooms.listClassrooms({
          teacherUserId: owner,
          schoolYearId: years[1],
          status: 'ACTIVE',
        }),
      ).toEqual([expected[1]]);
    });
    it('preserves lesson summary relations, nullable references and blocks', async () => {
      const expected = await db.lessonPlan.findMany({
        where: { createdBy: owner },
        select,
        orderBy: [{ updatedAt: 'desc' }, { lessonPlanId: 'asc' }],
        take: 50,
      });
      expect(await plans.list(owner, { search: '' })).toEqual(expected);
      const withRefs = await plans.list(owner, {
        search: 'fRuIt',
        status: 'COMPLETE',
        ageGroupId: 'AGE_5_6',
        skillCode: '15',
      });
      expect(withRefs).toHaveLength(2);
      expect(
        withRefs.every(
          (row) =>
            row.ageGroup !== null &&
            row.skill !== null &&
            row.blocks.length === 2,
        ),
      ).toBe(true);
    });
    it('preserves the cursor at equal timestamps without duplication or tenant leakage', async () => {
      const first = await plans.list(owner, { search: '' });
      const second = await plans.list(owner, {
        search: '',
        after: first.at(-1)!.lessonPlanId,
      });
      expect(first).toHaveLength(50);
      expect(second).toHaveLength(2);
      const actual = [...first, ...second].map((row) => row.lessonPlanId);
      const expected = await db.lessonPlan.findMany({
        where: { createdBy: owner },
        select: { lessonPlanId: true },
        orderBy: [{ updatedAt: 'desc' }, { lessonPlanId: 'asc' }],
      });
      expect(actual).toEqual(expected.map((row) => row.lessonPlanId));
      expect(new Set(actual).size).toBe(52);
    });
    it('keeps search and status filters scoped to the owner', async () => {
      expect(await plans.list(owner, { search: 'foreign' })).toEqual([]);
      expect(
        await plans.list(owner, { search: 'fruit', status: 'COMPLETE' }),
      ).toHaveLength(4);
      expect(await plans.list(other, { search: 'fruit' })).toHaveLength(1);
    });
  },
);
