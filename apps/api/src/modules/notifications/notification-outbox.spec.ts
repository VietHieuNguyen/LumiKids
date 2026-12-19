import { NotificationOutbox } from './notification-outbox.js';
import { Logger } from '@nestjs/common';

function setup(attempts = 0) {
  const event = { eventId: 'e', kind: 'transfer', attempts, availableAt: new Date(0), payload: {} };
  const queue = {
    findMany: vi.fn().mockResolvedValue([event]),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const worker = new NotificationOutbox(
    {
      notificationOutbox: queue,
      $queryRaw: vi.fn().mockResolvedValue([{}]),
      notificationDelivery: { deleteMany: vi.fn() },
    } as never,
    {} as never,
  );
  return { queue, worker };
}
describe('Outbox clock and claim', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  it.each([0, 1, 9])('retries invalid payload with backoff after %i attempts', async (attempts) => {
    const { queue, worker } = setup(attempts);
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await worker.flush();
    expect(queue.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { attempts: { lt: 10 }, availableAt: { lte: new Date(1000) } },
        take: 50,
      }),
    );
    expect(queue.updateMany).toHaveBeenNthCalledWith(1, {
      where: { eventId: 'e', attempts, availableAt: new Date(0) },
      data: { attempts: { increment: 1 }, availableAt: new Date(61000) },
    });
    expect(queue.updateMany).toHaveBeenNthCalledWith(2, {
      where: { eventId: 'e', attempts: attempts + 1 },
      data: { lastError: 'INVALID_EVENT', availableAt: new Date(1000 + 5000 * 2 ** attempts) },
    });
    expect(warn).toHaveBeenCalledWith(
      attempts === 9 ? 'NOTIFICATION_MANUAL_REVIEW_transfer' : 'NOTIFICATION_RETRY_transfer',
    );
  });
  it('ignores lost leases and overlapping flushes', async () => {
    const { queue, worker } = setup();
    queue.updateMany.mockResolvedValue({ count: 0 });
    await Promise.all([worker.flush(), worker.flush()]);
    expect(queue.findMany).toHaveBeenCalledTimes(1);
    expect(queue.updateMany).toHaveBeenCalledTimes(1);
  });
  it('starts polling at 3 seconds and cancels on shutdown', async () => {
    const { worker } = setup();
    const flush = vi.spyOn(worker, 'flush').mockResolvedValue();
    worker.onModuleInit();
    vi.advanceTimersByTime(2999);
    expect(flush).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    worker.onModuleDestroy();
    vi.advanceTimersByTime(6000);
    expect(flush).toHaveBeenCalledTimes(1);
  });
});
