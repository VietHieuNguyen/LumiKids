import { randomUUID } from 'node:crypto';
import { createLessonPlanSchema, saveLessonPlanSchema } from '@lumikids/shared';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { LessonPlansRepository } from '../src/modules/lesson-plans/lesson-plans.repository.js';
import { LessonPlansService } from '../src/modules/lesson-plans/lesson-plans.service.js';
import { NotificationOutbox } from '../src/modules/notifications/notification-outbox.js';

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('Lesson and notification transactions on dedicated PostgreSQL', () => {
  let db: PrismaService;
  const userId = randomUUID();
  const actor = { userId } as never;
  const eventId = randomUUID();
  const where = { eventId };
  let plans: LessonPlansService;
  beforeAll(async () => {
    const target = new URL(url!);
    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      !decodeURIComponent(target.pathname).endsWith('_test')
    )
      throw Error('Dedicated local test DB required');
    db = new PrismaService({ url: url! }, { key: Buffer.alloc(32, 7) });
    await db.onModuleInit();
    await db.user.create({
      data: {
        userId,
        email: userId + '@example.test',
        phone: '',
        address: '',
        fullName: 'Teacher',
        passwordHash: 'x',
      },
    });
    plans = new LessonPlansService(new LessonPlansRepository(db));
  });
  afterEach(async () => {
    await db.notificationOutbox.deleteMany({ where });
    await db.notificationDelivery.deleteMany({ where });
    await db.lessonPlan.deleteMany({ where: { createdBy: userId } });
  });
  afterAll(async () => {
    if (db) {
      await db.user.deleteMany({ where: { userId } });
      await db.onModuleDestroy();
    }
  });
  it('creates a draft, filters by owner, reopens complete blocks, duplicates independently and deletes', async () => {
    const input = createLessonPlanSchema.parse({
      title: 'Đếm',
      topic: 'Fruit',
      ageGroupId: 'AGE_5_6',
      skillCode: '15',
      objectives: 'Đếm quả',
      preparation: 'Thẻ',
      evaluation: 'Đếm đúng',
      blocks: [{ title: 'Mở' }, { title: 'Kết' }],
    });
    const draft = await plans.create(actor, input);
    expect(draft.status).toBe('DRAFT');
    const id = draft.lessonPlanId;
    const complete = await plans.save(
      actor,
      id,
      saveLessonPlanSchema.parse({ ...input, revision: draft.revision, status: 'COMPLETE' }),
    );
    expect(complete.revision).toBe(draft.revision + 1);
    expect((await plans.detail(actor, id)).blocks.map((b) => b.title)).toEqual(['Mở', 'Kết']);
    expect(
      await plans.list(actor, {
        search: 'fRu',
        status: 'COMPLETE',
        ageGroupId: 'AGE_5_6',
        skillCode: '15',
      }),
    ).toMatchObject([{ lessonPlanId: id, blockCount: 2 }]);
    expect(await plans.list({ userId: randomUUID() } as never, { search: '' })).toEqual([]);
    const copy = await plans.duplicate(actor, id);
    expect(copy).toMatchObject({ sourceLessonPlanId: id, status: 'DRAFT', title: 'Đếm (bản sao)' });
    expect(copy.blocks[0].blockId).not.toBe(complete.blocks[0].blockId);
    await plans.remove(actor, copy.lessonPlanId);
    await expect(plans.detail(actor, copy.lessonPlanId)).rejects.toMatchObject({
      publicCode: 'LESSON_PLAN_NOT_FOUND',
    });
    expect(await plans.detail(actor, id)).toEqual(complete);
  });
  it('clears a draft atomically and returns the same owner-scoped view as reopening it', async () => {
    const plan = await plans.create(actor, createLessonPlanSchema.parse({
      title: 'Initial', blocks: [{ title: 'Remove me' }],
    }));
    const id = plan.lessonPlanId;
    const other = { userId: randomUUID() } as never;
    const input = saveLessonPlanSchema.parse({
      title: "Bé đếm 'quả'", revision: plan.revision, status: 'DRAFT',
      ageGroupId: 'AGE_5_6', skillCode: '15', durationMinutes: 25,
    });
    await expect(plans.save(other, id, input)).rejects.toMatchObject({ publicCode: 'LESSON_PLAN_NOT_FOUND' });
    await expect(plans.save(actor, id, { ...input, ageGroupId: 'missing' }))
      .rejects.toMatchObject({ publicCode: 'AGE_GROUP_INVALID' });
    await expect(plans.save(actor, id, { ...input, skillCode: '18' }))
      .rejects.toMatchObject({ publicCode: 'LESSON_PLAN_INCOMPLETE' });
    expect(await plans.detail(actor, id)).toEqual(plan);
    const attempts = await Promise.allSettled([plans.save(actor, id, input), plans.save(actor, id, input)]);
    const result = attempts.find((x) => x.status === 'fulfilled');
    expect(attempts.find((x) => x.status === 'rejected')).toMatchObject({
      reason: { publicCode: 'LESSON_PLAN_CONFLICT' },
    });
    expect(result?.value).toMatchObject({ title: input.title, revision: plan.revision + 1, blocks: [] });
    const [mine] = await Promise.all([
      plans.detail(actor, id),
      expect(plans.detail(other, id)).rejects.toMatchObject({ publicCode: 'LESSON_PLAN_NOT_FOUND' }),
    ]);
    expect(mine).toEqual(result?.value);
    const reset = await plans.save(actor, id, {
      ...input, revision: mine.revision, ageGroupId: null, skillCode: null,
    });
    expect(reset).toMatchObject({ ageGroupName: null, skillName: null });
    expect(reset).toEqual(await plans.detail(actor, id));
  });
  it('commits exactly one revision with matching blocks under concurrent saves', async () => {
    const draft = await plans.create(actor, createLessonPlanSchema.parse({ title: 'Start' }));
    const results = await Promise.allSettled(
      ['A', 'B'].map((title) =>
        plans.save(
          actor,
          draft.lessonPlanId,
          saveLessonPlanSchema.parse({
            title,
            revision: draft.revision,
            status: 'DRAFT',
            blocks: [{ title }],
          }),
        ),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { publicCode: 'LESSON_PLAN_CONFLICT' },
    });
    const saved = await plans.detail(actor, draft.lessonPlanId);
    expect(saved.revision).toBe(draft.revision + 1);
    expect(saved.blocks.map((b) => b.title)).toEqual([saved.title]);
  });
  const data = {
    eventId,
    kind: 'transfer',
    availableAt: new Date(0),
    payload: {
      childId: randomUUID(),
      fromEnrollmentId: randomUUID(),
      fromClassId: randomUUID(),
      toClassId: randomUUID(),
    },
  };
  it('rolls back a queued notification with the failed transaction', async () => {
    await expect(
      db.$transaction(async (tx) => {
        await tx.notificationOutbox.create({ data });
        throw Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await db.notificationOutbox.findUnique({ where })).toBeNull();
  });
  it('delivers a transfer once when workers race and preserves its receipt', async () => {
    await db.notificationOutbox.create({ data });
    const notifyClassTransferred = vi.fn().mockResolvedValue(undefined);
    const worker = () => new NotificationOutbox(db, { notifyClassTransferred } as never);
    await Promise.all([worker().flush(), worker().flush()]);
    expect(
      notifyClassTransferred.mock.calls.filter(([p]) => p.childId === data.payload.childId),
    ).toEqual([[data.payload, true]]);
    expect(await db.notificationOutbox.findUnique({ where })).toBeNull();
    expect(await db.notificationDelivery.findMany({ where })).toMatchObject([{ eventId, attempts: 1 }]);
  });
  it('stops reclaiming a failed transfer after the tenth attempt', async () => {
    await db.notificationOutbox.create({ data: { ...data, attempts: 9 } });
    const notifyClassTransferred = vi.fn().mockRejectedValue(Error('fixture'));
    const worker = new NotificationOutbox(db, { notifyClassTransferred } as never);
    await worker.flush();
    await db.notificationOutbox.update({ where, data: { availableAt: new Date(0) } });
    await worker.flush();
    expect(await db.notificationOutbox.findUnique({ where })).toMatchObject({
      attempts: 10,
      lastError: 'DELIVERY_FAILED',
    });
    expect(await db.notificationDelivery.count({ where })).toBe(0);
  });
});
