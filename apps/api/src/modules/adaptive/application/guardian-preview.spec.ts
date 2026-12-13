import { randomUUID } from 'node:crypto';
import type { Principal } from '../../../common/security/principal.js';
import { AdaptiveAssignmentsService } from './adaptive-assignments.service.js';

it('rejects a changed family preview and returns a committed retry before reallocating', async () => {
  const childId = randomUUID();
  const activityId = randomUUID();
  const guardian = { userId: randomUUID() } as Principal;
  const input = {
    requestKey: randomUUID(),
    activityIds: [activityId],
    title: 'Đếm',
    dueAt: null,
    overrides: [],
    expectedRows: [{ childId, activityId, versionId: randomUUID(), targetDifficulty: 'EASY' as const }],
  };
  const createAdaptive = vi.fn();
  const familyRequest = vi.fn().mockResolvedValueOnce({}).mockResolvedValueOnce({ previous: 'stored' });
  const familyPick = vi.fn().mockResolvedValue({ assignmentId: 'stored' });
  const service = new AdaptiveAssignmentsService(
    { guardianChild: { findUnique: async () => ({ childId }) } } as never,
    {} as never,
    {} as never,
    { createAdaptive, familyRequest, familyPick } as never,
    {} as never,
  );
  const allocate = vi
    .spyOn(service as unknown as { allocate(): Promise<unknown> }, 'allocate')
    .mockResolvedValue({
      rows: [{ ...input.expectedRows[0], targetDifficulty: 'MEDIUM', versionId: randomUUID() }],
    });
  await expect(service.createForChild(guardian, childId, input)).rejects.toMatchObject({
    publicCode: 'ASSIGNMENT_REVIEW_CHANGED',
  });
  await expect(service.createForChild(guardian, childId, input)).resolves.toEqual({ assignmentId: 'stored' });
  expect(allocate).toHaveBeenCalledTimes(1);
  expect(createAdaptive).not.toHaveBeenCalled();
});
