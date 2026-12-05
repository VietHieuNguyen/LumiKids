import { z } from "zod";
import type { Skill } from "./game-library.js";
import { cognitiveCurriculum } from "./cognitive-curriculum.js";
import { gameTypeSchema } from "./game-content/common.js";

/** FR-1.6: Active/inactive lifecycle for catalog entries (referenced entries are deactivated, never deleted). */
export const catalogStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

/** 5 preschool development domains; only COGNITIVE is active during TLCN (FR-1.6). */
export const learningDomainCodeSchema = z.enum([
  "COGNITIVE",
  "PHYSICAL",
  "LANGUAGE",
  "SOCIAL_EMOTIONAL",
  "AESTHETIC",
]);

export const LEARNING_DOMAINS: readonly {
  code: z.infer<typeof learningDomainCodeSchema>;
  name: string;
  activeInTlcn: boolean;
}[] = [
  { code: "COGNITIVE", name: "Phát triển nhận thức", activeInTlcn: true },
  { code: "PHYSICAL", name: "Phát triển thể chất", activeInTlcn: false },
  { code: "LANGUAGE", name: "Phát triển ngôn ngữ", activeInTlcn: false },
  { code: "SOCIAL_EMOTIONAL", name: "Tình cảm và kỹ năng xã hội", activeInTlcn: false },
  { code: "AESTHETIC", name: "Phát triển thẩm mỹ", activeInTlcn: false },
];

const codePattern = /^[A-Za-z0-9_-]+$/;

export const createSkillSchema = z
  .object({
    skillCode: z.string().trim().min(1, "Nhập mã chuẩn.").max(20).regex(codePattern, "Mã chỉ gồm chữ, số, gạch ngang hoặc gạch dưới."),
    name: z.string().trim().min(1, "Nhập tên chuẩn.").max(200),
    description: z.string().trim().min(1, "Nhập mô tả chuẩn.").max(1000),
    domainCode: learningDomainCodeSchema.default("COGNITIVE"),
    displayOrder: z.number().int().min(0).max(999).default(0),
  })
  .strict();

export const updateSkillSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().min(1).max(1000).optional(),
    status: catalogStatusSchema.optional(),
    displayOrder: z.number().int().min(0).max(999).optional(),
  })
  .strict();

export const createCriterionSchema = z
  .object({
    criterionCode: z.string().trim().min(1, "Nhập mã chỉ số.").max(20).regex(codePattern, "Mã chỉ gồm chữ, số, gạch ngang hoặc gạch dưới."),
    skillCode: z.string().trim().min(1, "Chọn chuẩn.").max(20),
    description: z.string().trim().min(1, "Nhập mô tả chỉ số.").max(1000),
    displayOrder: z.number().int().min(0).max(999).default(0),
  })
  .strict();

export const updateCriterionSchema = z
  .object({
    description: z.string().trim().min(1).max(1000).optional(),
    status: catalogStatusSchema.optional(),
    displayOrder: z.number().int().min(0).max(999).optional(),
  })
  .strict();

export const createTopicSchema = z
  .object({
    code: z.string().trim().min(1, "Nhập mã chủ đề.").max(40).regex(codePattern, "Mã chỉ gồm chữ, số, gạch ngang hoặc gạch dưới."),
    name: z.string().trim().min(1, "Nhập tên chủ đề.").max(120),
    description: z.string().trim().max(500).default(""),
    domainCode: learningDomainCodeSchema.default("COGNITIVE"),
    displayOrder: z.number().int().min(0).max(999).default(0),
  })
  .strict();

export const updateTopicSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    status: catalogStatusSchema.optional(),
    displayOrder: z.number().int().min(0).max(999).optional(),
  })
  .strict();

export const adminCriterionItemSchema = z.object({
  criterionCode: z.string(),
  skillCode: z.string(),
  description: z.string(),
  status: catalogStatusSchema,
  version: z.number().int().positive(),
  displayOrder: z.number().int(),
  referenceCount: z.number().int().min(0),
});

export const adminSkillItemSchema = z.object({
  skillCode: z.string(),
  name: z.string(),
  description: z.string(),
  domainCode: learningDomainCodeSchema,
  status: catalogStatusSchema,
  version: z.number().int().positive(),
  displayOrder: z.number().int(),
  referenceCount: z.number().int().min(0),
  criterions: z.array(adminCriterionItemSchema),
});

export const adminTopicItemSchema = z.object({
  topicId: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string(),
  domainCode: learningDomainCodeSchema,
  status: catalogStatusSchema,
  displayOrder: z.number().int(),
});

export const adminActivityTemplateSchema = z.object({
  activityId: z.uuid(),
  name: z.string(),
  description: z.string(),
  gameType: gameTypeSchema,
  criterionCode: z.string(),
  activeVersionCount: z.number().int().min(0),
});

export const adminDomainItemSchema = z.object({
  code: learningDomainCodeSchema,
  name: z.string(),
  activeInTlcn: z.boolean(),
  skillCount: z.number().int().min(0),
  topicCount: z.number().int().min(0),
});

export const adminCurriculumCatalogSchema = z.object({
  domains: z.array(adminDomainItemSchema),
  skills: z.array(adminSkillItemSchema),
  topics: z.array(adminTopicItemSchema),
  activityTemplates: z.array(adminActivityTemplateSchema),
});

export type CatalogStatus = z.infer<typeof catalogStatusSchema>;
export type LearningDomainCode = z.infer<typeof learningDomainCodeSchema>;
export type CreateSkillInput = z.infer<typeof createSkillSchema>;
export type UpdateSkillInput = z.infer<typeof updateSkillSchema>;
export type CreateCriterionInput = z.infer<typeof createCriterionSchema>;
export type UpdateCriterionInput = z.infer<typeof updateCriterionSchema>;
export type CreateTopicInput = z.infer<typeof createTopicSchema>;
export type UpdateTopicInput = z.infer<typeof updateTopicSchema>;
export type AdminCurriculumCatalog = z.infer<typeof adminCurriculumCatalogSchema>;
export type AdminSkillItem = z.infer<typeof adminSkillItemSchema>;
export type AdminCriterionItem = z.infer<typeof adminCriterionItemSchema>;
export type AdminTopicItem = z.infer<typeof adminTopicItemSchema>;

/**
 * Standards per learning domain. A new domain is added here (its standards list) and switched on
 * with `activeInTlcn`; profile screens read this registry, so they need no code change.
 */
export const curriculumByDomain: Record<z.infer<typeof learningDomainCodeSchema>, Skill[]> = {
  COGNITIVE: cognitiveCurriculum,
  PHYSICAL: [],
  LANGUAGE: [],
  SOCIAL_EMOTIONAL: [],
  AESTHETIC: [],
};

/** Standards of every domain switched on for TLCN, in domain order. */
export const activeCurriculumSkills: Skill[] = LEARNING_DOMAINS.filter((domain) => domain.activeInTlcn).flatMap(
  (domain) => curriculumByDomain[domain.code],
);
