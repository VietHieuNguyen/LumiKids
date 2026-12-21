import { z } from "zod";

export const SURVEY_PAGE_SIZE = 10;
export const SURVEY_TEXT_LIMIT = 1000;
export const surveyEase = { EASY: "Dễ", OK: "Bình thường", HARD: "Khó" } as const;
export const surveyUsefulness = {
  VERY: "Rất hữu ích", SOME: "Khá hữu ích", LITTLE: "Ít hữu ích", UNSURE: "Chưa rõ",
} as const;
export const surveyPriorities = {
  GAMES: "Nội dung trò chơi", GUIDANCE: "Hướng dẫn sử dụng",
  PROGRESS: "Theo dõi tiến bộ của trẻ", SPEED: "Tốc độ tải",
  DESIGN: "Bố cục và thao tác", OTHER: "Khác", NONE: "Chưa có đề xuất",
} as const;

export const surveyRoleSchema = z.enum(["ROLE_TEACHER", "ROLE_GUARDIAN"]);
export type SurveyRole = z.infer<typeof surveyRoleSchema>;
export const surveyAudienceSchema = z.enum(["guardian", "teacher", "legacy"]);
export type SurveyAudience = z.infer<typeof surveyAudienceSchema>;
export const surveyInviteSchema = z.union([
  z.object({ invitationId: z.null() }),
  z.object({ invitationId: z.uuid(), role: surveyRoleSchema }),
]);

type Options = Record<string, string>;
interface SurveyChoices {
  ease: Options;
  usefulness: Options;
  priorities: Options;
  easeTitle: string;
  usefulnessTitle: string;
}

export const surveyChoices: Record<SurveyRole, SurveyChoices> = {
  ROLE_GUARDIAN: {
    ease: surveyEase, usefulness: surveyUsefulness, priorities: surveyPriorities,
    easeTitle: "Mức độ dễ tìm tính năng",
    usefulnessTitle: "Mức độ hữu ích khi đồng hành cùng trẻ",
  },
  ROLE_TEACHER: {
    ease: { SIMPLE: "Dễ thực hiện", MANAGEABLE: "Bình thường", COMPLEX: "Khó thực hiện", NOT_ASSIGNED: "Chưa giao bài" },
    usefulness: { OFTEN: "Thường xuyên", SOMETIMES: "Thỉnh thoảng", NEVER: "Không dùng", NOT_VIEWED: "Chưa xem kết quả" },
    priorities: {
      PLANNING: "Soạn giáo án", CREATION: "Tạo trò chơi", ASSIGNING: "Giao bài cho lớp",
      GROUPING: "Chia nhóm trẻ", ASSESSMENT: "Đánh giá tiến bộ", COMMUNICATION: "Trao đổi với phụ huynh",
      OTHER: "Khác", NONE: "Chưa có đề xuất",
    },
    easeTitle: "Mức độ dễ giao trò chơi cho lớp",
    usefulnessTitle: "Tần suất dùng kết quả chơi để chọn hoạt động tiếp theo",
  },
};

function answersFor(choices: SurveyChoices) {
  return z.strictObject({
    invitationId: z.uuid(),
    ease: z.enum(Object.keys(choices.ease)),
    usefulness: z.enum(Object.keys(choices.usefulness)),
    priorities: z.array(z.enum(Object.keys(choices.priorities)))
      .min(1).max(Object.keys(choices.priorities).length - 1)
      .refine((values) => new Set(values).size === values.length &&
        (!values.includes("NONE") || values.length === 1)),
    suggestion: z.string().max(SURVEY_TEXT_LIMIT).trim().default(""),
  });
}
export const surveyAnswerSchema = answersFor(surveyChoices.ROLE_GUARDIAN);
export const teacherSurveyAnswerSchema = answersFor(surveyChoices.ROLE_TEACHER);
export type SurveyAnswer = z.infer<typeof surveyAnswerSchema>;
const reportFields = {
  id: z.uuid(), role: surveyRoleSchema, answeredAt: z.iso.datetime(),
};
export const surveyReportSchema = z.object({
  total: z.number().int().nonnegative(),
  totals: z.record(surveyAudienceSchema, z.number().int().nonnegative()),
  items: z.array(z.union([
    surveyAnswerSchema.omit({ invitationId: true }).extend(reportFields),
    teacherSurveyAnswerSchema.omit({ invitationId: true }).extend(reportFields),
  ])),
  counts: z.object({
    ease: z.record(z.string(), z.number()),
    usefulness: z.record(z.string(), z.number()),
    priorities: z.record(z.string(), z.number()),
  }),
});
