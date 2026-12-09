/**
 * FR-3.2 (mock): a deterministic draft note built only from the automatic results of one criterion.
 * No name, date of birth or other direct identifier enters the text (BR-08). The teacher reviews and
 * edits the draft before anything is published (BR-06); the draft is never an adaptive input (BR-10).
 */

export interface DraftEvidence {
  criterionLabel: string;
  level: 'LEVEL_0' | 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3' | 'LEVEL_4';
  scoreCS: number | null;
  evidenceSessionCount: number;
  evidenceDayCount: number;
  evidenceTaskCount: number;
  periodStart: string;
  periodEnd: string;
  ruleVersion: string;
  /** Compared with the evidence window that ended the day before this one (same rule as the trend chart). */
  trend: DraftTrend;
}

export interface DraftTrend {
  direction: 'UP' | 'DOWN' | 'STABLE' | 'UNKNOWN';
  previousScoreCS: number | null;
}

/** Differences under this many points read as stable (the trend chart uses 0.5). */
export const TREND_STABLE_POINTS = 0.5;

/** ISO yyyy-mm-dd to the Vietnamese dd/mm/yyyy used everywhere in the draft. */
export function formatDayVi(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

export function trendBullet(trend: DraftTrend, current: number | null): string {
  if (trend.direction === 'UNKNOWN' || trend.previousScoreCS === null || current === null) {
    return 'Xu hướng: chưa đủ kỳ trước để so sánh.';
  }
  const before = `${trend.previousScoreCS.toFixed(1)}%`;
  const after = `${current.toFixed(1)}%`;
  if (trend.direction === 'STABLE') return `Xu hướng: ổn định so với kỳ trước (${before} → ${after}).`;
  if (trend.direction === 'UP') return `Xu hướng: tăng so với kỳ trước (${before} → ${after}).`;
  return `Xu hướng: giảm so với kỳ trước (${before} → ${after}).`;
}

/** Direction from two window scores; below the stable band the score is treated as unchanged. */
export function trendFrom(previousScoreCS: number | null, currentScoreCS: number | null): DraftTrend {
  if (previousScoreCS === null || currentScoreCS === null) return { direction: 'UNKNOWN', previousScoreCS };
  const delta = currentScoreCS - previousScoreCS;
  const direction = Math.abs(delta) < TREND_STABLE_POINTS ? 'STABLE' : delta > 0 ? 'UP' : 'DOWN';
  return { direction, previousScoreCS };
}

const LEVEL_TEXT: Record<DraftEvidence['level'], string> = {
  LEVEL_0: 'chưa đủ dữ liệu để kết luận',
  LEVEL_1: 'mức cần luyện thêm (dưới 40%)',
  LEVEL_2: 'đang hình thành (40% đến dưới 60%)',
  LEVEL_3: 'đạt cơ bản (60% đến dưới 85%)',
  LEVEL_4: 'đạt tốt (từ 85%)',
};

export const LEVEL_HINT: Record<DraftEvidence['level'], string> = {
  LEVEL_0: 'Gợi ý: cho bé chơi thêm trong kỳ để có đủ bằng chứng.',
  LEVEL_1:
    'Gợi ý: quan sát các nhiệm vụ bé còn lúng túng và cho chơi lại ở mức dễ hơn.',
  LEVEL_2:
    'Gợi ý: quan sát cách bé đưa ra đáp án ở các nhiệm vụ chưa chắc chắn.',
  LEVEL_3: 'Gợi ý: có thể cho bé thử mức khó hơn một bước.',
  LEVEL_4: 'Gợi ý: có thể giao bài nâng cao cùng chỉ số này.',
};

export const DRAFT_DISCLAIMER =
  'Bản nháp tự động từ số liệu trò chơi, không phải kết luận chuyên môn; giáo viên xem lại và chỉnh trước khi phát hành.';

/** Words that praise strongly; a draft at LEVEL_1 or LEVEL_2 must not use them (FR-3.2 AC-08). */
const STRONG_PRAISE = ['xuất sắc', 'rất giỏi', 'tuyệt vời', 'hoàn hảo', 'giỏi nhất'];

export const OPENER: Record<DraftEvidence['level'], string> = {
  LEVEL_0: 'Bé đã bắt đầu làm quen với hoạt động này.',
  LEVEL_1: 'Bé đã tham gia các hoạt động trong kỳ này.',
  LEVEL_2: 'Bé đã tham gia các hoạt động trong kỳ này và đang tiến bộ dần.',
  LEVEL_3: 'Bé làm khá tốt hoạt động này.',
  LEVEL_4: 'Bé làm tốt hoạt động này.',
};

/** Returns the strong-praise words found in a draft, only when the level is LEVEL_1 or LEVEL_2. */
export function findStrongPraise(text: string, level: DraftEvidence['level']): string[] {
  if (level !== 'LEVEL_1' && level !== 'LEVEL_2') return [];
  const lower = text.toLowerCase();
  return STRONG_PRAISE.filter((word) => lower.includes(word));
}

export interface DraftFields {
  opener: string;
  hint: string;
}

/** The deterministic template fields for a level (used by the mock writer and as the fallback). */
export function templateFields(level: DraftEvidence['level']): DraftFields {
  return { opener: OPENER[level], hint: LEVEL_HINT[level] };
}

/**
 * Output format (FR-3.2 AC-09): one opening sentence, then bullet lines in fixed order:
 * period, evidence, result, hint, optional warning, disclaimer. Numbers always come from the evidence.
 */
export function buildDraftFromFields(evidence: DraftEvidence, fields: DraftFields): string {
  const score =
    evidence.scoreCS === null ? '' : ` (ScoreCS ${evidence.scoreCS.toFixed(1)}%)`;
  const bullets = [
    `Kỳ: ${formatDayVi(evidence.periodStart)} đến ${formatDayVi(evidence.periodEnd)}, ${evidence.criterionLabel}.`,
    `Bằng chứng: ${evidence.evidenceSessionCount} lượt chơi hợp lệ trên ${evidence.evidenceDayCount} ngày, ${evidence.evidenceTaskCount} nhiệm vụ được chấm.`,
    `Kết quả theo quy tắc hệ thống: ${LEVEL_TEXT[evidence.level]}${score}.`,
    trendBullet(evidence.trend, evidence.scoreCS),
    fields.hint,
  ];
  const praise = findStrongPraise(bullets.join(' '), evidence.level);
  if (praise.length > 0) {
    bullets.push(`Cảnh báo: có từ khen mạnh (${praise.join(', ')}) trong khi kết quả chưa đạt mức 3; giáo viên cần xem lại.`);
  }
  bullets.push(DRAFT_DISCLAIMER);
  return `${fields.opener}\n${bullets.map((b) => `- ${b}`).join('\n')}`;
}

export function buildDraftContent(evidence: DraftEvidence): string {
  return buildDraftFromFields(evidence, templateFields(evidence.level));
}
