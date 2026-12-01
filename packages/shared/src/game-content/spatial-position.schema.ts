import { z } from "zod";
import { baseContentShape, gameAssetIdSchema, gameElementIdSchema } from "./common.js";

export const SPATIAL_ZONES = ["TOP", "BOTTOM", "LEFT", "RIGHT", "FRONT", "BEHIND", "INSIDE"] as const;
export const spatialZoneSchema = z.enum(SPATIAL_ZONES);
export type SpatialZoneId = z.infer<typeof spatialZoneSchema>;
export const SPATIAL_MAX_QUESTIONS = 5;
/**
 * Pictures a child can place around the box: animals, fruit and everyday items (normal pictures,
 * not shadows). The content keeps the `animal` field name for the placed picture (schema v1).
 */
export const SPATIAL_OBJECT_CATEGORIES = ["ANIMAL", "FRUIT", "OBJECT", "SCHOOL_SUPPLY", "TOY", "HOUSEHOLD", "KITCHENWARE"] as const;
export type SpatialObjectCategory = (typeof SPATIAL_OBJECT_CATEGORIES)[number];
/** How the authoring form groups them. */
export const SPATIAL_OBJECT_GROUPS: Record<SpatialObjectCategory, "Con vật" | "Hoa quả" | "Đồ vật"> = {
  ANIMAL: "Con vật", FRUIT: "Hoa quả", OBJECT: "Đồ vật", SCHOOL_SUPPLY: "Đồ vật", TOY: "Đồ vật", HOUSEHOLD: "Đồ vật", KITCHENWARE: "Đồ vật",
};
export function isSpatialObjectCategory(value: unknown): value is SpatialObjectCategory {
  return typeof value === "string" && (SPATIAL_OBJECT_CATEGORIES as readonly string[]).includes(value);
}
export const SPATIAL_LABELS: Record<SpatialZoneId, string> = {
  TOP: "phía trên", BOTTOM: "phía dưới", LEFT: "bên trái", RIGHT: "bên phải",
  FRONT: "phía trước", BEHIND: "phía sau", INSIDE: "bên trong",
};
const coordinate = z.number().finite().min(0).max(1);
export const spatialPointSchema = z.strictObject({ x: coordinate, y: coordinate });
export const spatialBoundsSchema = z.strictObject({ left: coordinate, top: coordinate, right: coordinate, bottom: coordinate })
  .refine((bounds) => bounds.right > bounds.left && bounds.bottom > bounds.top);
const boxSchema = z.strictObject({ assetId: gameAssetIdSchema, bounds: spatialBoundsSchema });
export const spatialQuestionSpecSchema = z.strictObject({ animalAssetId: gameAssetIdSchema, zoneId: spatialZoneSchema });
export const spatialOptionsSchema = z.strictObject({ questions: z.array(spatialQuestionSpecSchema).min(1).max(SPATIAL_MAX_QUESTIONS) });
export type SpatialQuestionSpec = z.infer<typeof spatialQuestionSpecSchema>;
export const spatialPositionStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal("SPATIAL_POSITION"),
  boxes: z.strictObject({
    OPEN: boxSchema.extend({ frontPolygon: z.array(spatialPointSchema).min(3).max(40) }),
    CLOSED: boxSchema,
  }),
  questions: z.array(z.strictObject({
    id: gameElementIdSchema,
    animal: z.strictObject({ assetId: gameAssetIdSchema, label: z.string().trim().min(1).max(200) }),
    zoneId: spatialZoneSchema,
    instruction: z.string().trim().min(1).max(500),
  })).min(1).max(SPATIAL_MAX_QUESTIONS),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});
export const spatialPositionSchema = spatialPositionStructureSchema.superRefine((content, context) => {
  if (new Set(content.questions.map((question) => question.id)).size !== content.questions.length)
    context.addIssue({ code: "custom", path: ["questions"], message: "Question ids must be unique." });
  if (content.boxes.OPEN.assetId === content.boxes.CLOSED.assetId)
    context.addIssue({ code: "custom", path: ["boxes"], message: "Open and closed boxes must be different assets." });
});
export type SpatialPositionContent = z.infer<typeof spatialPositionSchema>;
