import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ApiProblem } from '../../common/http/api-problem.js';
import type {
  ChildPrincipal,
  Principal,
} from '../../common/security/principal.js';
import type { ClassroomsService } from '../classrooms/classrooms.service.js';
import { recipientProgress } from './assignment-progress.js';
import type {
  AssignmentsRepository,
  SessionFact,
} from './assignments.repository.js';
import { AssignmentsService } from './assignments.service.js';

const problem = (code: string) =>
  expect.objectContaining({ publicCode: code }) as ApiProblem;
const at = (day: number, hour = 10) => new Date(Date.UTC(2026, 10, day, hour));

const teacher: Principal = {
  userId: randomUUID(),
  fullName: 'Cô Lan',
  email: 'lan@example.test',
  phone: '',
  address: '',
  status: 'ACTIVE',
  roles: ['ROLE_TEACHER'],
  permissions: ['READ_OWN_CLASSROOMS', 'ASSIGN_ACTIVITIES'],
};

function version(
  versionId: string,
  status: 'ACTIVE' | 'ARCHIVED' = 'ACTIVE',
  scope: 'LIBRARY' | 'FAMILY' = 'LIBRARY',
  createdBy: string = teacher.userId,
) {
  return {
    versionId,
    gameType: 'COUNTING' as const,
    difficulty: 'EASY' as const,
    content: {},
    versionNumber: 1,
    status,
    scope,
    createdBy,
    ageGroup: { name: 'Lá (5–6 tuổi)', minAge: 5, maxAge: 6 } as { name: string; minAge: number; maxAge: number } | null,
    activity: { name: `Trò ${versionId.slice(0, 4)}` },
  };
}

function setup() {
  const classId = randomUUID();
  const [an, binh, chi] = [randomUUID(), randomUUID(), randomUUID()];
  const v1 = randomUUID();
  const v2 = randomUUID();
  const groupId = randomUUID();
  const child: ChildPrincipal = {
    childId: an,
    fullName: 'An',
    permissions: ['PLAY_GAMES'],
  };
  const classrooms = {
    requireTeacherOf: vi.fn(() => Promise.resolve()),
    requireTeacherOfActive: vi.fn(() =>
      Promise.resolve({ classId, className: 'Lá 1' }),
    ),
    currentChildren: vi.fn(() =>
      Promise.resolve(
        [an, binh, chi].map((childId) => ({
          childId,
          fullName: childId,
          status: 'ACTIVE',
        })),
      ),
    ),
    group: vi.fn(() =>
      Promise.resolve({ groupId, name: 'Thỏ', childIds: [an, binh] }),
    ),
    currentClassId: vi.fn(() => Promise.resolve(classId as string | null)),
    childNames: vi.fn(() => Promise.resolve(new Map())),
  };
  const forChildRows: unknown[] = [];
  const dobs = new Map<string, string>();
  const sessions: SessionFact[] = [];
  const repository = {
    playableVersions: vi.fn((ids: string[]) =>
      Promise.resolve(
        ids.filter((id) => id !== 'archived').map((id) => version(id)),
      ),
    ),
    create: vi.fn(() => Promise.resolve(randomUUID())),
    // Born 2021-06-01: 65 months in November 2026, inside "Lá" (60–71 months).
    childDobs: vi.fn((ids: string[]) =>
      Promise.resolve(
        ids.map((childId) => ({
          childId,
          fullName: 'Bé',
          dob: dobs.get(childId) ?? '2021-06-01',
        })),
      ),
    ),
    find: vi.fn(() => Promise.resolve(null)),
    forChild: vi.fn(() => Promise.resolve(forChildRows)),
    sessions: vi.fn(() => Promise.resolve(sessions)),
    findRecipient: vi.fn(),
    findRecipientGame: vi.fn(),
    requestReplay: vi.fn(() =>
      Promise.resolve({
        status: 'PENDING',
        requestedAt: at(17),
        grantedUntil: null,
      }),
    ),
  };
  const service = new AssignmentsService(
    repository as unknown as AssignmentsRepository,
    classrooms as unknown as ClassroomsService,
  );
  service.now = () => at(12);
  // `create` ends with `detail`; it is covered separately.
  vi.spyOn(service, 'detail').mockResolvedValue({} as never);
  const recipientRow = (opts: {
    opensAt?: Date;
    dueAt?: Date | null;
    extendedUntil?: Date | null;
    versions?: string[];
    source?: 'TEACHER' | 'GUARDIAN';
  }) => ({
    recipientId: randomUUID(),
    child: { dob: '2021-06-01' },
    extendedUntil: opts.extendedUntil ?? null,
    replayRequests: [],
    games: [],
    assignment: {
      assignmentId: randomUUID(),
      source: opts.source ?? 'TEACHER',
      allocation: 'FIXED',
      title: 'Bài',
      note: '',
      status: 'ACTIVE',
      opensAt: opts.opensAt ?? at(10),
      dueAt: opts.dueAt === undefined ? at(15) : opts.dueAt,
      items: (opts.versions ?? [v1]).map((id) => ({ version: version(id) })),
    },
  });
  return {
    service,
    repository,
    classrooms,
    classId,
    an,
    binh,
    chi,
    v1,
    v2,
    groupId,
    child,
    forChildRows,
    sessions,
    recipientRow,
    dobs,
  };
}

