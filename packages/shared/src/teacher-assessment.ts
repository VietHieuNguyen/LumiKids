import { z } from "zod";

/**
 * FR-3.1 teacher assessments. Stored apart from automatic results: it never feeds SkillState or adaptive
 * decisions, and an edit keeps the replaced values in the revision history.
 * Supports three scopes: OVERALL (whole-child summary), SKILL (Chuẩn 15–18), and CRITERION (CS 42–52).
 */

const dateOnly = z.iso.date();

export const teacherAssessmentScopeSchema = z.enum(["CRITERION", "SKILL", "OVERALL"]);
export type TeacherAssessmentScope = z.infer<typeof teacherAssessmentScopeSchema>;

export const assessmentDraftModeSchema = z.enum(["SUMMARY", "CRITERIA"]);
export type AssessmentDraftMode = z.infer<typeof assessmentDraftModeSchema>;

/** Chuẩn Nhận thức 15–18 theo CT GDMN / QĐ 4222. */
export const assessmentSkillCodeSchema = z.enum(["15", "16", "17", "18"]);
export type AssessmentSkillCode = z.infer<typeof assessmentSkillCodeSchema>;

export const assessmentSkillLabels: Readonly<Record<string, string>> = {
  "15": "Số, đếm và đo lường",
  "16": "Hình dạng, quy tắc, không gian và thời gian",
  "17": "Khám phá khoa học",
  "18": "Nhận biết bản thân, gia đình, trường lớp và cộng đồng",
};

/** Chỉ số Nhận thức 42–52; 51 has no requirement to name the group (see system.md). */
export const assessmentCriterionCodeSchema = z.string().regex(/^(4[2-9]|5[0-2])$/, "Chỉ số phải nằm trong 42–52.");

/** Tên chỉ số theo Quyết định 4222/QĐ-BGDĐT, mục IV (Lĩnh vực Nhận thức), rút gọn đúng nội dung. */
export const assessmentCriterionLabels: Readonly<Record<string, string>> = {
  "42": "Tách, gộp số lượng trong phạm vi 10",
  "43": "So sánh, thêm, bớt số lượng trong phạm vi 10",
  "44": "Đo độ dài, dung tích bằng đơn vị đo ước lệ",
  "45": "Xác định hình phẳng và hình khối đơn giản",
  "46": "Sắp xếp theo quy tắc",
  "47": "Xác định vị trí trong không gian theo vật chuẩn",
  "48": "Phân biệt hôm qua, hôm nay, ngày mai và các ngày trong tuần",
  "49": "Xác định giờ đúng trên đồng hồ",
  "50": "Nhận biết đặc điểm và sự thay đổi của môi trường tự nhiên",
  "51": "Phân loại sự vật thành nhóm theo đặc điểm chung",
  "52": "Giải thích mối quan hệ giữa động vật, thực vật và môi trường sống",
};

export function formatAssessmentTarget(note: {
  scope?: TeacherAssessmentScope;
  skillCode?: string | null;
  criterionCode?: string | null;
}): { badge: string; title: string } {
  const scope = note.scope ?? (note.criterionCode ? "CRITERION" : note.skillCode ? "SKILL" : "OVERALL");
  if (scope === "OVERALL") {
    return { badge: "Tổng quan", title: "Nhận xét tổng quan về trẻ" };
  }
  if (scope === "SKILL") {
    const code = note.skillCode ?? "";
    return {
      badge: `Chuẩn ${code}`,
      title: assessmentSkillLabels[code] ?? `Chuẩn ${code}`,
    };
  }
  const code = note.criterionCode ?? "";
  return {
    badge: `CS ${code}`,
    title: assessmentCriterionLabels[code] ?? `Chỉ số ${code}`,
  };
}

export const teacherAssessmentStatusSchema = z.enum(["DRAFT", "PUBLISHED"]);

const contentSchema = z.string().trim().min(1, "Nhập nội dung nhận xét.").max(2000);

/** Creates a draft. Drafts are not shown as the official note until published. */
export const createTeacherAssessmentSchema = z
  .object({
    scope: teacherAssessmentScopeSchema.default("CRITERION"),
    skillCode: assessmentSkillCodeSchema.nullable().optional(),
    criterionCode: assessmentCriterionCodeSchema.nullable().optional(),
    periodStart: dateOnly,
    periodEnd: dateOnly,
    content: contentSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.periodStart > value.periodEnd) {
      ctx.addIssue({
        code: "custom",
        message: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.",
        path: ["periodEnd"],
      });
    }
    if (value.scope === "CRITERION" && !value.criterionCode) {
      ctx.addIssue({
        code: "custom",
        message: "Chọn chỉ số nhận xét.",
        path: ["criterionCode"],
      });
    }
    if (value.scope === "SKILL" && !value.skillCode) {
      ctx.addIssue({
        code: "custom",
        message: "Chọn chuẩn phát triển.",
        path: ["skillCode"],
      });
    }
  });

