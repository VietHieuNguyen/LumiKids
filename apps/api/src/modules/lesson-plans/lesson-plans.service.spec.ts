import { LessonPlansService } from './lesson-plans.service.js';

const teacher = { userId: 't' } as never;
function setup() {
  const row = {
    lessonPlanId: 'p',
    title: 'Bé đếm',
    revision: 2,
    status: 'COMPLETE',
    editor: { fullName: 'GV' },
    createdAt: new Date(),
    updatedAt: new Date(),
    blocks: [{ versionId: 'old' }],
  };
  const repo = {
    find: vi.fn().mockResolvedValue(row),
    save: vi.fn().mockResolvedValue(true),
    create: vi.fn().mockResolvedValue('p'),
    remove: vi.fn(),
    ageGroupExists: vi.fn(),
    skillExists: vi.fn(),
    activeVersionIds: vi.fn().mockResolvedValue([]),
  };
  const input = {
    title: 'Đếm',
    revision: 2,
    status: 'COMPLETE',
    objectives: 'Đếm',
    preparation: 'Thẻ',
    evaluation: 'Đủ',
    blocks: [{ versionId: 'old' }],
  };
  return { service: new LessonPlansService(repo as never), repo, input };
}
describe('Lesson plan validation', () => {
  it.each(['objectives', 'preparation', 'evaluation', 'blocks'])(
    'rejects COMPLETE missing %s',
    async (field) => {
      const { service, repo, input } = setup();
      await expect(
        service.save(teacher, 'p', { ...input, [field]: field === 'blocks' ? [] : '' } as never),
      ).rejects.toMatchObject({ publicCode: 'LESSON_PLAN_INCOMPLETE' });
      expect(repo.save).not.toHaveBeenCalled();
    },
  );
  it.each(['age', 'skill', 'game'])('rejects invalid reference %s', async (key) => {
    const { service, repo } = setup();
    const data = {
      blocks: [{ versionId: 'v' }],
      ageGroupId: key === 'age' ? 'bad' : null,
      skillCode: key === 'skill' ? '18' : null,
    };
    await expect(service.create(teacher, data as never)).rejects.toMatchObject({
      publicCode:
        key === 'age'
          ? 'AGE_GROUP_INVALID'
          : key === 'skill'
            ? 'LESSON_PLAN_INCOMPLETE'
            : 'LESSON_PLAN_GAME_INVALID',
    });
    expect(repo.create).not.toHaveBeenCalled();
  });
  it('retains archived reference and checks new games once', async () => {
    const { service, repo, input } = setup();
    repo.activeVersionIds.mockResolvedValue(['v']);
    input.blocks.push({ versionId: 'v' }, { versionId: 'v' });
    await service.save(teacher, 'p', input as never);
    expect(repo.activeVersionIds).toHaveBeenCalledWith(['v']);
    expect(repo.save).toHaveBeenCalledWith(
      'p',
      't',
      2,
      expect.objectContaining({ blocks: input.blocks, status: 'COMPLETE' }),
    );
  });
  it.each([1, 2])('detects optimistic conflict for revision %i', async (revision) => {
    const { service, repo, input } = setup();
    repo.save.mockResolvedValue(false);
    await expect(service.save(teacher, 'p', { ...input, revision } as never)).rejects.toMatchObject({
      publicCode: 'LESSON_PLAN_CONFLICT',
    });
    expect(repo.save).toHaveBeenCalledTimes(revision === 1 ? 0 : 1);
  });
  it.each(['detail', 'duplicate', 'remove'] as const)('scopes %s to creator', async (action) => {
    const { service, repo } = setup();
    repo.find.mockResolvedValue(null);
    await expect(service[action](teacher, 'p')).rejects.toMatchObject({
      publicCode: 'LESSON_PLAN_NOT_FOUND',
    });
    expect(repo.find).toHaveBeenCalledWith('t', 'p');
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