describe('recipientProgress', () => {
  const assignment = { assignmentId: randomUUID(), opensAt: at(10) };
  const v1 = randomUUID();
  const v2 = randomUUID();
  const fact = (
    versionId: string,
    status: SessionFact['status'],
    day: number,
  ): SessionFact => ({
    childId: 'c',
    assignmentId: assignment.assignmentId,
    versionId,
    status,
    startedAt: at(day),
  });
  it('is complete only when every game has a COMPLETED session after opening (late ones count)', () => {
    expect(recipientProgress([v1, v2], assignment.opensAt, [], assignment.assignmentId).completionStatus).toBe(
      'NOT_STARTED',
    );
    expect(
      recipientProgress([v1, v2], assignment.opensAt, [fact(v1, 'ABANDONED', 11)], assignment.assignmentId)
        .completionStatus,
    ).toBe('IN_PROGRESS');
    expect(
      recipientProgress([v1, v2], assignment.opensAt, [fact(v1, 'COMPLETED', 11)], assignment.assignmentId),
    ).toEqual({
      completedVersionIds: [v1],
      completionStatus: 'IN_PROGRESS',
    });
    expect(
      recipientProgress([v1, v2], assignment.opensAt, [
        fact(v1, 'COMPLETED', 11),
        fact(v2, 'COMPLETED', 25),
      ], assignment.assignmentId).completionStatus,
    ).toBe('COMPLETED');
  });
  it('ignores sessions played before the assignment opened', () => {
    expect(
      recipientProgress([v1], assignment.opensAt, [fact(v1, 'COMPLETED', 9)], assignment.assignmentId)
        .completionStatus,
    ).toBe('NOT_STARTED');
  });
  it('never credits an unlinked historical session to either assignment sharing the game', () => {
    const legacy = { ...fact(v1, 'COMPLETED', 11), assignmentId: null };
    for (const id of [assignment.assignmentId, randomUUID()]) {
      expect(recipientProgress([v1], assignment.opensAt, [legacy], id)).toEqual({
        completedVersionIds: [], completionStatus: 'NOT_STARTED',
      });
    }
  });
  it('credits a linked play only to its own assignment when two assignments share a game', () => {
    const otherAssignment = { ...assignment, assignmentId: randomUUID() };
    const sessions = [{
      ...fact(v1, 'COMPLETED', 11),
      assignmentId: assignment.assignmentId,
    }];
    expect(recipientProgress([v1], assignment.opensAt, sessions, assignment.assignmentId).completionStatus).toBe('COMPLETED');
    expect(recipientProgress([v1], otherAssignment.opensAt, sessions, otherAssignment.assignmentId).completionStatus).toBe('NOT_STARTED');
  });
});

it('keeps completion and play counts aligned for two assignments with a shared version', async () => {
  const { service, child, an, v1, sessions, recipientRow, forChildRows } = setup();
  const first = recipientRow({});
  const second = recipientRow({});
  for (const row of [first, second]) {
    forChildRows.push({ ...row, assignment: { ...row.assignment, maxPlays: 3 } });
  }
  const legacy = { childId: an, assignmentId: null, versionId: v1, status: 'COMPLETED' as const, startedAt: at(11) };
  sessions.push(legacy);
  const untouched = { completionStatus: 'NOT_STARTED', games: [{ completed: false, completedPlays: 0, remainingPlays: 3 }] };
  expect(await service.forChild(child)).toMatchObject([untouched, untouched]);
  sessions.push({ ...legacy, assignmentId: first.assignment.assignmentId });
  expect(await service.forChild(child)).toMatchObject([
    { completionStatus: 'COMPLETED', games: [{ completed: true, completedPlays: 1, remainingPlays: 2 }] },
    untouched,
  ]);
});

