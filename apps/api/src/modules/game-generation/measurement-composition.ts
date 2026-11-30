import {
  MEASUREMENT_MAX,
  MEASUREMENT_MIN,
  MEASUREMENT_OPTION_COUNT,
  MEASUREMENT_RANGE,
  MEASUREMENT_STAGE_KINDS,
  measurementContentSchema,
  voiceInstructionText,
} from '@lumikids/shared';
import type {
  GameDifficulty,
  MeasurementAssetRole,
  MeasurementContent,
  MeasurementStage,
  MeasurementStageKind,
} from '@lumikids/shared';
import type { CandidateAsset, MeasurementOptions } from '@lumikids/ai-client';
import { ApiProblem } from '../../common/http/api-problem.js';

/** Search terms that find pictures by their declared measurement role (attributes are searchable). */
export const MEASUREMENT_ROLE_TERMS = [
  'measure_horizontal',
  'measure_vertical',
  'capacity_container',
  'capacity_cup',
  'measurement_unit',
];

const STAGE_ROLE: Record<Exclude<MeasurementStageKind, 'CAPACITY'>, MeasurementAssetRole> = {
  HORIZONTAL_LENGTH: 'MEASURE_HORIZONTAL',
  VERTICAL_HEIGHT: 'MEASURE_VERTICAL',
};

