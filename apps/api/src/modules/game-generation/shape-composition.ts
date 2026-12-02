import {
  SHAPE_FIDELITIES,
  SHAPE_OPTION_COUNT,
  SHAPE_QUESTION_MODES,
  SHAPES_BY_MODE,
  shapePickOptionsSchema,
  shapeRecognitionSchema,
  shapeValueSchema,
  voiceInstructionText,
} from '@lumikids/shared';
import type {
  ShapeFidelity,
  ShapeGameMode,
  ShapeQuestion,
  ShapeQuestionMode,
  ShapeRecognitionContent,
  ShapeRecognitionDraft,
  ShapeValue,
} from '@lumikids/shared';
import type { CandidateAsset } from '@lumikids/ai-client';
import { ApiProblem } from '../../common/http/api-problem.js';
import { normalize } from './asset-selection.js';
import { assetAliases as aliases, namedAssetIds } from './named-assets.js';

/** Finds every picture enriched for shapes (the key name is part of the searchable attributes). */
export const SHAPE_SEARCH_TERMS = ['shapefidelity'];
/** Questions when the request names no object and no number. */
export const DEFAULT_SHAPE_QUESTIONS = 6;
const MAX_QUESTIONS = 20;

/** A picture with verified shape metadata. */
export interface ShapePicture {
  asset: CandidateAsset;
  shape: ShapeValue;
  questionMode: ShapeQuestionMode;
  fidelity: ShapeFidelity;
}
export interface ShapePool {
  /** Everyday objects the child looks at; sent to the model. */
  objects: ShapePicture[];
  /** One standard shape/solid picture per shape, used only as an option. */
  standards: Map<ShapeValue, CandidateAsset>;
}

function shapePicture(asset: CandidateAsset): ShapePicture | null {
  const { shape, shapeDimension, shapeFidelity, variant } = asset.attributes;
  const parsed = shapeValueSchema.safeParse(shape);
  if (!parsed.success || variant === 'SHADOW') return null;
  if (!SHAPE_FIDELITIES.includes(shapeFidelity as ShapeFidelity)) return null;
  const questionMode: ShapeQuestionMode = SHAPES_BY_MODE.FLAT_SHAPE.includes(parsed.data)
    ? 'FLAT_SHAPE'
    : 'SOLID_SHAPE';
  // The declared dimension must agree with the shape; anything else is not trusted.
  if (shapeDimension !== (questionMode === 'FLAT_SHAPE' ? '2D' : '3D')) return null;
  return { asset, shape: parsed.data, questionMode, fidelity: shapeFidelity as ShapeFidelity };
}

/** Splits verified pictures into standard shapes (options) and everyday objects (questions). */
export function shapePool(candidates: readonly CandidateAsset[]): ShapePool {
  const standards = new Map<ShapeValue, CandidateAsset>();
  const objects: ShapePicture[] = [];
  for (const asset of [...candidates].sort((a, b) => a.id.localeCompare(b.id))) {
    const picture = shapePicture(asset);
    if (!picture) continue;
    if (asset.attributes.category === 'SHAPE') {
      if (picture.fidelity === 'EXACT' && !standards.has(picture.shape)) standards.set(picture.shape, asset);
    } else objects.push(picture);
  }
  return { objects, standards };
}

// ---------- Reading the request ----------

