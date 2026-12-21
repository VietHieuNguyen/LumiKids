import { z } from "zod";

export const REVIEW_COMMENT_LIMIT = 1000;
export const REVIEW_PAGE_SIZE = 20;
export const reviewInputSchema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(REVIEW_COMMENT_LIMIT).trim().default(""),
  isPublic: z.boolean().default(false),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

const summary = z.object({
  total: z.number().int().nonnegative(),
  average: z.number().min(1).max(5).nullable(),
});
export const myReviewSchema = summary.extend({ mine: reviewInputSchema.nullable() });
export const communityReviewPageSchema = z.object({
  total: z.number().int().nonnegative(),
  items: z.array(z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string(),
    authorName: z.string(),
    role: z.enum(["ROLE_TEACHER", "ROLE_GUARDIAN"]),
    updatedAt: z.iso.datetime(),
  })),
});
export const reviewPageSchema = summary.extend({
  counts: z.array(z.number().int().nonnegative()).length(5),
  items: z.array(reviewInputSchema.extend({
    userId: z.uuid(),
    user: z.object({ fullName: z.string() }),
    role: z.enum(["ROLE_TEACHER", "ROLE_GUARDIAN"]),
    updatedAt: z.iso.datetime(),
  })),
});
