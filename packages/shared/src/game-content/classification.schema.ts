import { z } from "zod";
import {
  assetItemSchema,
  baseContentShape,
  checkUniqueElementIds,
  gameAssetIdSchema,
  gameElementIdSchema,
} from "./common.js";

export const classificationItemSchema = assetItemSchema.extend({
  correctGroupId: gameElementIdSchema,
});
export type ClassificationItem = z.infer<typeof classificationItemSchema>;
export const classificationGroupSchema = z.strictObject({
  id: gameElementIdSchema,
  label: z.string().trim().min(1).max(120),
  assetId: gameAssetIdSchema.optional(),
});
export type ClassificationGroup = z.infer<typeof classificationGroupSchema>;

export const classificationContentStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal("CLASSIFICATION"),
  items: z.array(classificationItemSchema).min(1).max(50),
  groups: z.array(classificationGroupSchema).min(2).max(10),
  completionRule: z.literal("ALL_ITEMS_CLASSIFIED_CORRECTLY"),
});

export const classificationContentSchema =
  classificationContentStructureSchema.superRefine((content, context) => {
    checkUniqueElementIds(
      [
        { key: "items", items: content.items },
        { key: "groups", items: content.groups },
      ],
      context,
    );
    const groupIds = new Set(content.groups.map((group) => group.id));
    content.items.forEach((item, index) => {
      if (!groupIds.has(item.correctGroupId))
        context.addIssue({
          code: "custom",
          path: ["items", index, "correctGroupId"],
          message: "The correct group does not exist.",
        });
    });
  });

export const classificationItemV2Schema = assetItemSchema.extend({
  correctGroupIds: z.array(gameElementIdSchema).min(1).max(10),
});
export const classificationContentV2StructureSchema = z.strictObject({
  ...baseContentShape,
  schemaVersion: z.literal(2),
  gameType: z.literal("CLASSIFICATION"),
  items: z.array(classificationItemV2Schema).min(1).max(50),
  groups: z.array(classificationGroupSchema).min(2).max(10),
  completionRule: z.literal("ALL_ITEMS_CLASSIFIED_CORRECTLY"),
});
export const classificationContentV2Schema =
  classificationContentV2StructureSchema.superRefine((content, context) => {
    checkUniqueElementIds(
      [
        { key: "items", items: content.items },
        { key: "groups", items: content.groups },
      ],
      context,
    );
    const groupIds = new Set(content.groups.map((group) => group.id));
    content.items.forEach((item, index) => {
      if (new Set(item.correctGroupIds).size !== item.correctGroupIds.length)
        context.addIssue({
          code: "custom",
          path: ["items", index, "correctGroupIds"],
          message: "Accepted groups must be unique.",
        });
      item.correctGroupIds.forEach((groupId, groupIndex) => {
        if (!groupIds.has(groupId))
          context.addIssue({
            code: "custom",
            path: ["items", index, "correctGroupIds", groupIndex],
            message: "The accepted group does not exist.",
          });
      });
    });
  });
export type ClassificationContentV1 = z.infer<
  typeof classificationContentSchema
>;
export type ClassificationContentV2 = z.infer<
  typeof classificationContentV2Schema
>;
export type ClassificationContent =
  ClassificationContentV1 | ClassificationContentV2;

/** A child places each item once, into ANY accepted group. v1 remains unchanged. */
export function getClassificationCorrectGroupIds(
  item: ClassificationContent["items"][number],
): readonly string[] {
  return "correctGroupIds" in item
    ? item.correctGroupIds
    : [item.correctGroupId];
}

/** Most animals a teacher can place in one classification game built from the picker. */
export const CLASSIFICATION_PICK_MAX_ITEMS = 10;
/**
 * CLASSIFICATION built without a model: the teacher picks each animal and one or more environments
 * it belongs to. Any chosen environment is accepted as right; distinct environments become groups.
 */
export const classificationPickOptionsSchema = z
  .strictObject({
    items: z
      .array(
        z.strictObject({
          animalAssetId: gameAssetIdSchema,
          environmentAssetIds: z.array(gameAssetIdSchema).min(1).max(10),
        }),
      )
      .min(1)
      .max(CLASSIFICATION_PICK_MAX_ITEMS),
  })
  .superRefine((options, context) => {
    const animals = options.items.map((item) => item.animalAssetId);
    if (new Set(animals).size !== animals.length)
      context.addIssue({ code: "custom", path: ["items"], message: "Each animal can be picked once." });
    const distinctEnvironments = new Set<string>();
    options.items.forEach((item, index) => {
      if (new Set(item.environmentAssetIds).size !== item.environmentAssetIds.length)
        context.addIssue({
          code: "custom",
          path: ["items", index, "environmentAssetIds"],
          message: "Accepted environments for an animal must be unique.",
        });
      for (const envId of item.environmentAssetIds) distinctEnvironments.add(envId);
    });
    if (distinctEnvironments.size < 2 || distinctEnvironments.size > 10)
      context.addIssue({ code: "custom", path: ["items"], message: "Pick between two and ten different environments." });
  });
export type ClassificationPickOptions = z.infer<typeof classificationPickOptionsSchema>;
