import { randomUUID } from 'node:crypto';
import { catalogActivity } from '@lumikids/shared';
import type { Principal } from '../../../common/security/principal.js';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import type { ClassroomsService } from '../../classrooms/classrooms.service.js';
import type { PrismaAssessmentProfileReader } from '../../evaluation-profile/infrastructure/prisma-assessment-profile-reader.js';
import type { AssignmentsService } from '../../learning-content/assignments.service.js';
import type { PrismaAdaptiveStates } from '../infrastructure/prisma-adaptive-states.js';
import { AdaptiveAssignmentsService } from './adaptive-assignments.service.js';

const teacher = { userId: randomUUID() } as Principal;
const clock = catalogActivity('CLOCK_TIME');
const now = new Date('2026-12-02T03:00:00Z');

function setup() {
  const classId = randomUUID();
  const [strong, fresh, young] = [randomUUID(), randomUUID(), randomUUID()];
  const [easy, medium, hard, preschool] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const leaf = { minAge: 5, maxAge: 6 };
  const version = (versionId: string, difficulty: 'EASY' | 'MEDIUM' | 'HARD', versionNumber: number, ageGroup = leaf) => ({
    versionId,
    activityId: clock.activityId,
    versionNumber,
    difficulty,
    ageGroup,
    creator: { fullName: 'Cô Lan' },
    activity: { name: clock.name },
  });
  const prisma = {
    activity: { findMany: vi.fn(() => Promise.resolve([{ activityId: clock.activityId, name: clock.name, criterionCode: '49' }])) },
    activityVersion: {
      findMany: vi.fn(() =>
        Promise.resolve([version(easy, 'EASY', 1), version(medium, 'MEDIUM', 2), version(hard, 'HARD', 3), version(preschool, 'EASY', 4, { minAge: 3, maxAge: 4 })]),
      ),
    },
    child: {
      findMany: vi.fn(() =>
        Promise.resolve([
          { childId: strong, dob: '2021-06-01' },
          { childId: fresh, dob: '2021-06-01' },
          { childId: young, dob: '2023-03-01' },
        ]),
      ),
    },
    ageGroup: { findMany: vi.fn(() => Promise.resolve([{ minAge: 3, maxAge: 4 }, { minAge: 4, maxAge: 5 }, leaf])) },
    playSession: { groupBy: vi.fn(() => Promise.resolve([])) },
    guardianChild: { findUnique: vi.fn(() => Promise.resolve({ childId: strong })) },
    $transaction: vi.fn((fn: (tx: unknown) => unknown) => fn({})),
  };
  const profiles = { contexts: vi.fn(() => Promise.resolve(['SCHOOL'])) };
  const adaptive = {
    // The strong child is at HARD for criterion 49; the others have no evidence.
    compute: vi.fn((_tx: unknown, scope: { childId: string }, _codes?: unknown, _contexts?: unknown) =>
      Promise.resolve(
        scope.childId === strong
          ? [{ criterionCode: '49', targetDifficulty: 'HARD', decision: 'RAISE', sessionIds: ['s1'] }]
          : [{ criterionCode: '49', targetDifficulty: 'EASY', decision: 'INITIAL', sessionIds: [] }],
      ),
    ),
  };
  const assignments = {
    adaptiveRecipients: vi.fn(() => Promise.resolve({ childIds: [strong, fresh, young], targetLabel: 'Cả lớp' })),
    createAdaptive: vi.fn(() => Promise.resolve(randomUUID())),
    detail: vi.fn(() => Promise.resolve({})),
    familyPicks: vi.fn(),
  };
  const classrooms = { childNames: vi.fn(() => Promise.resolve(new Map([[strong, 'An'], [fresh, 'Bình'], [young, 'Chi']]))) };
  const service = new AdaptiveAssignmentsService(
    prisma as unknown as PrismaService,
    profiles as unknown as PrismaAssessmentProfileReader,
    adaptive as unknown as PrismaAdaptiveStates,
    assignments as unknown as AssignmentsService,
    classrooms as unknown as ClassroomsService,
  );
  service.now = () => now;
  return { service, assignments, profiles, adaptive, classId, strong, fresh, young, easy, medium, hard, preschool };
}