/** Edits any field. Editing a published note needs a reason, which is stored with the replaced values. */
export const updateTeacherAssessmentSchema = z
  .object({
    expectedUpdatedAt: z.iso.datetime(),
    scope: teacherAssessmentScopeSchema.optional(),
    skillCode: assessmentSkillCodeSchema.nullable().optional(),
    criterionCode: assessmentCriterionCodeSchema.nullable().optional(),
    periodStart: dateOnly.optional(),
    periodEnd: dateOnly.optional(),
    content: contentSchema.optional(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

const draftWindowSchema = z.object({
  periodStart: dateOnly,
  periodEnd: dateOnly,
  level: z.enum(["LEVEL_0", "LEVEL_1", "LEVEL_2", "LEVEL_3", "LEVEL_4"]),
  score: z.number().nullable(),
  sessions: z.array(z.object({
    sessionId: z.string(),
    criterionCode: z.string(),
    completedAt: z.iso.datetime(),
    context: z.enum(["HOME", "SCHOOL"]),
    score: z.number().nullable(),
    ruleVersion: z.string(),
  })),
});

export const draftSnapshotSchema = z.object({
  source: z.enum(["AI", "MOCK", "TEMPLATE"]).optional(),
  ageGroup: z.enum(["3-4", "4-5", "5-6"]),
  scope: teacherAssessmentScopeSchema,
  code: z.string().nullable(),
  contexts: z.array(z.enum(["HOME", "SCHOOL"])),
  scopeVersion: z.string(),
  ruleVersion: z.string(),
  current: draftWindowSchema,
  previous: draftWindowSchema,
});
export type DraftSnapshot = z.infer<typeof draftSnapshotSchema>;

export const teacherAssessmentSchema = z.object({
  assessmentId: z.uuid(),
  childId: z.uuid(),
  classId: z.uuid(),
  authorId: z.uuid(),
  authorName: z.string(),
  scope: teacherAssessmentScopeSchema.default("CRITERION"),
  skillCode: assessmentSkillCodeSchema.nullable().default(null),
  criterionCode: assessmentCriterionCodeSchema.nullable().default(null),
  periodStart: dateOnly,
  periodEnd: dateOnly,
  content: z.string(),
  status: teacherAssessmentStatusSchema,
  lastEditorName: z.string().nullable().optional(),
  editedAt: z.iso.datetime().nullable().optional(),
  publisherName: z.string().nullable().optional(),
  publishedBy: z.uuid().nullable().optional(),
  publishedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  draftSource: draftSnapshotSchema.shape.source,
  draftAgeGroup: draftSnapshotSchema.shape.ageGroup.optional(),
  revisionCount: z.number().int().min(0),
});
export const teacherAssessmentListSchema = z.array(teacherAssessmentSchema);

export const teacherAssessmentRevisionSchema = z.object({
  revisionNo: z.number().int().min(1),
  changedAt: z.iso.datetime(),
  changedByName: z.string(),
  reason: z.string().nullable(),
  previous: z.object({
    scope: teacherAssessmentScopeSchema.default("CRITERION"),
    skillCode: assessmentSkillCodeSchema.nullable().default(null),
    criterionCode: assessmentCriterionCodeSchema.nullable().default(null),
    periodStart: dateOnly,
    periodEnd: dateOnly,
    content: z.string(),
    status: teacherAssessmentStatusSchema,
  }),
});

export const teacherAssessmentDetailSchema = teacherAssessmentSchema.extend({
  evidence: draftSnapshotSchema.optional(),
  revisions: z.array(teacherAssessmentRevisionSchema),
});

export type CreateTeacherAssessmentInput = z.input<typeof createTeacherAssessmentSchema>;
export type ParsedCreateTeacherAssessmentInput = z.infer<typeof createTeacherAssessmentSchema>;
export type UpdateTeacherAssessmentInput = z.infer<typeof updateTeacherAssessmentSchema>;
export type TeacherAssessment = z.infer<typeof teacherAssessmentSchema>;
export type TeacherAssessmentDetail = z.infer<typeof teacherAssessmentDetailSchema>;