/** Deterministic pseudo-random numbers from a hex seed (mulberry32), so a request is reproducible. */
export function seededRandom(seed: string): () => number {
  let state = Number.parseInt(seed.slice(0, 8), 16) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roles(asset: CandidateAsset): string[] {
  const value = asset.attributes.measurementRoles;
  return Array.isArray(value) ? value : [];
}

function withRole(candidates: readonly CandidateAsset[], role: MeasurementAssetRole) {
  // Silhouettes never measure; ids order keeps the choice stable before the seeded pick.
  return candidates
    .filter((asset) => roles(asset).includes(role) && asset.attributes.variant !== 'SHADOW')
    .sort((a, b) => a.id.localeCompare(b.id));
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/** The pictures an adult may choose for each stage: the measured object, or the container. */
export type MeasurementChoices = Record<MeasurementStageKind, CandidateAsset[]>;

/**
 * Groups usable pictures by stage with the same rules the composer applies. A stage whose shared
 * pieces are missing (the unit block for every stage, the cup for capacity) gets an empty list, so
 * an empty list always means "this stage cannot be created now".
 */
export function measurementChoices(candidates: readonly CandidateAsset[]): MeasurementChoices {
  const hasUnit = withRole(candidates, 'MEASUREMENT_UNIT').length > 0;
  const hasCup = withRole(candidates, 'CAPACITY_CUP').length > 0;
  return {
    HORIZONTAL_LENGTH: hasUnit ? withRole(candidates, 'MEASURE_HORIZONTAL') : [],
    VERTICAL_HEIGHT: hasUnit ? withRole(candidates, 'MEASURE_VERTICAL') : [],
    CAPACITY: hasUnit && hasCup ? withRole(candidates, 'CAPACITY_CONTAINER') : [],
  };
}

/** The adult's picture when given (it must be one of the stage's choices), otherwise a seeded pick. */
function choose(
  choices: readonly CandidateAsset[],
  chosenId: string | undefined,
  random: () => number,
): CandidateAsset {
  if (!choices.length) throw new ApiProblem('MEASUREMENT_ASSETS_INSUFFICIENT');
  if (chosenId === undefined) return pick(choices, random);
  const chosen = choices.find((asset) => asset.id === chosenId);
  if (!chosen) throw new ApiProblem('MEASUREMENT_ASSET_NOT_ALLOWED');
  return chosen;
}

/** The answer plus nearby distractors in 1–10, ascending, all distinct. */
export function measurementOptions(answer: number, random: () => number): number[] {
  const nearby = [-2, -1, 1, 2]
    .map((offset) => answer + offset)
    .filter((value) => value >= MEASUREMENT_MIN && value <= MEASUREMENT_MAX);
  const distractors: number[] = [];
  while (distractors.length < MEASUREMENT_OPTION_COUNT - 1 && nearby.length) {
    const [value] = nearby.splice(Math.floor(random() * nearby.length), 1);
    distractors.push(value);
  }
  return [answer, ...distractors].sort((a, b) => a - b);
}

function amount(difficulty: GameDifficulty, random: () => number): number {
  const { min, max } = MEASUREMENT_RANGE[difficulty];
  return min + Math.floor(random() * (max - min + 1));
}

const label = (asset: CandidateAsset) => asset.name.trim().toLowerCase().slice(0, 120);

/** Fixed, answer-free wording; numbers never appear, so nothing is given away. */
function instruction(kind: MeasurementStageKind, name: string): string {
  const text =
    kind === 'HORIZONTAL_LENGTH'
      ? `Bé hãy kéo các khối vuông xếp từ trái sang phải để đo chiều dài ${name} nhé! Đo xong, bé chọn số khối vuông.`
      : kind === 'VERTICAL_HEIGHT'
        ? `Bé hãy xếp các khối vuông từ dưới lên trên để đo chiều cao ${name} nhé! Đo xong, bé chọn số khối vuông.`
        : `Bé hãy dùng cốc rót nước vào ${name} cho đến khi đầy, rồi chọn số cốc đã dùng nhé!`;
  return voiceInstructionText(text);
}

/**
 * Builds a NON_STANDARD_MEASUREMENT game from the adult's stages, difficulty and optional chosen
 * pictures, using only pictures that declare the needed `measurementRoles`. No model is called; the amounts, options and wording are
 * generated here and the result is validated against the shared schema.
 */
export function composeMeasurement(
  options: MeasurementOptions,
  candidates: readonly CandidateAsset[],
  random: () => number,
): MeasurementContent {
  const unit = withRole(candidates, 'MEASUREMENT_UNIT')[0];
  if (!unit) throw new ApiProblem('MEASUREMENT_ASSETS_INSUFFICIENT');
  const kinds = MEASUREMENT_STAGE_KINDS.filter((kind) => options.stages.includes(kind));
  const stages: MeasurementStage[] = kinds.map((kind, index) => {
    const id = `stage-${index + 1}`;
    if (kind === 'CAPACITY') {
      const cup = withRole(candidates, 'CAPACITY_CUP')[0];
      if (!cup) throw new ApiProblem('MEASUREMENT_ASSETS_INSUFFICIENT');
      const jar = choose(withRole(candidates, 'CAPACITY_CONTAINER'), options.stageAssets?.CAPACITY, random);
      const capacityCups = amount(options.difficulty, random);
      return {
        id,
        kind,
        instruction: instruction(kind, label(jar)),
        label: jar.name.slice(0, 120),
        containerAssetId: jar.id,
        cupAssetId: cup.id,
        capacityCups,
        options: measurementOptions(capacityCups, random),
      };
    }
    const object = choose(withRole(candidates, STAGE_ROLE[kind]), options.stageAssets?.[kind], random);
    const units = amount(options.difficulty, random);
    return {
      id,
      kind,
      instruction: instruction(kind, label(object)),
      label: object.name.slice(0, 120),
      objectAssetId: object.id,
      units,
      options: measurementOptions(units, random),
    };
  });
  return measurementContentSchema.parse({
    schemaVersion: 1,
    gameType: 'NON_STANDARD_MEASUREMENT',
    instruction: voiceInstructionText(
      'Bé hãy dùng khối vuông hoặc cốc nước để đo rồi chọn kết quả nhé!',
    ),
    instructions: 'Đo độ dài, chiều cao và dung tích bằng đơn vị đo ước lệ.',
    difficulty: options.difficulty,
    unitAssetId: unit.id,
    stages,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
}