const input = { activityIds: [clock.activityId], target: { type: 'CLASS' as const } };

describe('AdaptiveAssignmentsService', () => {
  it('gives each child the version at their ADAPT-1 target, within their age group', async () => {
    const { service, classId, strong, fresh, young, easy, hard, preschool } = setup();
    const { rows, choices } = await service.previewForClass(teacher, classId, input);
    const pick = (childId: string) => rows.find((row) => row.childId === childId)!;
    expect(pick(strong)).toMatchObject({ targetDifficulty: 'HARD', versionId: hard, chosenBy: 'SYSTEM' });
    expect(pick(fresh)).toMatchObject({ targetDifficulty: 'EASY', versionId: easy });
    expect(pick(fresh).reason).toMatch(/^Chưa đủ dữ liệu/);
    // The 3–4 year old only fits the preschool version.
    expect(pick(young)).toMatchObject({ versionId: preschool, versionName: 'Xem giờ (v4)' });
    expect(choices[`${young}:${clock.activityId}`].map((choice) => choice.versionId)).toEqual([preschool]);
  });

  it('reads targets only from the contexts the teacher may see', async () => {
    const { service, profiles, adaptive, classId } = setup();
    await service.previewForClass(teacher, classId, input);
    expect(profiles.contexts).toHaveBeenCalledWith({ kind: 'teacher', userId: teacher.userId, classId }, expect.any(String));
    expect(adaptive.compute.mock.calls[0][3]).toEqual(['SCHOOL']);
  });

  it('applies an adult switch within the same activity and refuses one outside it', async () => {
    const { service, assignments, classId, strong, fresh, medium, preschool } = setup();
    await service.createForClass(teacher, classId, {
      ...input,
      title: 'Xem giờ',
      note: '',
      dueAt: null,
      overrides: [{ childId: strong, activityId: clock.activityId, versionId: medium }],
    });
    const stored = assignments.createAdaptive.mock.calls[0] as unknown as [{ allocations: { childId: string; versionId: string; chosenBy: string }[] }];
    expect(stored[0].allocations.find((row) => row.childId === strong)).toMatchObject({ versionId: medium, chosenBy: 'ADULT' });
    // A preschool version does not fit a 5-year-old.
    await expect(
      service.createForClass(teacher, classId, {
        ...input,
        title: 'Xem giờ',
        note: '',
        dueAt: null,
        overrides: [{ childId: fresh, activityId: clock.activityId, versionId: preschool }],
      }),
    ).rejects.toMatchObject({ publicCode: 'ADAPTIVE_OVERRIDE_INVALID' });
  });

  it('lists a child with no fitting version instead of giving an easier one', async () => {
    const { service, classId, strong } = setup();
    const harder = setup();
    harder.adaptive.compute.mockImplementation(() =>
      Promise.resolve([{ criterionCode: '49', targetDifficulty: 'HARD', decision: 'RAISE', sessionIds: ['s1'] }]),
    );
    const { rows } = await harder.service.previewForClass(teacher, harder.classId, input);
    // The 3–4 year old is at HARD but only an EASY preschool version exists.
    expect(rows.find((row) => row.childId === harder.young)).toMatchObject({ versionId: null });
    expect((await service.previewForClass(teacher, classId, input)).rows.find((row) => row.childId === strong)?.versionId).toBeTruthy();
  });

  it('only lets a guardian allocate for their own child', async () => {
    const { service, strong } = setup();
    const guardian = { userId: randomUUID() } as Principal;
    await expect(service.previewForChild(guardian, strong, [clock.activityId])).resolves.toMatchObject({ rows: expect.any(Array) });
    const other = setup();
    (other.service as unknown as { prisma: { guardianChild: { findUnique: ReturnType<typeof vi.fn> } } }).prisma.guardianChild.findUnique.mockResolvedValueOnce(null);
    await expect(other.service.previewForChild(guardian, other.strong, [clock.activityId])).rejects.toMatchObject({ publicCode: 'FAMILY_CHILD_NOT_FOUND' });
  });
});
