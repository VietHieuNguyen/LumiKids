import { adaptiveRules as rules, type AdaptiveDifficulty } from './adaptive-rules.js';
import { difficultyLabels } from './adaptive-state.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** An active version of the activity that fits the child's age on the opening day. */
export interface AllocationCandidate {
  versionId: string;
  name: string;
  difficulty: AdaptiveDifficulty;
  versionNumber: number;
  creatorName: string;
  /** Last time this child started it (any context the viewer may see), null if never. */
  lastPlayedAt: Date | null;
}

export interface AllocationPick {
  version: AllocationCandidate | null;
  reason: string;
}

/**
 * Picks the version one child plays for one activity: only a version at the ADAPT-1 target
 * difficulty. Without one the system picks nothing; the adult may choose another version of the
 * activity or leave the child out, so a child is never moved to another level by a gap in the library.
 * Among equals: not played within the fresh window first, then the newest version, then the id
 * (stable). `initial` marks a target with no evidence yet.
 */
export function allocateVersion(
  target: AdaptiveDifficulty,
  candidates: readonly AllocationCandidate[],
  now: Date,
  initial = false,
): AllocationPick {
  const freshBefore = now.getTime() - rules.freshDays * MILLISECONDS_PER_DAY;
  const recent = (candidate: AllocationCandidate) =>
    candidate.lastPlayedAt !== null && candidate.lastPlayedAt.getTime() >= freshBefore;
  const best = (difficulty: AdaptiveDifficulty) =>
    candidates
      .filter((candidate) => candidate.difficulty === difficulty)
      .sort(
        (a, b) =>
          Number(recent(a)) - Number(recent(b)) ||
          b.versionNumber - a.versionNumber ||
          a.versionId.localeCompare(b.versionId),
      )[0] ?? null;
  const prefix = initial ? 'Chưa đủ dữ liệu, bắt đầu ở mức Dễ. ' : '';
  const label = difficultyLabels[target];
  const exact = best(target);
  if (exact) return { version: exact, reason: `${prefix}Độ khó mục tiêu: ${label}.` };
  return {
    version: null,
    reason: `${prefix}Chưa có phiên bản ${label} hợp tuổi của trẻ; người lớn chọn bản khác hoặc không giao.`,
  };
}
