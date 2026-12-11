import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Principal } from '../../common/security/principal.js';
import type { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

const guardian: Principal = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'parent@example.com',
  fullName: 'Phụ huynh An',
  phone: '',
  address: '',
  status: 'ACTIVE',
  roles: ['ROLE_GUARDIAN'],
  permissions: ['MANAGE_FAMILY'],
};

function makeService() {
  const repository = {
    findActiveGuardianLinks: vi.fn(),
    findAssignmentMeta: vi.fn(),
    findClassroomName: vi.fn(),
    hasLiveConsent: vi.fn(),
    createManyIgnoreDuplicates: vi.fn(),
    listForUser: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  };
  const service = new NotificationsService(repository as unknown as NotificationsRepository);
  service.now = () => new Date('2026-12-03T08:00:00.000Z');
  return { service, repository };
}

describe('NotificationsService', () => {
  it('creates deduplicated notifications for all active linked guardians and skips children with 0 games', async () => {
    const { service, repository } = makeService();
    const assignmentId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const childA = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
    const childSkipped = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
    const guardian1 = '11111111-1111-4111-8111-111111111111';
    const guardian2 = '11111111-1111-4111-8111-111111111112';

    repository.findActiveGuardianLinks.mockResolvedValue([
      { guardianId: guardian1, childId: childA },
      { guardianId: guardian2, childId: childA },
    ]);
    repository.findAssignmentMeta.mockResolvedValue({
      assignmentId,
      title: 'Ôn tập hình khối',
      dueAt: new Date('2026-12-05T10:00:00.000Z'),
      classroom: { className: 'Lá 1' },
      creator: { fullName: 'Cô Minh' },
    });
    repository.createManyIgnoreDuplicates.mockResolvedValue(2);

    const count = await service.notifyActivityAssigned({
      assignmentId,
      title: 'Ôn tập hình khối',
      dueAt: new Date('2026-12-05T10:00:00.000Z'),
      childGameCounts: new Map([
        [childA, 3],
        [childSkipped, 0],
      ]),
    });

    expect(count).toBe(2);
    expect(repository.findActiveGuardianLinks).toHaveBeenCalledWith([childA]);
    const rows = repository.createManyIgnoreDuplicates.mock.calls[0][0];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      userId: guardian1,
      childId: childA,
      assignmentId,
      type: 'ACTIVITY_ASSIGNED',
      title: 'Bài giao mới: Ôn tập hình khối',
      targetUrl: `/family/children/${childA}?assignment=${assignmentId}`,
      dedupeKey: `assignment:${assignmentId}:guardian:${guardian1}:child:${childA}`,
      deliveryStatus: 'DELIVERED',
      attempts: 1,
    });
    expect(rows[0].body).toContain('Cô Minh');
    expect(rows[0].body).toContain('Lá 1');
    expect(rows[0].body).toContain('3 trò chơi');
    expect(rows[1].dedupeKey).toBe(
      `assignment:${assignmentId}:guardian:${guardian2}:child:${childA}`,
    );
  });

  it('swallows unexpected repository errors so teacher assignment creation never fails', async () => {
    const { service, repository } = makeService();
    repository.findActiveGuardianLinks.mockRejectedValue(new Error('DB transient error'));

    const count = await service.notifyActivityAssigned({
      assignmentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Đếm số',
      dueAt: null,
      childGameCounts: new Map([['cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 1]]),
    });

    expect(count).toBe(0);
  });

  it('creates deduplicated notifications for all active linked guardians when a teacher publishes a note', async () => {
    const { service, repository } = makeService();
    const assessmentId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const childId = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
    const classId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const guardian1 = '11111111-1111-4111-8111-111111111111';

    repository.findActiveGuardianLinks.mockResolvedValue([{ guardianId: guardian1, childId }]);
    repository.findClassroomName.mockResolvedValue('Lớp Lá 1');
    repository.createManyIgnoreDuplicates.mockResolvedValue(1);

    const count = await service.notifyTeacherAssessmentPublished({
      assessmentId,
      childId,
      classId,
      authorName: 'Lê Thị Nguyệt',
      criterionCode: '47',
      periodStart: '2026-11-11',
      periodEnd: '2026-12-10',
      content: 'Bé tham gia tích cực vào các hoạt động xác định vị trí.\nCố gắng phát huy.',
    });

    expect(count).toBe(1);
    const rows = repository.createManyIgnoreDuplicates.mock.calls[0][0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: guardian1,
      childId,
      assignmentId: null,
      type: 'TEACHER_ASSESSMENT_PUBLISHED',
      targetUrl: `/family/children/${childId}?note=${assessmentId}`,
      dedupeKey: `assessment:${assessmentId}:guardian:${guardian1}`,
      deliveryStatus: 'DELIVERED',
      attempts: 1,
    });
    expect(rows[0].title).toContain('Nhận xét mới: Chỉ số 47');
    expect(rows[0].body).toContain('Lê Thị Nguyệt');
    expect(rows[0].body).toContain('Lớp Lá 1');
    expect(rows[0].body).toContain('11/11–10/12');
    expect(rows[0].body).toContain('Bé tham gia tích cực');

    await service.notifyTeacherAssessmentPublished({
      assessmentId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      childId,
      classId,
      authorName: 'Lê Thị Nguyệt',
      scope: 'SKILL',
      skillCode: '15',
      periodStart: '2026-11-11',
      periodEnd: '2026-12-10',
      content: 'Bé hoàn thành tốt Chuẩn 15.',
    });
    const skillRows = repository.createManyIgnoreDuplicates.mock.calls[1][0];
    expect(skillRows[0].title).toContain('Nhận xét mới: Chuẩn 15');

    await service.notifyTeacherAssessmentPublished({
      assessmentId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
      childId,
      classId,
      authorName: 'Lê Thị Nguyệt',
      scope: 'OVERALL',
      periodStart: '2026-11-11',
      periodEnd: '2026-12-10',
      content: 'Bé rất tiến bộ trong tháng này.',
    });
    const overallRows = repository.createManyIgnoreDuplicates.mock.calls[2][0];
    expect(overallRows[0].title).toBe('Nhận xét tổng quan mới');
  });

  describe('class transfer', () => {
    const childId = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
    const transfer = {
      childId,
      fromEnrollmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      fromClassId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
      toClassId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2',
    };
    function transferService(consented: boolean) {
      const made = makeService();
      made.repository.findActiveGuardianLinks.mockResolvedValue([{ guardianId: guardian.userId, childId }]);
      made.repository.findClassroomName.mockImplementation((id: string) =>
        Promise.resolve(id === transfer.fromClassId ? 'Mầm 1' : 'Mầm 2'),
      );
      made.repository.hasLiveConsent.mockResolvedValue(consented);
      made.repository.createManyIgnoreDuplicates.mockResolvedValue(1);
      return made;
    }

    it('tells every guardian the old class, the new class and that the sharing consent continues', async () => {
      const { service, repository } = transferService(true);
      expect(await service.notifyClassTransferred(transfer)).toBe(1);
      const [row] = repository.createManyIgnoreDuplicates.mock.calls[0][0];
      expect(row).toMatchObject({
        userId: guardian.userId,
        childId,
        assignmentId: null,
        type: 'CLASS_TRANSFERRED',
        title: 'Lớp mới: Mầm 2',
        targetUrl: `/family/children/${childId}?tab=info`,
        dedupeKey: `class-transfer:${transfer.fromEnrollmentId}:guardian:${guardian.userId}`,
      });
      expect(row.body).toContain('từ Mầm 1 sang Mầm 2');
      expect(row.body).toContain('đã đồng ý chia sẻ');
    });

    it('does not mention sharing when no consent is in force', async () => {
      const { service, repository } = transferService(false);
      await service.notifyClassTransferred(transfer);
      expect(repository.createManyIgnoreDuplicates.mock.calls[0][0][0].body).not.toContain('chia sẻ');
    });

    it('never fails the transfer when the notification cannot be stored', async () => {
      const { service, repository } = transferService(true);
      repository.createManyIgnoreDuplicates.mockRejectedValue(new Error('DB transient error'));
      expect(await service.notifyClassTransferred(transfer)).toBe(0);
    });
  });

  it('lists notifications with unsealed childName and unread count for the signed-in guardian', async () => {
    const { service, repository } = makeService();
    repository.listForUser.mockResolvedValue({
      items: [
        {
          notificationId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          type: 'ACTIVITY_ASSIGNED',
          childId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
          child: { childId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', fullName: 'Nguyễn Minh An' },
          assignmentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          title: 'Bài giao mới: Đếm số',
          body: 'Giáo viên Cô Minh (Lá 1) vừa giao 2 trò chơi.',
          targetUrl:
            '/family/children/cccccccc-cccc-4ccc-8ccc-ccccccccccc1?assignment=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          deliveryStatus: 'DELIVERED',
          attempts: 1,
          deliveredAt: new Date('2026-12-03T07:55:00.000Z'),
          readAt: null,
          createdAt: new Date('2026-12-03T07:55:00.000Z'),
        },
      ],
      unreadCount: 1,
    });

    const result = await service.listForGuardian(guardian, 20);
    expect(repository.listForUser).toHaveBeenCalledWith(guardian.userId, 20);
    expect(result.unreadCount).toBe(1);
    expect(result.items[0].childName).toBe('Nguyễn Minh An');
    expect(result.items[0].readAt).toBeNull();
  });

  it('throws 404 when marking a notification that does not belong to the guardian', async () => {
    const { service, repository } = makeService();
    repository.markRead.mockResolvedValue(null);

    await expect(
      service.markRead(guardian, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks all unread notifications for the guardian as read', async () => {
    const { service, repository } = makeService();
    repository.markAllRead.mockResolvedValue(3);

    const res = await service.markAllRead(guardian);
    expect(res).toEqual({ updatedCount: 3 });
    expect(repository.markAllRead).toHaveBeenCalledWith(
      guardian.userId,
      new Date('2026-12-03T08:00:00.000Z'),
    );
  });
});