describe('AssignmentsService — teacher', () => {
  it.each([
    [3, 4, '2023-11-12', true],
    [3, 4, '2022-11-12', false],
    [3, 4, '2021-11-12', false],
    [4, 5, '2023-11-12', false],
    [4, 5, '2022-11-12', true],
    [4, 5, '2021-11-12', false],
    [5, 6, '2023-11-12', false],
    [5, 6, '2022-11-12', false],
    [5, 6, '2021-11-12', true],
    [5, 6, '2020-11-12', false],
    [4, 5, '2022-11-13', false],
  ])(
    'game %i–%i with birthday %s: eligible=%s',
    async (minAge, maxAge, dob, eligible) => {
      const { service, repository, classId, an, v1, dobs } = setup();
      dobs.set(an, dob);
      repository.playableVersions.mockResolvedValueOnce([
        {
          ...version(v1),
          ageGroup: { name: 'Age group', minAge, maxAge },
        },
      ]);
      const result = service.create(teacher, classId, {
        title: 'A',
        note: '',
        dueAt: null,
        versionIds: [v1],
        target: { type: 'CHILDREN', childIds: [an] },
      });
      if (eligible) {
        await expect(result).resolves.toBeDefined();
        expect(repository.create).toHaveBeenCalledOnce();
      } else {
        await expect(result).rejects.toMatchObject(
          problem('ASSIGNMENT_AGE_MISMATCH'),
        );
        expect(repository.create).not.toHaveBeenCalled();
      }
    },
  );

  it('checks every recipient against every game, including future openings in Vietnam', async () => {
    const { service, repository, an, binh, v1, v2, dobs } = setup();
    dobs.set(an, '2021-11-21');
    dobs.set(binh, '2022-11-21');
    repository.playableVersions.mockImplementation(async (ids: string[]) =>
      ids.map((id) => ({
        ...version(id),
        ageGroup: {
          name: 'Age group',
          minAge: id === v1 ? 4 : 5,
          maxAge: id === v1 ? 5 : 6,
        },
      })),
    );
    const opensAt = new Date('2026-11-20T17:00:00.000Z'); // November 21 in Vietnam.
    await expect(
      service.requireAgeFit([v1], [binh], opensAt),
    ).resolves.toBeUndefined();
    await expect(
      service.requireAgeFit([v1, v2], [an, binh], opensAt),
    ).rejects.toMatchObject(problem('ASSIGNMENT_AGE_MISMATCH'));
    await expect(
      service.requireAgeFit([v2], [an], opensAt),
    ).resolves.toBeUndefined();
    await expect(
      service.requireAgeFit([v1], [binh], new Date('2026-11-20T16:59:00.000Z')),
    ).rejects.toMatchObject(problem('ASSIGNMENT_AGE_MISMATCH'));
  });

  it('rejects a recipient outside the matching age group on the opening day', async () => {
    const { service, repository, classId, an, v1, dobs } = setup();
    // 59 months on 2026-11-12: still "Chồi", one month short of "Lá".
    dobs.set(an, '2021-12-01');
    const input = {
      title: 'A',
      note: '',
      dueAt: null,
      versionIds: [v1],
      target: { type: 'CHILDREN' as const, childIds: [an] },
    };
    await expect(service.create(teacher, classId, input)).rejects.toMatchObject(
      {
        publicCode: 'ASSIGNMENT_AGE_MISMATCH',
      },
    );
    // The birthday on the opening day counts: born 2021-11-12 → exactly 60 months.
    dobs.set(an, '2021-11-12');
    await expect(
      service.create(teacher, classId, input),
    ).resolves.toBeDefined();
    repository.playableVersions.mockResolvedValueOnce([
      { ...version(v1), ageGroup: null },
    ] as never);
    await expect(service.create(teacher, classId, input)).rejects.toMatchObject(
      {
        publicCode: 'GAME_AGE_GROUP_MISSING',
      },
    );
  });

  it('snapshots recipients for the whole class, a group or picked children', async () => {
    const { service, repository, classId, an, binh, chi, v1, groupId } =
      setup();
    await service.create(teacher, classId, {
      title: 'A',
      note: '',
      dueAt: null,
      versionIds: [v1],
      target: { type: 'CLASS' },
    });
    expect(repository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        childIds: [an, binh, chi],
        targetLabel: 'Cả lớp',
        opensAt: at(12),
      }),
    );
    await service.create(teacher, classId, {
      title: 'A',
      note: '',
      dueAt: null,
      versionIds: [v1],
      target: { type: 'GROUP', groupId },
    });
    expect(repository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        childIds: [an, binh],
        targetLabel: 'Nhóm Thỏ',
      }),
    );
    await service.create(teacher, classId, {
      title: 'A',
      note: '',
      dueAt: null,
      versionIds: [v1],
      target: { type: 'CHILDREN', childIds: [chi] },
    });
    expect(repository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ childIds: [chi], targetLabel: '1 trẻ' }),
    );
  });

  it('refuses children outside the class, archived games and bad deadlines', async () => {
    const { service, repository, classId, v1 } = setup();
    const base = {
      title: 'A',
      note: '',
      versionIds: [v1],
      target: { type: 'CLASS' as const },
    };
    await expect(
      service.create(teacher, classId, {
        ...base,
        dueAt: null,
        target: { type: 'CHILDREN', childIds: [randomUUID()] },
      }),
    ).rejects.toEqual(problem('ASSIGNMENT_RECIPIENTS_INVALID'));
    await expect(
      service.create(teacher, classId, {
        ...base,
        dueAt: null,
        versionIds: [v1, 'archived'],
      }),
    ).rejects.toEqual(problem('ASSIGNMENT_GAMES_INVALID'));
    await expect(
      service.create(teacher, classId, {
        ...base,
        dueAt: at(11).toISOString(),
      }),
    ).rejects.toEqual(problem('ASSIGNMENT_PERIOD_INVALID'));
    await expect(
      service.create(teacher, classId, {
        ...base,
        opensAt: at(20).toISOString(),
        dueAt: at(18).toISOString(),
      }),
    ).rejects.toEqual(problem('ASSIGNMENT_PERIOD_INVALID'));
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses an assignment nobody would receive', async () => {
    const { service, classrooms, classId, v1, groupId } = setup();
    classrooms.group.mockResolvedValueOnce({
      groupId,
      name: 'Rỗng',
      childIds: [],
    });
    await expect(
      service.create(teacher, classId, {
        title: 'A',
        note: '',
        dueAt: null,
        versionIds: [v1],
        target: { type: 'GROUP', groupId },
      }),
    ).rejects.toEqual(problem('ASSIGNMENT_NO_RECIPIENTS'));
  });
});

