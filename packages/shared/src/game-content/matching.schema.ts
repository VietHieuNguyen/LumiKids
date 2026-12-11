import { z } from "zod";
import { gameDifficultySchema } from "./authoring.js";
import {
  assetItemSchema,
  baseContentShape,
  checkUniqueElementIds,
  gameAssetIdSchema,
  gameElementIdSchema,
} from "./common.js";

export const MATCHING_MIN_PAIRS = 2;
export const MATCHING_MAX_PAIRS = 10;

/**
 * MATCHING built without a model: the adult picks 2–10 library items that each have a unique
 * shadow asset in the library; the server pairs each item automatically with its shadow.
 */
export const matchingPickOptionsSchema = z
  .strictObject({
    sourceAssetIds: z
      .array(gameAssetIdSchema)
      .min(MATCHING_MIN_PAIRS)
      .max(MATCHING_MAX_PAIRS),
  })
  .refine((v) => new Set(v.sourceAssetIds).size === v.sourceAssetIds.length, {
    message: "Each selected item must be unique.",
    path: ["sourceAssetIds"],
  });
export type MatchingPickOptions = z.infer<typeof matchingPickOptionsSchema>;

export const matchingPairSchema = z.strictObject({
  sourceId: gameElementIdSchema,
  targetId: gameElementIdSchema,
});
export type MatchingPair = z.infer<typeof matchingPairSchema>;

export const matchingContentStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal("MATCHING"),
  sourceItems: z.array(assetItemSchema).min(1).max(20),
  targetItems: z.array(assetItemSchema).min(1).max(20),
  pairs: z.array(matchingPairSchema).min(1).max(20),
  completionRule: z.literal("ALL_PAIRS_CORRECT"),
});

interface PairedContent {
  sourceItems: readonly { id: string }[];
  targetItems: readonly { id: string }[];
  pairs: readonly MatchingPair[];
}

/** Every source and every target belongs to exactly one pair. */
function checkPairs(content: PairedContent, context: z.RefinementCtx): void {
  const issue = (path: (string | number)[], message: string) =>
    context.addIssue({ code: "custom", path, message });
  checkUniqueElementIds(
    [
      { key: "sourceItems", items: content.sourceItems },
      { key: "targetItems", items: content.targetItems },
    ],
    context,
  );
  const sourceIds = new Set(content.sourceItems.map((item) => item.id));
  const targetIds = new Set(content.targetItems.map((item) => item.id));
  const pairedSources = new Set<string>();
  const pairedTargets = new Set<string>();
  content.pairs.forEach((pair, index) => {
    if (!sourceIds.has(pair.sourceId))
      issue(["pairs", index, "sourceId"], "Matching source does not exist.");
    if (!targetIds.has(pair.targetId))
      issue(["pairs", index, "targetId"], "Matching target does not exist.");
    if (pairedSources.has(pair.sourceId))
      issue(["pairs", index, "sourceId"], "Each source must have exactly one correct target.");
    if (pairedTargets.has(pair.targetId))
      issue(["pairs", index, "targetId"], "Each target must belong to exactly one correct pair.");
    pairedSources.add(pair.sourceId);
    pairedTargets.add(pair.targetId);
  });
  content.sourceItems.forEach((item) => {
    if (!pairedSources.has(item.id)) issue(["pairs"], `Source ${item.id} is missing a correct pair.`);
  });
  content.targetItems.forEach((item) => {
    if (!pairedTargets.has(item.id)) issue(["pairs"], `Target ${item.id} is missing a correct pair.`);
  });
}

export const matchingContentSchema =
  matchingContentStructureSchema.superRefine(checkPairs);

/** Colours of the "join two equal colours" game, easiest to tell apart first. */
export const MATCHING_COLORS = [
  { color: "RED", label: "đỏ" },
  { color: "YELLOW", label: "vàng" },
  { color: "BLUE", label: "xanh dương" },
  { color: "GREEN", label: "xanh lá" },
  { color: "ORANGE", label: "cam" },
  { color: "PURPLE", label: "tím" },
  { color: "PINK", label: "hồng" },
  { color: "BROWN", label: "nâu" },
  { color: "BLACK", label: "đen" },
] as const;
export const matchingColorSchema = z.enum(MATCHING_COLORS.map((entry) => entry.color));
export type MatchingColor = z.infer<typeof matchingColorSchema>;

/** The number of colours a child joins is set by the age group, not by the adult. */
export const MATCHING_COLOR_COUNT_BY_AGE = { AGE_3_4: 5, AGE_4_5: 7, AGE_5_6: 9 } as const;
export type MatchingColorAgeGroupId = keyof typeof MATCHING_COLOR_COUNT_BY_AGE;
/** Rows and columns of the board the lines are drawn on. */
export const MATCHING_COLOR_GRID_BY_AGE = { AGE_3_4: 5, AGE_4_5: 6, AGE_5_6: 7 } as const satisfies Record<MatchingColorAgeGroupId, number>;
const COLOR_AGE_GROUPS = Object.keys(MATCHING_COLOR_COUNT_BY_AGE) as MatchingColorAgeGroupId[];

/** MATCHING by colour: no library picture, the server builds the pairs from the age group. */
export const matchingColorOptionsSchema = z.strictObject({
  colorAgeGroupId: z.enum(COLOR_AGE_GROUPS),
  /** How much planning the board needs; the colours and the board size follow the age group alone. */
  difficulty: gameDifficultySchema,
});
export type MatchingColorOptions = z.infer<typeof matchingColorOptionsSchema>;
export const matchingOptionsSchema = z.union([matchingPickOptionsSchema, matchingColorOptionsSchema]);
export type MatchingOptions = z.infer<typeof matchingOptionsSchema>;

