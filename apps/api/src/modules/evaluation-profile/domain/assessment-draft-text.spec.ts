import { describe, expect, it } from 'vitest';
import { buildDraftContent, DRAFT_DISCLAIMER, findStrongPraise, trendBullet, trendFrom } from './assessment-draft-text.js';

const base = {
  criterionLabel: 'Chỉ số 42: đếm số lượng',
  level: 'LEVEL_2' as const,
  scoreCS: 52.345,
  evidenceSessionCount: 4,
  evidenceDayCount: 3,
  evidenceTaskCount: 20,
  periodStart: '2026-11-10',
  periodEnd: '2026-12-09',
  ruleVersion: 'ce-score-v3',
  trend: { direction: 'UNKNOWN' as const, previousScoreCS: null },
};

describe('buildDraftContent', () => {
  it('states the period, evidence counts and the rule result with one decimal', () => {
    const text = buildDraftContent(base);
    expect(text).toContain('- Kỳ: 10/11/2026 đến 09/12/2026, Chỉ số 42: đếm số lượng.');
    expect(text).toContain('- Bằng chứng: 4 lượt chơi hợp lệ trên 3 ngày, 20 nhiệm vụ được chấm.');
    expect(text).toContain('đang hình thành (40% đến dưới 60%) (ScoreCS 52.3%).');
  });

  it('always ends with the review disclaimer and never adds identifiers', () => {
    const text = buildDraftContent(base);
    expect(text.endsWith(`- ${DRAFT_DISCLAIMER}`)).toBe(true);
    expect(text.split('\n')[0]).toBe('Bé đã tham gia các hoạt động trong kỳ này và đang tiến bộ dần.');
    expect(text).not.toMatch(/Nguyễn|Thơ|Thư|dob|\d{4}-\d{2}-\d{2}T/);
  });

  it('omits the score when there is none', () => {
    const text = buildDraftContent({ ...base, scoreCS: null, level: 'LEVEL_4' });
    expect(text).toContain('đạt tốt (từ 85%).');
    expect(text).not.toContain('ScoreCS');
  });

  it('starts with a positive sentence and lists the facts as bullets in fixed order', () => {
    const lines = buildDraftContent(base).split('\n');
    expect(lines[1].startsWith('- Kỳ:')).toBe(true);
    expect(lines[2].startsWith('- Bằng chứng:')).toBe(true);
    expect(lines[3].startsWith('- Kết quả theo quy tắc hệ thống:')).toBe(true);
    expect(lines[4].startsWith('- Xu hướng:')).toBe(true);
    expect(lines[5].startsWith('- Gợi ý:')).toBe(true);
  });

  it('flags strong praise written for LEVEL_1 or LEVEL_2 and not for higher levels', () => {
    expect(findStrongPraise('Bé xuất sắc', 'LEVEL_2')).toEqual(['xuất sắc']);
    expect(findStrongPraise('Bé xuất sắc', 'LEVEL_4')).toEqual([]);
    const warned = buildDraftContent(base);
    expect(warned).not.toContain('Cảnh báo');
  });

  it('reads the trend against the previous window, with the chart threshold', () => {
    expect(trendFrom(50, 70).direction).toBe('UP');
    expect(trendFrom(70, 50).direction).toBe('DOWN');
    expect(trendFrom(60, 60.3).direction).toBe('STABLE');
    expect(trendFrom(null, 60).direction).toBe('UNKNOWN');
    expect(trendBullet(trendFrom(50, 70), 70)).toBe('Xu hướng: tăng so với kỳ trước (50.0% → 70.0%).');
    expect(trendBullet(trendFrom(null, 70), 70)).toBe('Xu hướng: chưa đủ kỳ trước để so sánh.');
  });
});