describe('AssignmentsService — child', () => {
  it('checks age on the opening day even when the child now belongs to a different age group', async () => {
    const { service, repository, classId, child, recipientRow, v1 } = setup();
    const row = recipientRow({ opensAt: at(10) });
    const assignmentId = row.assignment.assignmentId;
    repository.findRecipientGame.mockResolvedValue({
      ...row,
      child: { dob: '2021-11-12' },
      assignment: { ...row.assignment, classId, source: 'TEACHER' },
    });
    await expect(
      service.requirePlayableAssignment(child.childId, assignmentId, v1),
    ).rejects.toMatchObject(problem('ASSIGNMENT_AGE_MISMATCH'));
  });

  it('keeps home practice playable while the child is in a class, but never another class\'s work', async () => {
    const { service, repository, classId, child, recipientRow, v1 } = setup();
    const row = recipientRow({});
    const assignmentId = row.assignment.assignmentId;
    repository.findRecipientGame.mockResolvedValueOnce({
      ...row,
      assignment: { ...row.assignment, classId: null, source: 'GUARDIAN' },
    });
    await expect(
      service.requirePlayableAssignment(child.childId, assignmentId, v1),
    ).resolves.toMatchObject({ assignment: { source: 'GUARDIAN' } });

    repository.findRecipientGame.mockResolvedValueOnce({
      ...row,
      assignment: { ...row.assignment, classId: randomUUID(), source: 'TEACHER' },
    });
    await expect(
      service.requirePlayableAssignment(child.childId, assignmentId, v1),
    ).rejects.toBeInstanceOf(NotFoundException);

    repository.findRecipientGame.mockResolvedValueOnce({
      ...row,
      assignment: { ...row.assignment, classId, source: 'TEACHER' },
    });
    await expect(
      service.requirePlayableAssignment(child.childId, assignmentId, v1),
    ).resolves.toMatchObject({ assignment: { classId } });
  });

  it('tells the child which work is from the class and which from home', async () => {
    const { service, forChildRows, recipientRow, child } = setup();
    forChildRows.push(recipientRow({}), recipientRow({ source: 'GUARDIAN' }));
    const list = await service.forChild(child);
    expect(list.map((item) => item.source).sort()).toEqual(['GUARDIAN', 'TEACHER']);
  });

  it('lists open assignments first and marks closed ones', async () => {
    const { service, forChildRows, recipientRow, child } = setup();
    forChildRows.push(
      recipientRow({ dueAt: at(11) }),
      recipientRow({ dueAt: null }),
      recipientRow({ dueAt: at(14) }),
      recipientRow({ dueAt: at(11), extendedUntil: at(13) }),
    );
    const list = await service.forChild(child);
    expect(list.map((item) => [item.state, item.playableUntil])).toEqual([
      ['OPEN', at(13).toISOString()],
      ['OPEN', at(14).toISOString()],
      ['OPEN', null],
      ['CLOSED', at(11).toISOString()],
    ]);
  });

  it('a child without a class sees nothing', async () => {
    const { service, classrooms, child } = setup();
    classrooms.currentClassId.mockResolvedValueOnce(null);
    await expect(service.forChild(child)).resolves.toEqual([]);
  });

  it('only open assignments make a game playable', async () => {
    const { service, forChildRows, recipientRow, child, v1, v2 } = setup();
    forChildRows.push(
      recipientRow({ dueAt: at(11), versions: [v1] }),
      recipientRow({ dueAt: at(14), versions: [v2] }),
    );
    await expect(service.playableVersionIds(child.childId)).resolves.toEqual(
      new Set([v2]),
    );
  });

  it('asks for a replay only after the deadline, and only for its own current class', async () => {
    const { service, repository, classId, child } = setup();
    const recipient = (dueAt: Date, otherClass = false) => ({
      recipientId: randomUUID(),
      extendedUntil: null,
      assignment: {
        classId: otherClass ? randomUUID() : classId,
        status: 'ACTIVE',
        opensAt: at(10),
        dueAt,
      },
    });
    repository.findRecipient.mockResolvedValueOnce(recipient(at(14)));
    await expect(service.requestReplay(child, randomUUID())).rejects.toEqual(
      problem('REPLAY_NOT_NEEDED'),
    );
    repository.findRecipient.mockResolvedValueOnce(recipient(at(11), true));
    await expect(
      service.requestReplay(child, randomUUID()),
    ).rejects.toBeInstanceOf(NotFoundException);
    repository.findRecipient.mockResolvedValueOnce(recipient(at(11)));
    await expect(
      service.requestReplay(child, randomUUID()),
    ).resolves.toMatchObject({ status: 'PENDING' });
  });
});

