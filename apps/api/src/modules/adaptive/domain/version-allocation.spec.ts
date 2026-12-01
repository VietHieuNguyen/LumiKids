import { allocateVersion, type AllocationCandidate } from './version-allocation.js';

const now = new Date('2026-12-02T03:00:00Z');
const version = (
  versionId: string,
  difficulty: AllocationCandidate['difficulty'],
  versionNumber = 1,
  lastPlayedAt: Date | null = null,
): AllocationCandidate => ({ versionId, name: `Xem giờ (v${versionNumber})`, difficulty, versionNumber, creatorName: 'Cô A', lastPlayedAt });

describe('allocateVersion (ADAPT-1 target, same or one step harder)', () => {
  it('takes a version at the target difficulty', () => {
    const pick = allocateVersion('MEDIUM', [version('e', 'EASY'), version('m', 'MEDIUM'), version('h', 'HARD')], now);
    expect(pick.version?.versionId).toBe('m');
    expect(pick.reason).toContain('Trung bình');
  });

  it('falls back one step harder, never easier', () => {
    expect(allocateVersion('EASY', [version('m', 'MEDIUM'), version('h', 'HARD')], now).version?.versionId).toBe('m');
    const none = allocateVersion('MEDIUM', [version('e', 'EASY')], now);
    expect(none.version).toBeNull();
    expect(none.reason).toContain('Chưa có phiên bản');
    expect(allocateVersion('HARD', [version('m', 'MEDIUM')], now).version).toBeNull();
    // EASY target never skips two steps.
    expect(allocateVersion('EASY', [version('h', 'HARD')], now).version).toBeNull();
  });

  it('prefers a version not played recently, then the newest', () => {
    const played = new Date('2026-11-30T03:00:00Z');
    const old = new Date('2026-10-01T03:00:00Z');
    expect(
      allocateVersion('EASY', [version('a', 'EASY', 3, played), version('b', 'EASY', 1, null), version('c', 'EASY', 2, old)], now)
        .version?.versionId,
    ).toBe('c');
    expect(allocateVersion('EASY', [version('a', 'EASY', 1, played), version('b', 'EASY', 2, played)], now).version?.versionId).toBe('b');
  });

  it('says when the child has no evidence yet', () => {
    expect(allocateVersion('EASY', [version('e', 'EASY')], now, true).reason).toMatch(/^Chưa đủ dữ liệu/);
  });
});
