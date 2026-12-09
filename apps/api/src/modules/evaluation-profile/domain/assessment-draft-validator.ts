import { findStrongPraise, type DraftEvidence } from './assessment-draft-text.js';

/** Fields the model writes. Numbers and levels are never written by the model (system.md 6.5). */
export interface AiDraftFields {
  opener: string;
  hint: string;
}

export type AiDraftCheck =
  | { ok: true }
  | { ok: false; reasons: string[] };

const MAX_FIELD_LENGTH = 300;
const DIGIT = /\d/;

/**
 * Checks model output before it reaches the teacher (FR-3.2 AC-07, AC-08; system.md 6.6).
 * Any failure means the draft is rejected and the teacher writes the note manually.
 */
export function checkAiDraftFields(fields: unknown, evidence: DraftEvidence): AiDraftCheck {
  const reasons: string[] = [];
  if (typeof fields !== 'object' || fields === null) {
    return { ok: false, reasons: ['Đầu ra không phải đối tượng.'] };
  }
  const { opener, hint } = fields as Partial<AiDraftFields>;
  for (const [name, value] of [['opener', opener], ['hint', hint]] as const) {
    if (typeof value !== 'string' || value.trim() === '') {
      reasons.push(`Thiếu trường ${name}.`);
    } else if (value.length > MAX_FIELD_LENGTH) {
      reasons.push(`Trường ${name} quá dài.`);
    } else if (DIGIT.test(value)) {
      // Numbers come from the engine; a model-written number may not match the evidence.
      reasons.push(`Trường ${name} không được chứa số.`);
    }
  }
  if (typeof opener === 'string' && typeof hint === 'string') {
    const praise = findStrongPraise(`${opener} ${hint}`, evidence.level);
    if (praise.length > 0) {
      reasons.push(`Lời khen mạnh (${praise.join(', ')}) không phù hợp với mức ${evidence.level}.`);
    }
  }
  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}