describe('AssignmentsService — ADAPTIVE (one version per activity per child)', () => {
  const activityId = randomUUID();
  const adaptiveRow = (
    recipientRow: ReturnType<typeof setup>['recipientRow'],
    own: string[],
    versions: string[],
  ) => {
    const row = recipientRow({ versions });
    return {
      ...row,
      games: own.map((versionId) => ({ versionId })),
      assignment: { ...row.assignment, allocation: 'ADAPTIVE' },
    };
  };

  it('shows and opens only the versions given to this child', async () => {
    const { service, forChildRows, recipientRow, child, v1, v2 } = setup();
    forChildRows.push(adaptiveRow(recipientRow, [v2], [v1, v2]) as never);
    const [work] = await service.forChild(child);
    expect(work.games.map((game) => game.versionId)).toEqual([v2]);
    await expect(service.playableVersionIds(child.childId)).resolves.toEqual(new Set([v2]));
  });

  it('refuses to start a version given to another child', async () => {
    const { service, repository, classId, child, recipientRow, v1, v2 } = setup();
    const row = adaptiveRow(recipientRow, [], [v1, v2]);
    repository.findRecipientGame.mockResolvedValueOnce({
      ...row,
      assignment: { ...row.assignment, classId, source: 'TEACHER' },
    });
    await expect(
      service.requirePlayableAssignment(child.childId, row.assignment.assignmentId, v1),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('stores the union of given versions and checks each child only against their own versions', async () => {
    const { service, repository, classId, an, binh, v1, v2, dobs } = setup();
    dobs.set(binh, '2023-01-01'); // Too young for the "Lá" versions.
    const base = {
      source: 'TEACHER' as const,
      classId,
      createdBy: teacher.userId,
      title: 'Theo năng lực',
      note: '',
      opensAt: at(12),
      dueAt: null,
      targetType: 'CHILDREN' as const,
      targetLabel: '2 trẻ',
      childIds: [an, binh],
      activityIds: [activityId],
    };
    const entry = (childId: string, versionId: string | null) => ({
      childId,
      activityId,
      versionId,
      targetDifficulty: 'EASY' as const,
      chosenBy: 'SYSTEM' as const,
      reason: 'Độ khó mục tiêu: Dễ.',
    });
    // A child given nothing is allowed; the age check covers only given versions.
    await service.createAdaptive({ ...base, allocations: [entry(an, v1), entry(binh, null)] });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        versionIds: [v1],
        childIds: [an, binh],
        adaptive: { activityIds: [activityId], allocations: [entry(an, v1), entry(binh, null)] },
      }),
    );
    await expect(
      service.createAdaptive({ ...base, allocations: [entry(an, v1), entry(binh, v2)] }),
    ).rejects.toMatchObject(problem('ASSIGNMENT_AGE_MISMATCH'));
    await expect(
      service.createAdaptive({ ...base, allocations: [entry(an, null), entry(binh, null)] }),
    ).rejects.toMatchObject(problem('ADAPTIVE_NO_VERSION'));
  });

  it('keeps FAMILY scope versions private to the owning guardian and blocks teachers from assigning them', async () => {
    const { service, repository, an } = setup();
    const ownerId = randomUUID();
    const otherGuardianId = randomUUID();
    const familyVersionId = randomUUID();
    repository.playableVersions.mockResolvedValue([
      version(familyVersionId, 'ACTIVE', 'FAMILY', ownerId),
    ]);

    // Teacher assignment cannot assign a private FAMILY game.
    await expect(
      service.requireAgeFit([familyVersionId], [an], at(10)),
    ).rejects.toMatchObject(problem('ASSIGNMENT_GAMES_INVALID'));

    // Another guardian cannot open a FAMILY game they did not create.
    await expect(
      service.requireAgeFit([familyVersionId], [an], at(10), otherGuardianId),
    ).rejects.toMatchObject(problem('ASSIGNMENT_GAMES_INVALID'));

    // The owning guardian can open their own FAMILY game for their child.
    await expect(
      service.requireAgeFit([familyVersionId], [an], at(10), ownerId),
    ).resolves.toBeUndefined();
  });

  it('passes the source to the transactional assignment writer', async () => {
    const { service, repository, classId, an, binh, v1 } = setup();
    const assignmentId = randomUUID();
    repository.create.mockResolvedValue(assignmentId);

    await service.create(teacher, classId, {
      title: 'Luyện đếm',
      note: '',
      dueAt: at(15).toISOString(),
      versionIds: [v1],
      target: { type: 'CHILDREN', childIds: [an, binh] },
    });

    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ source: 'TEACHER' }));
    const activityId = randomUUID();
    await service.createAdaptive({
      source: 'TEACHER',
      classId,
      createdBy: teacher.userId,
      title: 'Theo năng lực',
      note: '',
      opensAt: at(12),
      dueAt: null,
      targetType: 'CHILDREN',
      targetLabel: '2 trẻ',
      childIds: [an, binh],
      activityIds: [activityId],
      allocations: [
        { childId: an, activityId, versionId: v1, targetDifficulty: 'EASY', chosenBy: 'SYSTEM', reason: '' },
        { childId: binh, activityId, versionId: null, targetDifficulty: 'HARD', chosenBy: 'SYSTEM', reason: '' },
      ],
    });
    await service.createAdaptive({
      source: 'GUARDIAN',
      classId: null,
      createdBy: randomUUID(),
      title: 'Tự chọn ở nhà',
      note: '',
      opensAt: at(12),
      dueAt: null,
      targetType: 'CHILDREN',
      targetLabel: 'Phụ huynh chọn',
      childIds: [an],
      activityIds: [activityId],
      allocations: [
        { childId: an, activityId, versionId: v1, targetDifficulty: 'EASY', chosenBy: 'SYSTEM', reason: '' },
      ],
    });
  });
});