/** Cells are numbered row by row from the top left: cell = row * gridSize + column. */
const LARGEST_GRID = Math.max(...Object.values(MATCHING_COLOR_GRID_BY_AGE));
const cellSchema = z.number().int().min(0).max(LARGEST_GRID ** 2 - 1);
export const matchingPathSchema = z.array(cellSchema).min(2).max(LARGEST_GRID ** 2);
const colorItemSchema = z.strictObject({ id: gameElementIdSchema, color: matchingColorSchema, cell: cellSchema });

/** A line goes from cell to neighbouring cell (never diagonally) and never through a cell twice. */
export function isMatchingPath(path: readonly number[], gridSize: number): boolean {
  return (
    path.length >= 2 &&
    new Set(path).size === path.length &&
    path.every((cell, index) => {
      if (!Number.isInteger(cell) || cell < 0 || cell >= gridSize * gridSize) return false;
      return index === 0 || areNeighbourCells(path[index - 1], cell, gridSize);
    })
  );
}

export function areNeighbourCells(a: number, b: number, gridSize: number): boolean {
  const rows = Math.abs(Math.floor(a / gridSize) - Math.floor(b / gridSize));
  const columns = Math.abs((a % gridSize) - (b % gridSize));
  return rows + columns === 1;
}

/**
 * Version 2, "Nối cùng màu": coloured balls on a square board, joined by lines that may not cross.
 * The runtime draws it, so there is no assetId. Each pair carries one line of a full solution, which
 * proves the board can be solved and is what a hint shows; any other line that fits is accepted too.
 */
export const matchingColorContentStructureSchema = z.strictObject({
  ...baseContentShape,
  schemaVersion: z.literal(2),
  gameType: z.literal("MATCHING"),
  relation: z.literal("COLOR"),
  /** The level the board was drawn for; saving requires the same one. Absent on boards made before levels. */
  difficulty: gameDifficultySchema.optional(),
  gridSize: z.number().int().min(2).max(LARGEST_GRID),
  sourceItems: z.array(colorItemSchema).min(1).max(MATCHING_COLORS.length),
  targetItems: z.array(colorItemSchema).min(1).max(MATCHING_COLORS.length),
  pairs: z.array(matchingPairSchema.extend({ path: matchingPathSchema })).min(1).max(MATCHING_COLORS.length),
  completionRule: z.literal("ALL_PAIRS_CORRECT"),
});

export const matchingColorContentSchema = matchingColorContentStructureSchema.superRefine(
  (content, context) => {
    checkPairs(content, context);
    if (!COLOR_AGE_GROUPS.some((age) =>
      MATCHING_COLOR_COUNT_BY_AGE[age] === content.sourceItems.length && MATCHING_COLOR_GRID_BY_AGE[age] === content.gridSize))
      context.addIssue({ code: "custom", path: ["sourceItems"], message: "The number of colours and the board must match an age group." });
    for (const key of ["sourceItems", "targetItems"] as const)
      if (new Set(content[key].map((item) => item.color)).size !== content[key].length)
        context.addIssue({ code: "custom", path: [key], message: "Each colour appears once on each side." });
    const items = [...content.sourceItems, ...content.targetItems];
    const colors = new Map(items.map((item) => [item.id, item.color]));
    const cells = new Map(items.map((item) => [item.id, item.cell]));
    if (new Set(cells.values()).size !== items.length)
      context.addIssue({ code: "custom", path: ["sourceItems"], message: "Each ball has its own cell." });
    const solution = content.pairs.flatMap((pair) => pair.path);
    if (new Set(solution).size !== solution.length)
      context.addIssue({ code: "custom", path: ["pairs"], message: "The lines of the solution may not cross." });
    content.pairs.forEach((pair, index) => {
      if (colors.get(pair.sourceId) !== colors.get(pair.targetId))
        context.addIssue({ code: "custom", path: ["pairs", index], message: "A pair joins two equal colours." });
      if (
        !isMatchingPath(pair.path, content.gridSize) ||
        pair.path[0] !== cells.get(pair.sourceId) ||
        pair.path.at(-1) !== cells.get(pair.targetId)
      )
        context.addIssue({ code: "custom", path: ["pairs", index, "path"], message: "The line must lead from one ball of the pair to the other." });
    });
  },
);

export type MatchingPictureContent = z.infer<typeof matchingContentSchema>;
export type MatchingColorContent = z.infer<typeof matchingColorContentSchema>;
export type MatchingContent = MatchingPictureContent | MatchingColorContent;

/** What a cover needs to draw a colour board: the balls, never the lines of the solution. */
export const matchingColorCoverSchema = z.object({
  gridSize: z.number().int().min(2).max(LARGEST_GRID),
  balls: z.array(z.object({ color: matchingColorSchema, cell: cellSchema })),
});
export type MatchingColorCover = z.infer<typeof matchingColorCoverSchema>;
/** The cover of a colour game; undefined for every other game (those show library pictures). */
export function matchingColorCover(content: { gameType: string; schemaVersion: number }): MatchingColorCover | undefined {
  const parsed = matchingColorContentSchema.safeParse(content);
  if (!parsed.success) return undefined;
  const { gridSize, sourceItems, targetItems } = parsed.data;
  return { gridSize, balls: [...sourceItems, ...targetItems].map(({ color, cell }) => ({ color, cell })) };
}

/** The only age group a colour game is for; null for every other game. */
export function matchingColorAgeGroupId(content: {
  gameType: string;
  schemaVersion: number;
}): MatchingColorAgeGroupId | null {
  const parsed = matchingColorContentSchema.safeParse(content);
  if (!parsed.success) return null;
  return COLOR_AGE_GROUPS.find((age) => MATCHING_COLOR_COUNT_BY_AGE[age] === parsed.data.sourceItems.length) ?? null;
}
