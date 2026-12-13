import { GameLibraryRepository } from '../src/modules/learning-content/game-library.repository.js';
import { catalogActivity } from '@lumikids/shared';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ClassroomsRepository } from '../src/modules/classrooms/classrooms.repository.js';
import { AssignmentsRepository } from '../src/modules/learning-content/assignments.repository.js';
import { AssignmentsService } from '../src/modules/learning-content/assignments.service.js';
import type { ClassroomsService } from '../src/modules/classrooms/classrooms.service.js';
import type { Principal } from '../src/common/security/principal.js';
import { recipientProgress } from '../src/modules/learning-content/assignment-progress.js';
import { PrismaPlaySessionRepository } from '../src/modules/gameplay/infrastructure/prisma-play-session.repository.js';

import { PrismaAdaptiveStates } from '../src/modules/adaptive/infrastructure/prisma-adaptive-states.js';
import { PrismaAssessmentSnapshots } from '../src/modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.js';

const testUrl = process.env.TEST_DATABASE_URL;

// Never falls back to DATABASE_URL or applies migrations automatically.
describe.skipIf(!testUrl)(
  'Assignments with real PostgreSQL (explicit test DB only)',
  () => {
    let prisma: PrismaService;
    let classrooms: ClassroomsRepository;
    let assignments: AssignmentsRepository;
    const cleanups: (() => Promise<unknown>)[] = [];
    let ids: {
      userId: string;
      classId: string;
      schoolYearId: string;
      versionId: string;
      activityId: string;
      childIds: string[];
    };

    beforeAll(async () => {
      if (!testUrl) throw new Error('TEST_DATABASE_URL is required.');
      const url = new URL(testUrl);
      const database = decodeURIComponent(url.pathname.slice(1));
      if (
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        !database.endsWith('_test') ||
        database === 'lumikids_db'
      )
        throw new Error(
          'Integration tests require a local dedicated database whose name ends in _test.',
        );
      prisma = new PrismaService({ url: testUrl }, { key: Buffer.alloc(32, 7) });
      classrooms = new ClassroomsRepository(prisma);
      assignments = new AssignmentsRepository(prisma);
      await prisma.onModuleInit();
    });
    beforeEach(async () => {
      const user = await prisma.user.create({
        data: {
          email: `${randomUUID()}@example.test`,
          fullName: 'Teacher',
          phone: '',
          address: '',
          passwordHash: 'x',
        },
      });
      const year = await classrooms.createSchoolYear({
        name: `Fixture ${randomUUID()}`,
        startDate: new Date('2026-09-01T00:00:00.000Z'),
        endDate: new Date('2027-05-31T00:00:00.000Z'),
      });
      const { classId } = await classrooms.createClassroom({
        className: 'A',
        schoolYearId: year.schoolYearId,
        ageGroupId: 'AGE_5_6',
      });
      const profile = {
        fullName: 'Child',
        dob: '2021-05-01',
        gender: 'MALE' as const,
      };
      const childIds = [
        (
          await classrooms.createChild(
            profile,
            classId,
            new Date('2026-09-05T00:00:00.000Z'),
          )
        ).childId,
        (
          await classrooms.createChild(
            profile,
            classId,
            new Date('2026-09-05T00:00:00.000Z'),
          )
        ).childId,
      ];
      const activity = { activityId: catalogActivity('COUNTING').activityId };
      const v = await prisma.activityVersion.create({
        data: {
          activityId: activity.activityId,
          versionNumber: Math.floor(Math.random() * 1_000_000_000) + 1000,
          createdBy: user.userId,
          ageGroupId: 'AGE_5_6',
          saveRequestId: randomUUID(),
          saveFingerprint: '0'.repeat(64),
          instruction: 'x',
          difficulty: 'EASY',
          gameType: 'COUNTING',
          content: {},
          completionRule: 'CORRECT_CHOICE',
        },
      });
      ids = {
        userId: user.userId,
        classId,
        schoolYearId: year.schoolYearId,
        versionId: v.versionId,
        activityId: activity.activityId,
        childIds,
      };
    });
    afterEach(async () => {
      for (const cleanup of cleanups.splice(0)) await cleanup();
      await prisma.playSession.deleteMany({
        where: { childId: { in: ids.childIds } },
      });
      await prisma.activityAssignment.deleteMany({
        where: { OR: [{ classId: ids.classId }, { createdBy: ids.userId }] },
      });
      await prisma.classroomEnrollment.deleteMany({
        where: { classId: ids.classId },
      });
      await prisma.child.deleteMany({
        where: { childId: { in: ids.childIds } },
      });
      await prisma.classroom.delete({ where: { classId: ids.classId } });
      await prisma.schoolYear.delete({
        where: { schoolYearId: ids.schoolYearId },
      });
      await prisma.activityVersion.delete({
        where: { versionId: ids.versionId },
      });
      await prisma.user.delete({ where: { userId: ids.userId } });
    });
    afterAll(async () => {
      await prisma?.onModuleDestroy();
    });

    const create = (dueAt: Date | null, childIds = ids.childIds,maxPlays?:number) =>
      assignments.create({maxPlays,
        classId: ids.classId,
        title: 'Bài',
        note: '',
        createdBy: ids.userId,
        opensAt: new Date('2026-11-10T00:00:00.000Z'),
        dueAt,
        targetType: childIds.length === ids.childIds.length ? 'CLASS' : 'CHILDREN',
        targetLabel: 'Cả lớp',
        versionIds: [ids.versionId],
        childIds,
      });

    it('serializes concurrent starts and spends only completed plays for the given assignment',async()=>{
      const assignmentId=await create(null,ids.childIds,1);
      const childId=ids.childIds[0];
      const versionId=ids.versionId;
      const games=new PrismaPlaySessionRepository(prisma,{} as never);
      const start=()=>games.start({assignmentId,childId,versionId,startRequestId:randomUUID(),context:'SCHOOL',ageGroup:'5-6',difficulty:'EASY',hintLimitPerTask:1});
      await Promise.all([start(),start()]);
      expect(await prisma.playSession.count({where:{childId,status:'IN_PROGRESS'}})).toBe(1);
      const recipient=await assignments.findRecipient(childId,assignmentId);
      await expect(assignments.requestReplay(recipient!.recipientId,versionId)).rejects.toMatchObject({publicCode:'REPLAY_NOT_NEEDED'});
      await prisma.playSession.updateMany({where:{childId,status:'IN_PROGRESS'},data:{status:'COMPLETED',endedAt:new Date()}});
      await expect(start()).rejects.toMatchObject({publicCode:'PLAY_LIMIT_REACHED'});
      const request=await assignments.requestReplay(recipient!.recipientId,versionId);
      const approval={approve:true,extraPlays:1,until:null,decidedBy:ids.userId,now:new Date()};
      expect(await assignments.decide(request,approval)).toBe(true);
      expect(await assignments.decide(request,approval)).toBe(false);
      await start();
      const service=new AssignmentsService(assignments,{currentClassId:async()=>ids.classId} as unknown as ClassroomsService);
      service.now=()=>new Date('2026-12-13');
      expect(await service.forChild({childId} as never)).toMatchObject([{games:[{completedPlays:1,remainingPlays:1}]}]);
      await expect(new GameLibraryRepository(prisma).setAgeGroup(versionId,'AGE_4_5')).rejects.toMatchObject({publicCode:'GAME_VERSION_IN_USE'});
    });

    it('requires time and plays together when both have expired',async()=>{
      const assignmentId=await create(new Date('2026-11-20'),ids.childIds,1);
      const childId=ids.childIds[0];
      const {classId,versionId,userId}=ids;
      const service=new AssignmentsService(assignments,{
        currentClassId:async()=>classId,requireTeacherOf:async()=>{},requireTeacherOfActive:async()=>{},
        currentChildren:()=>classrooms.currentChildren(classId),childNames:async()=>new Map([[childId,'An']]),
      } as unknown as ClassroomsService);
      service.now=()=>new Date('2026-11-21');
      await prisma.playSession.create({data:{childId,assignmentId,versionId,startRequestId:randomUUID(),startedAt:new Date('2026-11-15'),endedAt:new Date('2026-11-16'),status:'COMPLETED'}});
      await service.requestReplay({childId} as never,assignmentId,versionId);
      const teacher={userId} as Principal;
      const detail=await service.detail(teacher,classId,assignmentId);
      const pending=detail.recipients.find(r=>r.childId===childId)!.pendingReplay!;
      expect(pending).toMatchObject({versionId,completedPlays:1});
      const approve=(until?:string)=>service.decideReplay(teacher,classId,assignmentId,pending.requestId,{approve:true,extraPlays:2,until});
      await expect(approve()).rejects.toMatchObject({publicCode:'ASSIGNMENT_PERIOD_INVALID'});
      expect((await approve('2026-11-24T00:00:00.000Z')).pendingReplayCount).toBe(0);
      expect(await service.forChild({childId} as never)).toMatchObject([{state:'OPEN',games:[{remainingPlays:2}]}]);
    });

    it('settles pending time requests when extending the recipient deadline',async()=>{
      const assignmentId=await create(new Date('2026-11-20'));
      const recipient=await assignments.findRecipient(ids.childIds[0],assignmentId);
      const request=await assignments.requestReplay(recipient!.recipientId,undefined,new Date('2026-11-21'));
      await assignments.extend(assignmentId,ids.childIds,new Date('2026-12-31'),ids.userId);
      expect(await prisma.replayRequest.findUnique({where:{requestId:request.requestId}})).toMatchObject({status:'APPROVED',decisionSource:'EXTENSION',decidedBy:ids.userId});
    });

    it('stores skipped children separately and preserves the longest extension', async () => {
      const assignmentId = await assignments.create({
        source: 'TEACHER', classId: ids.classId, title: 'Theo năng lực', note: '', createdBy: ids.userId,
        opensAt: new Date('2026-01-01'), dueAt: new Date('2026-01-05'), targetType: 'CLASS', targetLabel: 'Lớp',
        versionIds: [ids.versionId], childIds: ids.childIds,
        adaptive: { activityIds: [ids.activityId], allocations: ids.childIds.map((childId, i) => ({
          childId, activityId: ids.activityId, versionId: i ? null : ids.versionId,
          targetDifficulty: i ? 'HARD' : 'EASY', chosenBy: 'SYSTEM', reason: '',
        })) },
      });
      await Promise.all(['2026-01-25','2026-01-20'].map(day => assignments.extend(assignmentId, ids.childIds, new Date(day))));
      const detail = await assignments.find(ids.classId, assignmentId, 'admin');
      expect(detail?.recipients).toMatchObject([{ childId: ids.childIds[0], extendedUntil: new Date('2026-01-25') }]);
      expect(detail?.skippedAllocations).toEqual([{ childId: ids.childIds[1], reason: 'NO_MATCHING_VERSION' }]);
      expect(await prisma.notificationOutbox.count({ where: { eventId: 'assignment:' + assignmentId } })).toBe(1);
    });

    it('pages assignments with equal opening times and deduplicates family requests', async () => {
      const first = await create(null);
      const second = await create(null);
      const page = await assignments.listForClass(ids.classId, 'teacher', { limit: 1 });
      const rest = await assignments.listForClass(ids.classId, 'teacher', { limit: 1, after: page[0].assignmentId });
      expect([...page,...rest].map(r => r.assignmentId).sort()).toEqual([first, second].sort());
      const input = {
        source: 'GUARDIAN' as const, classId: null, title: 'Nhà', note: '', createdBy: ids.userId,
        opensAt: new Date(), dueAt: null, targetType: 'CHILDREN' as const, targetLabel: 'Nhà',
        versionIds: [ids.versionId], childIds: [ids.childIds[0]], requestKey: randomUUID(), requestHash: 'a'.repeat(64),
      };
      const [a,b] = await Promise.all([assignments.create(input), assignments.create(input)]);
      expect(a).toEqual(b);
      expect(await assignments.listFamilyPicks(ids.childIds[0], a)).toHaveLength(1);
      const open = await assignments.listFamilyPicks(ids.childIds[0], undefined, { limit: 50, state: 'OPEN' });
      expect(open.map(r => r.assignmentId)).toContain(a);
      expect(await prisma.notificationOutbox.count({ where: { eventId: 'assignment:' + a } })).toBe(0);
      await expect(assignments.create({...input, requestHash: 'b'.repeat(64)})).rejects.toMatchObject({ publicCode: 'ASSIGNMENT_REVIEW_CHANGED' });
    });

    it('serializes retries, checks the reviewed roster and keeps a stable lesson revision', async () => {
      const plan = await prisma.lessonPlan.create({ data: {
        title: 'Hoạt động', status: 'COMPLETE', createdBy: ids.userId, updatedBy: ids.userId,
        blocks: { create: [{ position: 0, title: 'Bước đầu', versionId: ids.versionId }] },
      } });
      cleanups.push(() => prisma.lessonPlan.delete({ where: { lessonPlanId: plan.lessonPlanId } }));
      const input = {
        classId: ids.classId, title: 'Bài', note: '', createdBy: ids.userId,
        opensAt: new Date(), dueAt: null, targetType: 'CLASS' as const, targetLabel: 'Cả lớp',
        versionIds: [ids.versionId], childIds: ids.childIds, requestKey: randomUUID(), requestHash: 'a'.repeat(64),
        lesson: { lessonPlanId: plan.lessonPlanId, revision: plan.revision },
      };
      const [first, second] = await Promise.all([assignments.create(input), assignments.create(input)]);
      expect(second).toBe(first);
      await prisma.lessonPlan.update({ where: { lessonPlanId: plan.lessonPlanId }, data: { revision: 2, title: 'Mới' } });
      expect((await assignments.find(ids.classId, first))?.lessonSnapshot).toMatchObject({ title: 'Hoạt động', revision: 1 });
      await expect(assignments.create({ ...input, requestKey: randomUUID() })).rejects.toMatchObject({ publicCode: 'ASSIGNMENT_REVIEW_CHANGED' });
      await expect(assignments.create({ ...input, requestKey: randomUUID(), lesson: undefined, childIds: ids.childIds.slice(1) }))
        .rejects.toMatchObject({ publicCode: 'ASSIGNMENT_REVIEW_CHANGED' });
    });

    it('creates items and one recipient per child; the database rejects a deadline before opening', async () => {
      const assignmentId = await create(new Date('2026-11-15T00:00:00.000Z'));
      const row = await assignments.find(ids.classId, assignmentId);
      expect(row?.items.map((item) => item.version.versionId)).toEqual([
        ids.versionId,
      ]);
      expect(row?.recipients).toHaveLength(2);
      await expect(
        create(new Date('2026-11-01T00:00:00.000Z')),
      ).rejects.toBeDefined();
    });

    it('excludes former recipients from teacher progress and replay requests while retaining the assignment', async () => {
      const [an, binh] = ids.childIds;
      const assignmentId = await create(null);
      const recipient = await assignments.findRecipient(an, assignmentId);
      if (!recipient) throw new Error('recipient missing');
      const replay = await prisma.replayRequest.create({
        data: { recipientId: recipient.recipientId },
      });
      const teacher = { userId: ids.userId } as Principal;
      const service = new AssignmentsService(assignments, {
        requireTeacherOf: async () => {},
        requireTeacherOfActive: async () => {},
        childNames: async (children: string[]) =>
          new Map(children.map((id) => [id, id === an ? 'An' : 'Bình'])),
        currentChildren: () => classrooms.currentChildren(ids.classId),
      } as unknown as ClassroomsService);
      const leave = (childId: string) => prisma.classroomEnrollment.updateMany({
        where: { classId: ids.classId, childId },
        data: { endedAt: new Date('2026-11-11T00:00:00Z') },
      });
      expect(await service.list(teacher, ids.classId)).toMatchObject([
        { recipientCount: 2, pendingReplayCount: 1 },
      ]);
      await leave(an);
      const detail = await service.detail(teacher, ids.classId, assignmentId);
      expect(detail.recipients.map((row) => row.childId)).toEqual([binh]);
      expect(await service.list(teacher, ids.classId)).toMatchObject([
        { recipientCount: 1, pendingReplayCount: 0 },
      ]);
      await expect(
        service.decideReplay(teacher, ids.classId, assignmentId, replay.requestId, { approve: false }),
      ).rejects.toMatchObject({ status: 404 });
      await leave(binh);
      expect(await service.detail(teacher, ids.classId, assignmentId)).toMatchObject({
        recipients: [], recipientCount: 0, pendingReplayCount: 0, completedCount: 0,
      });
      expect(await assignments.findRecipient(an, assignmentId)).toBeTruthy();
    });

    it('links completion to the selected assignment and rejects a child outside its recipients', async () => {
      const [childId, otherChildId] = ids.childIds;
      const first = await create(null, [childId]);
      const second = await create(null, [childId]);
      const plays = new PrismaPlaySessionRepository(
        prisma,
        new PrismaAssessmentSnapshots(prisma, new PrismaAdaptiveStates()),
      );
      const start = {
        childId,
        assignmentId: first,
        versionId: ids.versionId,
        startRequestId: randomUUID(),
        context: 'SCHOOL' as const,
        ageGroup: '5-6',
        difficulty: 'EASY' as const,
        hintLimitPerTask: 1,
      };

      expect(await assignments.findRecipientGame(childId, first, ids.versionId))
        .toMatchObject({
          child: { dob: '2021-05-01' },
          assignment: { items: [{ version: { versionId: ids.versionId } }] },
        });
      await expect(plays.start({ ...start, childId: otherChildId }))
        .rejects.toMatchObject({ code: 'P2003' });
      const play = await plays.start(start);
      expect(await prisma.playSession.update({
        where: { sessionId: play.sessionId },
        data: { status: 'COMPLETED', endedAt: new Date() },
      })).toMatchObject({
        assignmentId: first,
        context: 'SCHOOL',
        ageGroup: '5-6',
        difficulty: 'EASY',
        hintLimitPerTask: 1,
      });
      const since = new Date(0);
      const versions = [ids.versionId];
      const sessions = await assignments.sessions([childId], versions, since);
      expect(recipientProgress(versions, since, sessions, first).completionStatus).toBe('COMPLETED');
      expect(recipientProgress(versions, since, sessions, second).completionStatus).toBe('NOT_STARTED');
    });

    it('keeps one pending replay request per child and approves it once', async () => {
      const assignmentId = await create(new Date('2026-11-11T00:00:00.000Z'));
      const recipient = await assignments.findRecipient(
        ids.childIds[0],
        assignmentId,
      );
      if (!recipient) throw new Error('recipient missing');
      const [first, second] = await Promise.all([
        assignments.requestReplay(recipient.recipientId),
        assignments.requestReplay(recipient.recipientId),
      ]);
      expect(first.requestedAt).toEqual(second.requestedAt);
      expect(
        await prisma.replayRequest.count({
          where: { recipientId: recipient.recipientId },
        }),
      ).toBe(1);
      const request = await prisma.replayRequest.findFirstOrThrow({
        where: { recipientId: recipient.recipientId },
      });
      const until = new Date('2026-12-01T00:00:00.000Z');
      const decision = {
        approve: true,
        until,
        decidedBy: ids.userId,
        now: new Date(),
      };
      const outcomes = await Promise.all([
        assignments.decide(
          { requestId: request.requestId, recipientId: recipient.recipientId },
          decision,
        ),
        assignments.decide(
          { requestId: request.requestId, recipientId: recipient.recipientId },
          decision,
        ),
      ]);
      expect(outcomes.filter(Boolean)).toHaveLength(1);
      const after = await assignments.findRecipient(
        ids.childIds[0],
        assignmentId,
      );
      expect(after?.extendedUntil).toEqual(until);
      // A new request is possible once the previous one is decided.
      await assignments.requestReplay(recipient.recipientId);
      expect(
        await prisma.replayRequest.count({
          where: { recipientId: recipient.recipientId },
        }),
      ).toBe(2);
    });

    it("lists the child's opened assignments of the given class only", async () => {
      await create(null);
      const rows = await assignments.forChild(
        ids.childIds[0],
        ids.classId,
        new Date('2026-11-12T00:00:00.000Z'),
      );
      expect(rows).toHaveLength(1);
      expect(
        await assignments.forChild(
          ids.childIds[0],
          ids.classId,
          new Date('2026-11-09T00:00:00.000Z'),
        ),
      ).toHaveLength(0);
      expect(
        await assignments.forChild(
          ids.childIds[0],
          randomUUID(),
          new Date('2026-11-12T00:00:00.000Z'),
        ),
      ).toHaveLength(0);
    });

    it('adds home practice to the class work of a child in a class', async () => {
      const classWork = await create(null);
      const homeWork = await assignments.create({
        source: 'GUARDIAN',
        classId: null,
        title: 'Ở nhà',
        note: '',
        createdBy: ids.userId,
        opensAt: new Date('2026-11-10T00:00:00.000Z'),
        dueAt: null,
        targetType: 'CHILDREN',
        targetLabel: 'Phụ huynh chọn',
        versionIds: [ids.versionId],
        childIds: [ids.childIds[0]],
      });
      const at = new Date('2026-11-12T00:00:00.000Z');
      const inClass = await assignments.forChild(ids.childIds[0], ids.classId, at);
      expect(inClass.map((row) => row.assignment.assignmentId).sort()).toEqual(
        [classWork, homeWork].sort(),
      );
      // Moved to another class: the old class's work disappears, home practice stays.
      const elsewhere = await assignments.forChild(ids.childIds[0], randomUUID(), at);
      expect(elsewhere.map((row) => row.assignment.assignmentId)).toEqual([homeWork]);
    });
  },
);