const words = (text: string) => ` ${normalize(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const FLAT_WORDS = ['hinh phang', '2d', 'hinh tron', 'hinh vuong', 'hinh tam giac', 'hinh chu nhat', 'plane shape', 'flat shape'];
const SOLID_WORDS = ['hinh khoi', '3d', 'khoi cau', 'khoi lap phuong', 'khoi tru', 'khoi hop', 'khoi non', 'solid'];

/** The mode the request states in words, or null when it says neither (the model decides then). */
export function promptShapeMode(prompt: string): ShapeGameMode | null {
  const text = words(prompt);
  const flat = FLAT_WORDS.some((word) => text.includes(` ${word} `));
  const solid = SOLID_WORDS.some((word) => text.includes(` ${word} `));
  return flat && solid ? 'MIXED' : flat ? 'FLAT_SHAPE' : solid ? 'SOLID_SHAPE' : null;
}

/**
 * Objects the request names, by their aliases. The longest name wins where names overlap, so
 * "cửa sổ" means the window, not the door ("cửa"), and "miếng pizza" the slice, not the pizza.
 */
export function namedObjectIds(prompt: string, objects: readonly ShapePicture[]): string[] {
  return namedAssetIds(prompt, objects.map((picture) => picture.asset));
}

// ---------- Wording ----------

/** Words that would name the answer. An object's own name never uses them in an instruction. */
const SHAPE_WORDS = ['tron', 'vuong', 'tam giac', 'chu nhat', 'khoi cau', 'hinh cau', 'lap phuong', 'khoi tru', 'hinh tru', 'khoi hop', 'hinh hop', 'khoi non', 'hinh non', 'circle', 'square', 'triangle', 'rectangle', 'sphere', 'cube', 'cylinder', 'cone', 'prism'];
export function mentionsShape(text: string): boolean {
  const value = words(text);
  return SHAPE_WORDS.some((word) => value.includes(` ${word} `));
}

/** The first Vietnamese-looking alias that does not give the answer away. */
export function safeObjectName(asset: CandidateAsset): string | null {
  return aliases(asset).find((alias) => !mentionsShape(alias)) ?? null;
}

function questionInstruction(picture: ShapePicture, name: string, focus: string | undefined): string {
  const kind = picture.questionMode === 'FLAT_SHAPE' ? 'hình' : 'hình khối';
  const text = focus
    ? `Bé hãy nhìn ${focus} rồi chọn ${kind} giống với phần đó nhé!`
    : picture.fidelity === 'APPROXIMATE'
      ? `Bé hãy chọn ${kind} gần giống với ${name} nhé!`
      : `Bé hãy chọn ${kind} giống với ${name} nhé!`;
  return voiceInstructionText(text);
}

// ---------- Options ----------

/**
 * Shapes a child could reasonably see in a picture that only partly (PART: a sign on a pole, a globe
 * on its stand, a cone on a square base, the front of a box) or roughly (APPROXIMATE: a slice with a
 * curved crust, a soap bar with rounded edges) has its shape. They are never offered for such a
 * picture, so its question keeps one clear answer.
 */
const LOOKALIKES: Record<Exclude<ShapeFidelity, 'EXACT'>, Partial<Record<ShapeValue, readonly ShapeValue[]>>> = {
  PART: {
    TRIANGLE: ['RECTANGLE'],
    SQUARE: ['RECTANGLE'],
    SPHERE: ['CYLINDER'],
    CONE: ['CUBE', 'RECTANGULAR_PRISM'],
  },
  APPROXIMATE: {
    TRIANGLE: ['CIRCLE'],
    SQUARE: ['CIRCLE'],
    RECTANGLE: ['CIRCLE'],
    CUBE: ['SPHERE', 'RECTANGULAR_PRISM'],
    RECTANGULAR_PRISM: ['CYLINDER', 'CUBE'],
  },
};

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * The answer plus distractors from the same group (SHAPE_OPTION_COUNT in all). Null when a clear
 * question cannot be made (unclear picture without enough safe distractors; the question is skipped).
 */
export function shapeOptionShapes(
  picture: ShapePicture,
  available: readonly ShapeValue[],
  random: () => number,
): ShapeValue[] | null {
  const answer = picture.shape;
  if (!available.includes(answer)) return null;
  const banned = picture.fidelity === 'EXACT' ? [] : (LOOKALIKES[picture.fidelity][answer] ?? []);
  const distractors = shuffle(
    available.filter((shape) => shape !== answer && !banned.includes(shape)),
    random,
  );
  if (distractors.length < SHAPE_OPTION_COUNT - 1) return null;
  return shuffle([answer, ...distractors.slice(0, SHAPE_OPTION_COUNT - 1)], random);
}

// ---------- Building the game ----------

export interface ShapeBuildInput {
  prompt: string;
  draft: ShapeRecognitionDraft;
  pool: ShapePool;
  random: () => number;
}
export type ShapeBuildResult =
  | { ok: true; content: ShapeRecognitionContent; warnings: string[]; unavailableRequests: string[] }
  | { ok: false; errors: string[] }
  | { ok: false; insufficient: true };

/**
 * Orders a MIXED list: random, no fixed alternation, and never three questions of one kind in a row
 * when the other kind can still break the run. The larger kind is taken first only when leaving it
 * for later would force such a run.
 */
export function mixQuestions<T extends { questionMode: ShapeQuestionMode }>(items: readonly T[], random: () => number): T[] {
  const left = shuffle(items, random);
  const list: T[] = [];
  const count = (mode: ShapeQuestionMode) => left.filter((item) => item.questionMode === mode).length;
  while (left.length) {
    const [a, b] = [list.at(-1)?.questionMode, list.at(-2)?.questionMode];
    const blocked = a && a === b ? a : null;
    const modes = SHAPE_QUESTION_MODES.filter((mode) => count(mode) > 0 && mode !== blocked);
    let mode: ShapeQuestionMode;
    if (!modes.length) mode = left[0].questionMode;
    else if (modes.length === 1) mode = modes[0];
    else {
      const [major, minor] = [...modes].sort((x, y) => count(y) - count(x));
      // A kind may only run two at a time, so it needs enough of the other kind left to split it.
      mode = count(major) > 2 * count(minor) ? major : left[0].questionMode;
    }
    const index = left.findIndex((item) => item.questionMode === mode);
    list.push(...left.splice(index, 1));
  }
  return list;
}

/**
 * Turns the model's reading of the request into a game. The model chose the mode and objects;
 * everything that decides the answer is built here from metadata. Errors go back to the model as
 * validation codes (one retry); `insufficient` means the library cannot support the request.
 */
export function buildShapeGame(input: ShapeBuildInput): ShapeBuildResult {
  const { draft, pool, random } = input;
  const errors = new Set<string>();
  const byId = new Map(pool.objects.map((picture) => [picture.asset.id, picture]));
  const focusOf = new Map((draft.objectFocus ?? []).map((entry) => [entry.objectAssetId, entry.text.trim()]));
  const named = namedObjectIds(input.prompt, pool.objects);
  const stated = promptShapeMode(input.prompt);
  if (stated && draft.mode !== stated) errors.add('SHAPE_MODE_MISMATCH');
  if (new Set(draft.objectAssetIds).size !== draft.objectAssetIds.length) errors.add('SHAPE_DUPLICATE_OBJECT');
  if (draft.objectAssetIds.some((id) => !byId.has(id))) errors.add('SHAPE_UNKNOWN_OBJECT');
  if (named.some((id) => !draft.objectAssetIds.includes(id))) errors.add('SHAPE_REQUESTED_OBJECT_MISSING');
  const chosen = draft.objectAssetIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  // Pictures that only partly or roughly have the shape are used only when asked for by name.
  if (chosen.some((p) => p.fidelity !== 'EXACT' && !named.includes(p.asset.id))) errors.add('SHAPE_UNCLEAR_OBJECT_NOT_REQUESTED');
  for (const picture of chosen.filter((p) => p.fidelity === 'PART')) {
    const focus = focusOf.get(picture.asset.id);
    if (!focus || mentionsShape(focus)) errors.add('SHAPE_FOCUS_INVALID');
  }
  if (errors.size) return { ok: false, errors: [...errors] };

  const mode = draft.mode;
  const warnings = new Set<string>();
  const fits = (picture: ShapePicture) => mode === 'MIXED' || picture.questionMode === mode;
  const standards = (questionMode: ShapeQuestionMode) =>
    SHAPES_BY_MODE[questionMode].filter((shape) => pool.standards.has(shape));
  const usable = (picture: ShapePicture) =>
    fits(picture) &&
    safeObjectName(picture.asset) !== null &&
    shapeOptionShapes(picture, standards(picture.questionMode), () => 0) !== null;

  // Objects named in the request come first, in the model's order; requested ones that cannot be
  // asked (other kind than the stated mode, no clear options) are dropped and
  // never replaced by another object.
  const requested = chosen.filter((p) => named.includes(p.asset.id));
  const asked = requested.filter(usable);
  if (asked.length < requested.length) warnings.add('SHAPE_OBJECTS_SKIPPED');
  const target = Math.min(
    MAX_QUESTIONS,
    named.length
      ? Math.max(asked.length, draft.requestedQuestionCount ?? 0)
      : (draft.requestedQuestionCount ?? DEFAULT_SHAPE_QUESTIONS),
  );
  // Fill: the model's other picks, then the library (clear pictures only), balanced for MIXED.
  const extras = [
    ...chosen.filter((p) => !named.includes(p.asset.id)),
    ...shuffle(pool.objects.filter((p) => !draft.objectAssetIds.includes(p.asset.id)), random),
  ].filter((p) => p.fidelity === 'EXACT' && usable(p));
  const list = [...asked];
  const add = (picture: ShapePicture | undefined) => {
    if (picture && !list.includes(picture)) list.push(picture);
  };
  while (list.length < target) {
    const before = list.length;
    const flat = list.filter((p) => p.questionMode === 'FLAT_SHAPE').length;
    const wanted: ShapeQuestionMode | null = mode === 'MIXED' ? (flat * 2 <= list.length ? 'FLAT_SHAPE' : 'SOLID_SHAPE') : null;
    add(extras.find((p) => !list.includes(p) && (!wanted || p.questionMode === wanted)) ?? extras.find((p) => !list.includes(p)));
    if (list.length === before) break;
  }
  // A MIXED game of two or more questions asks both kinds, even if the request named only one.
  if (mode === 'MIXED' && list.length >= 1 && new Set(list.map((p) => p.questionMode)).size < 2) {
    const other = extras.find((p) => p.questionMode !== list[0].questionMode);
    if (other) {
      list.push(other);
      warnings.add('SHAPE_MIXED_COMPLETED');
    }
  }
  if (!list.length || (mode === 'MIXED' && list.length >= 2 && new Set(list.map((p) => p.questionMode)).size < 2))
    return { ok: false, insufficient: true };

  const ordered = mode === 'MIXED' ? mixQuestions(list, random) : list;
  const questions: ShapeQuestion[] = ordered.map((picture, index) => {
    const id = `q${index + 1}`;
    const shapes = shapeOptionShapes(picture, standards(picture.questionMode), random)!;
    const options = shapes.map((shape, optionIndex) => ({
      id: `${id}-o${optionIndex + 1}`,
      shape,
      assetId: pool.standards.get(shape)!.id,
    }));
    const focus = picture.fidelity === 'PART' ? focusOf.get(picture.asset.id) : undefined;
    return {
      id,
      questionMode: picture.questionMode,
      objectAssetId: picture.asset.id,
      ...(focus ? { focus } : {}),
      options,
      correctOptionId: options.find((option) => option.shape === picture.shape)!.id,
      instruction: questionInstruction(picture, safeObjectName(picture.asset)!, focus),
    };
  });
  const content = shapeRecognitionSchema.parse({
    schemaVersion: 1,
    gameType: 'SHAPE_RECOGNITION',
    instruction: voiceInstructionText('Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!'),
    instructions: 'Nhận biết hình phẳng và hình khối qua đồ vật quen thuộc.',
    mode,
    questions,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
  const unavailableRequests = [...new Set(draft.unavailableRequests.map((name) => name.trim()).filter(Boolean))];
  if (unavailableRequests.length) warnings.add('SHAPE_OBJECTS_UNAVAILABLE');
  return { ok: true, content, warnings: [...warnings], unavailableRequests };
}

/**
 * Final check against the current metadata: every object still has the shape of its answer and
 * every option picture is still the standard picture of its shape. Codes on mismatch.
 */
export function checkShapeContent(content: ShapeRecognitionContent, pool: ShapePool): string[] {
  const byId = new Map(pool.objects.map((picture) => [picture.asset.id, picture]));
  const errors = new Set<string>();
  for (const question of content.questions) {
    const picture = byId.get(question.objectAssetId);
    const answer = question.options.find((option) => option.id === question.correctOptionId);
    if (!picture || picture.questionMode !== question.questionMode || answer?.shape !== picture.shape)
      errors.add('SHAPE_ANSWER_CHANGED');
    if (question.options.some((option) => pool.standards.get(option.shape)?.id !== option.assetId))
      errors.add('SHAPE_OPTION_CHANGED');
  }
  return [...errors];
}

/** Safe Vietnamese focus phrases for PART-fidelity objects (never naming the shape). */
const DEFAULT_PART_FOCUS: Readonly<Record<string, string>> = {
  ROAD_SIGN: 'mặt biển báo',
  GLOBE: 'phần quả địa cầu bên trên',
  GIFT_BOX: 'mặt trước hộp quà',
  TRAFFIC_CONE: 'phần thân cọc tiêu',
};

function defaultPartFocus(picture: ShapePicture): string {
  const custom = DEFAULT_PART_FOCUS[picture.asset.objectType.toUpperCase()];
  if (custom && !mentionsShape(custom)) return custom;
  return 'phần chính của đồ vật';
}

/** Every verified object in the pool that can form a clear 3-option question right now. */
export function usableShapeObjects(pool: ShapePool): ShapePicture[] {
  const standards = (questionMode: ShapeQuestionMode) =>
    SHAPES_BY_MODE[questionMode].filter((shape) => pool.standards.has(shape));
  return pool.objects.filter(
    (picture) =>
      safeObjectName(picture.asset) !== null &&
      shapeOptionShapes(picture, standards(picture.questionMode), () => 0) !== null,
  );
}

/**
 * Chỉ số 45 (Nhận biết hình) without a model call: the adult chooses mode (FLAT_SHAPE, SOLID_SHAPE,
 * or MIXED) and 1–20 verified everyday objects. Options and answers come from asset metadata.
 */
export function composeShapePickGame(input: {
  options: unknown;
  pool: ShapePool;
  random: () => number;
}): ShapeRecognitionContent {
  const parsed = shapePickOptionsSchema.safeParse(input.options);
  if (!parsed.success) throw new ApiProblem('SHAPE_PICK_INVALID');
  const { mode, objectAssetIds } = parsed.data;
  const usable = usableShapeObjects(input.pool);
  const byId = new Map(usable.map((picture) => [picture.asset.id, picture]));

  const list = objectAssetIds.map((id) => {
    const picture = byId.get(id);
    if (!picture) throw new ApiProblem('SHAPE_PICK_INVALID');
    if (mode !== 'MIXED' && picture.questionMode !== mode)
      throw new ApiProblem('SHAPE_PICK_INVALID');
    return picture;
  });

  if (mode === 'MIXED' && list.length >= 2 && new Set(list.map((p) => p.questionMode)).size < 2)
    throw new ApiProblem('SHAPE_PICK_INVALID');

  const standards = (questionMode: ShapeQuestionMode) =>
    SHAPES_BY_MODE[questionMode].filter((shape) => input.pool.standards.has(shape));
  const ordered = mode === 'MIXED' ? mixQuestions(list, input.random) : list;
  const questions: ShapeQuestion[] = ordered.map((picture, index) => {
    const id = `q${index + 1}`;
    const shapes = shapeOptionShapes(picture, standards(picture.questionMode), input.random);
    if (!shapes) throw new ApiProblem('SHAPE_ASSETS_INSUFFICIENT');
    const options = shapes.map((shape, optionIndex) => ({
      id: `${id}-o${optionIndex + 1}`,
      shape,
      assetId: input.pool.standards.get(shape)!.id,
    }));
    const focus = picture.fidelity === 'PART' ? defaultPartFocus(picture) : undefined;
    return {
      id,
      questionMode: picture.questionMode,
      objectAssetId: picture.asset.id,
      ...(focus ? { focus } : {}),
      options,
      correctOptionId: options.find((option) => option.shape === picture.shape)!.id,
      instruction: questionInstruction(picture, safeObjectName(picture.asset)!, focus),
    };
  });

  return shapeRecognitionSchema.parse({
    schemaVersion: 1,
    gameType: 'SHAPE_RECOGNITION',
    instruction: voiceInstructionText('Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!'),
    instructions: 'Nhận biết hình phẳng và hình khối qua đồ vật quen thuộc.',
    mode,
    questions,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
}
