import type { DraftEvidence } from './assessment-draft-text.js';

export const DRAFT_WRITER = Symbol('DRAFT_WRITER');

/** One writer call: evidence without identifiers, plus the audit context (BR-07). */
export interface DraftWriteInput extends DraftEvidence {
  ageGroup: string;
  userId: string;
  requestId: string;
  attempt: number;
}

/**
 * Writes the two free-text fields (opener, hint). Returns raw, unchecked output: the service validates it.
 */
export interface DraftWriter {
  write(input: DraftWriteInput): Promise<unknown>;
}
