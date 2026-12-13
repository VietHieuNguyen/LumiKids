import { z } from "zod";

export const tokenUsageQuerySchema = z
  .strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    userId: z.uuid().optional(),
    search: z.string().trim().max(100).default(""),
    model: z.string().trim().max(100).default(""),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .refine(
    (v) =>
      v.from <= v.to && Date.parse(v.to) - Date.parse(v.from) <= 365 * 86400000,
    "Chọn khoảng thời gian tối đa 366 ngày.",
  );
const totals = z.object({
  calls: z.number(),
  unknownCalls: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  thoughtTokens: z.number(),
  cachedTokens: z.number(),
  totalTokens: z.number(),
});
/** Latency of calls that recorded a duration (NFR-2: p95 ≤ 30 s). Null when none in the range. */
const latency = z.object({
  measuredCalls: z.number(),
  p50Ms: z.number().nullable(),
  p95Ms: z.number().nullable(),
  maxMs: z.number().nullable(),
  /** Calls that hit the 30-second deadline. */
  timeoutCalls: z.number(),
  overBudgetCalls: z.number(),
});
const account = z.object({
  userId: z.string(),
  fullName: z.string(),
  email: z.string(),
});
const costs = z.object({
  usd: z.string().nullable(),
  vnd: z.string().nullable(),
  unpricedCalls: z.number(),
  unconvertedCalls: z.number(),
});
const breakdown = z.object({
  calls: z.number(), failedCalls: z.number(), unknownCalls: z.number(),
  inputTokens: z.number(), outputTokens: z.number(), totalTokens: z.number(), costs,
});
export const tokenUsageReportSchema = z.object({
  totals,
  latency,
  accounts: z.array(account.extend({ totals })),
  costs,
  models: z.array(breakdown.extend({ model: z.string().nullable() })),
  daily: z.array(breakdown.extend({ date: z.iso.date() })),
  availableModels: z.array(z.string().nullable()),
  exchangeRate: z.object({ usdToVnd: z.string(), source: z.string(), sourceUrl: z.url(), fetchedAt: z.iso.datetime(), quotedAt: z.string().nullable(), stale: z.boolean() }).nullable(),
  items: z.array(
    z.object({
      id: z.string(),
      requestId: z.string(),
      attempt: z.number(),
      gameType: z.string(),
      promptVersion:z.string().nullable().optional(),
      model: z.string().nullable(),
      status: z.string(),
      inputTokens: z.number().nullable(),
      outputTokens: z.number().nullable(),
      thoughtTokens: z.number().nullable(),
      cachedTokens: z.number().nullable(),
      totalTokens: z.number().nullable(),
      durationMs: z.number().nullable(),
      estimatedCostUsd: z.string().nullable(),
      estimatedCostVnd: z.string().nullable(),
      createdAt: z.string(),
      user: account,
    }),
  ),
  pagination: z.object({
    page: z.number(),
    pageSize: z.number().optional(),
    total: z.number(),
    totalPages: z.number(),
  }),
});
export type TokenUsageReport = z.infer<typeof tokenUsageReportSchema>;
export type TokenUsageQuery = z.infer<typeof tokenUsageQuerySchema>;

export const aiHistoryQuerySchema = tokenUsageQuerySchema.safeExtend({
  outcome: z.enum(["success", "failure", "timeout"]).optional(),
  task: z.string().trim().min(1).max(30).optional(),
  keyword: z.string().trim().max(100).default(""),
  sort: z.enum(["time", "user", "task", "status", "tokens"]).default("time"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});
export const aiHistoryPageSchema = z.object({
  items: tokenUsageReportSchema.shape.items,
  models: z.array(z.string().nullable()),
  tasks: z.array(z.string()),
  total: z.number().int().nonnegative(),
});
export type AiHistoryQuery = z.infer<typeof aiHistoryQuerySchema>;
export type AiHistoryPage = z.infer<typeof aiHistoryPageSchema>;

export const aiHistoryStatusText: Readonly<Record<string, string>> = {
  OK: "Thành công",
  AI_TIMEOUT: "Hết thời gian phản hồi",
  AI_NOT_CONFIGURED: "Dịch vụ AI chưa được cấu hình",
  AI_SERVICE_UNAVAILABLE: "Không kết nối được dịch vụ AI",
  AI_PROVIDER_AUTH_ERROR: "Nhà cung cấp từ chối xác thực",
  AI_QUOTA_EXCEEDED: "Đã hết hạn mức AI",
  AI_PROVIDER_ERROR: "Nhà cung cấp AI gặp lỗi",
  AI_PROVIDER_CONFIG_ERROR: "Nhà cung cấp từ chối cấu hình yêu cầu",
  AI_OUTPUT_INVALID: "Kết quả AI sai định dạng",
  AI_OUTPUT_BLOCKED: "Nhà cung cấp chặn kết quả",
  AI_OUTPUT_TRUNCATED: "Kết quả vượt giới hạn đầu ra",
  AI_CONTRACT_INVALID: "Dữ liệu trao đổi với AI không hợp lệ",
  INTERNAL_ERROR: "Gặp lỗi nội bộ khi gọi AI",
};
