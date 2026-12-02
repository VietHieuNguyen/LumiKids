import { classificationPickOptionsSchema, comparisonPickOptionsSchema, matchingPickOptionsSchema, shapePickOptionsSchema, spatialOptionsSchema } from "@lumikids/shared";
import { parseComparisonAssetChoices } from "./comparison-assets";
import type { ComparisonAssetChoice } from "./comparison-assets";
import { parseMatchingAssetChoices } from "./matching-assets";
import type { MatchingAssetChoice } from "./matching-assets";
import { parseShapeAssetChoices } from "./shape-assets";
import type { ShapeAssetChoice } from "./shape-assets";
import { parseMeasurementAssetChoices } from "./measurement-assets";
import { parseReferenceAssetCatalog } from "./reference-assets";
import type { ReferenceAssetCatalog } from "./reference-assets";
import {
  gameContentSchema, MEASUREMENT_STAGE_KINDS, gameAssetIdSchema,
  quantityOptionsSchema, gameDifficultySchema,
  gameTypeSchema,
  getGameContentAssetIds,
  CLOCK_MAX_QUESTIONS, clockTimeValueSchema, formatClockTime,
  timeSequenceStageSpecSchema, TIME_SEQUENCE_MAX_STAGES,
} from "@lumikids/shared";
import type { GameType } from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";
import type { PreviewAssetReader } from "../game-preview/asset-resolver";
import { MAX_GAME_PROMPT_LENGTH } from "./types";
import type {
  GeneratedGame,
  GeneratedPreviewAccess,
  GenerateGameInput,
} from "./types";

export class GameGenerationApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "GameGenerationApiError";
  }
}
const messages: Record<string, string> = {
  CLASSIFICATION_PICK_INVALID: "Chọn 1–10 con vật khác nhau và ít nhất hai môi trường đang hoạt động.",
  COMPARISON_QUESTION_INVALID: "Một phiên So sánh · Thêm · Bớt chưa hợp lệ. Hãy chọn học liệu đang sử dụng và kiểm tra số lượng 0–10.",
  SPATIAL_ASSETS_INSUFFICIENT: "Cần hộp mở, hộp đóng có metadata không gian và ảnh con vật đang sử dụng.",
  SPATIAL_QUESTION_INVALID: "Con vật hoặc vị trí không còn hợp lệ. Hãy tải lại học liệu và chọn lại.",
  TIME_SEQUENCE_ASSETS_INSUFFICIENT: "Kho chưa đủ ba tranh hoạt động khác nhau. Nhờ quản trị viên bổ sung học liệu hoặc chọn màn chuyến tàu.",
  TIME_SEQUENCE_STAGES_INVALID: "Các màn chưa hợp lệ. Hãy kiểm tra ngày thiếu, số thẻ và ba tranh hoạt động khác nhau.",
  SHAPE_ASSETS_INSUFFICIENT: "Kho chưa đủ hình chuẩn hoặc đồ vật phù hợp cho yêu cầu này. Hãy chọn đồ vật khác, đổi độ khó hoặc nhờ quản trị viên bổ sung học liệu.",
  SHAPE_PICK_INVALID: "Chế độ hoặc đồ vật đã chọn chưa hợp lệ. Hãy chọn 1–20 đồ vật phù hợp (chế độ Kết hợp từ 2 câu trở lên cần cả hình phẳng và hình khối).",
  MATCHING_ASSETS_INSUFFICIENT: "Kho học liệu hiện chưa đủ ít nhất 2 học liệu có ảnh bóng tương ứng.",
  MATCHING_PICK_INVALID: "Hãy chọn từ 2 đến 10 học liệu có bóng hợp lệ để tạo trò chơi ghép cặp.",
  MEASUREMENT_ASSET_NOT_ALLOWED: "Học liệu đã chọn không còn dùng được, hãy chọn lại",
  MEASUREMENT_ASSETS_INSUFFICIENT: "Chưa đủ học liệu đo lường cho các màn đã chọn. Nhờ quản trị viên bổ sung khối vuông, vật đo chiều dài/chiều cao, bình và cốc có vai trò đo lường phù hợp.",
  COUNTING_OBJECT_NOT_FOUND:
    "Một học liệu chưa khớp tên trong thư viện. Nhờ quản trị viên bổ sung aliases cho ảnh ACTIVE hoặc dùng tên học liệu cụ thể hơn.",
  COUNTING_OBJECT_AMBIGUOUS:
    "Tên gọi học liệu đang trùng giữa nhiều loại. Nhờ quản trị viên kiểm tra objectType và aliases, hoặc dùng tên cụ thể hơn.",
  COUNTING_COMPOSITION_AMBIGUOUS:
    "Số lượng từng loại chưa rõ hoặc mâu thuẫn. Hãy nêu mỗi loại một số lượng cụ thể.",
  SHADOW_PAIRS_INSUFFICIENT:
    "Chưa đủ cặp ảnh và bóng tương ứng. Nhờ quản trị viên khai báo variant NORMAL/SHADOW và cùng matchKey cho đúng hai ảnh của mỗi cặp.",
  OFFSPRING_PAIRS_INSUFFICIENT:
    "Chưa đủ cặp con trưởng thành và con non. Cần cùng animalType, familyKey và lifeStage ADULT/YOUNG tương ứng.",
  COUNTING_TARGET_AMBIGUOUS:
    "Hãy nêu rõ loại đối tượng hoặc màu cần đếm, ví dụ: chỉ đếm chim cánh cụt giữa các con vật khác.",
  ASSETS_INSUFFICIENT:
    "Chưa đủ hình ảnh hoặc metadata ACTIVE phù hợp với đối tượng, đặc điểm hoặc phong cách được yêu cầu. Với bài môi trường sống, kiểm tra habitat/habitats của từng con vật.",
  ASSETS_CHANGED:
    "Học liệu vừa thay đổi hoặc ngừng sử dụng. Vui lòng tạo lại trò chơi.",
  PROMPT_AMBIGUOUS:
    "Mô tả chưa rõ màu sắc. Hãy dùng “xanh dương” hoặc “xanh lá” thay cho “xanh”.",
  PROMPT_OUT_OF_RANGE:
    "Đếm/ghép tối đa 20 hình; bài đếm có 2–6 đáp án. Phân loại tối đa 50 đối tượng và 2–10 nhóm.",
  AI_NOT_CONFIGURED:
    "Chức năng AI chưa được cấu hình. Vui lòng liên hệ quản trị viên.",
  AI_PROVIDER_AUTH_ERROR:
    "Dịch vụ AI chưa xác thực được. Vui lòng liên hệ quản trị viên.",
  AI_PROVIDER_CONFIG_ERROR:
    "Cấu hình dịch vụ AI chưa sẵn sàng. Vui lòng liên hệ quản trị viên.",
  AI_QUOTA_EXCEEDED:
    "Dịch vụ AI đã đạt giới hạn sử dụng. Vui lòng thử lại sau.",
  AI_TIMEOUT:
    "AI xử lý lâu hơn thời gian cho phép. Hãy thử mô tả ngắn hơn hoặc thử lại sau.",
  AI_SERVICE_UNAVAILABLE: "Chưa kết nối được dịch vụ AI. Vui lòng thử lại sau.",
  AI_OUTPUT_INVALID:
    "AI chưa tạo được trò chơi hợp lệ. Hãy làm rõ mô tả rồi thử lại.",
  AI_CONTRACT_INVALID:
    "Phản hồi từ dịch vụ AI chưa hợp lệ. Vui lòng thử lại sau.",
  AI_OUTPUT_BLOCKED:
    "AI không thể tạo nội dung này. Hãy điều chỉnh mô tả phù hợp với trẻ mầm non.",
  AI_OUTPUT_TRUNCATED:
    "Trò chơi quá dài. Hãy giảm số lượng đối tượng rồi thử lại.",
  AI_PROVIDER_ERROR: "Dịch vụ AI đang gặp lỗi. Vui lòng thử lại sau.",
  GENERATION_BUSY:
    "Yêu cầu tạo trò chơi trước vẫn đang xử lý. Vui lòng chờ một chút.",
  PATTERN_ASSETS_INSUFFICIENT:
    "Thư viện chưa đủ hình để tạo dãy theo quy tắc này. Hãy nêu tên con vật/đồ vật có trong thư viện (ví dụ: thỏ, gà con, heo) hoặc chọn quy tắc ít hình hơn.",
  PREVIEW_ACCESS_EXPIRED:
    "Quyền tải ảnh cho bản chơi thử này đã hết hạn. Hãy tạo lại trò chơi.",
};
const statusMessages: Record<number, string> = {
  400: "Vui lòng kiểm tra loại trò chơi và mô tả đã nhập.",
  401: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  403: "Tài khoản chưa được cấp quyền thực hiện thao tác này.",
  404: "Không tìm thấy ảnh của trò chơi. Nhờ quản trị viên kiểm tra học liệu.",
  409: "Ảnh đã thay đổi hoặc ngừng sử dụng. Vui lòng tạo lại trò chơi.",
  413: "Mô tả quá dài. Vui lòng rút gọn rồi thử lại.",
  429: "Bạn tạo trò chơi quá nhanh. Vui lòng đợi một phút rồi thử lại.",
  503: "Dịch vụ tạo trò chơi chưa sẵn sàng. Vui lòng thử lại sau.",
  504: "Dịch vụ tạo trò chơi phản hồi quá chậm. Vui lòng thử lại sau.",
};
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
function invalidResponse(): never {
  throw new GameGenerationApiError(
    "Phản hồi tạo trò chơi không hợp lệ. Bản xem thử trước vẫn được giữ lại.",
    0,
    "INVALID_RESPONSE",
  );
}
export function validateGameRequest(
  value: GenerateGameInput,
): GenerateGameInput {
  const prompt = value.prompt.trim();
  if (
    !gameTypeSchema.safeParse(value.gameType).success ||
    !prompt ||
    prompt.length > MAX_GAME_PROMPT_LENGTH
  )
    throw new GameGenerationApiError(
      `Hãy chọn loại trò chơi và nhập mô tả từ 1 đến ${MAX_GAME_PROMPT_LENGTH} ký tự.`,
      400,
      "INVALID_INPUT",
    );
  if (value.gameType === "NON_STANDARD_MEASUREMENT") {
    const options = value.measurement;
    if (!options || !gameDifficultySchema.safeParse(options.difficulty).success || !Array.isArray(options.stages) || options.stages.length < 1 || options.stages.length > 3 || !options.stages.every((kind, index) => MEASUREMENT_STAGE_KINDS.includes(kind) && (index === 0 || MEASUREMENT_STAGE_KINDS.indexOf(kind) > MEASUREMENT_STAGE_KINDS.indexOf(options.stages[index - 1]))))
      throw new GameGenerationApiError("Chọn từ một đến ba màn đúng thứ tự và độ khó hợp lệ.", 400, "INVALID_INPUT");
    if (options.stageAssets && (typeof options.stageAssets !== "object" || Array.isArray(options.stageAssets) || !Object.entries(options.stageAssets).every(([kind, id]) => options.stages.includes(kind as (typeof options.stages)[number]) && gameAssetIdSchema.safeParse(id).success)))
      throw new GameGenerationApiError("Học liệu phải thuộc màn đã chọn và có mã hợp lệ.", 400, "INVALID_INPUT");
    return { gameType: value.gameType, prompt: "Đo lường", measurement: { stages: [...options.stages], difficulty: options.difficulty, ...(options.stageAssets ? { stageAssets: { ...options.stageAssets } } : {}) } };
  }
  if (value.gameType === "CLASSIFICATION") {
    const options = classificationPickOptionsSchema.safeParse(value.classification);
    if (!options.success) throw new GameGenerationApiError("Chọn 1–10 con vật khác nhau và ít nhất hai môi trường.", 400, "INVALID_INPUT");
    return { gameType: value.gameType, prompt: "Phân loại", classification: options.data };
  }
  if (value.gameType === "SPATIAL_POSITION") {
    const options = spatialOptionsSchema.safeParse(value.spatialPosition);
    if (!options.success) throw new GameGenerationApiError("Chọn con vật và vị trí cho một đến năm phiên.", 400, "INVALID_INPUT");
    return { gameType: value.gameType, prompt: "Vị trí trong không gian", spatialPosition: options.data };
  }
  if (value.gameType === "CLOCK_TIME") {
    const times = value.clock?.times;
    const parsed = Array.isArray(times) ? times.map((time) => clockTimeValueSchema.safeParse(time)) : [];
    if (parsed.length < 1 || parsed.length > CLOCK_MAX_QUESTIONS || !parsed.every((entry) => entry.success) || new Set(parsed.map((entry) => formatClockTime(entry.data!))).size !== parsed.length)
      throw new GameGenerationApiError("Nhập từ một đến năm giờ khác nhau, phút chia hết cho 5.", 400, "INVALID_INPUT");
    return { gameType: value.gameType, prompt: "Xem giờ", clock: { times: parsed.map((entry) => entry.data!) } };
  }
  if (value.gameType === "TIME_SEQUENCE") {
    if (!value.timeSequence) return { gameType: value.gameType, prompt };
    const stages = value.timeSequence.stages;
    if (!Array.isArray(stages) || stages.length < 1 || stages.length > TIME_SEQUENCE_MAX_STAGES)
      throw new GameGenerationApiError("Chọn từ một đến hai mươi màn.", 400, "INVALID_INPUT");
    const parsed = stages.map((stage) => timeSequenceStageSpecSchema.safeParse(stage));
    if (parsed.some((entry) => !entry.success))
      throw new GameGenerationApiError(messages.TIME_SEQUENCE_STAGES_INVALID, 400, "INVALID_INPUT");
    const specs = parsed.map((entry) => entry.data!);
    if (specs.some((stage) => stage.mode === "WEEK_TRAIN"
      ? new Set(stage.missingDays).size !== stage.missingDays.length || (stage.cardCount !== undefined && stage.cardCount < stage.missingDays.length)
      : new Set(Object.values(stage.activities)).size !== 3))
      throw new GameGenerationApiError(messages.TIME_SEQUENCE_STAGES_INVALID, 400, "INVALID_INPUT");
    return { gameType: value.gameType, prompt: "Thứ tự thời gian", timeSequence: { stages: specs } };
  }
  if (value.gameType === "QUANTITY_COMPARISON_CHANGE") {
    const options = comparisonPickOptionsSchema.safeParse(value.comparisonChange);
    if (!options.success)
      throw new GameGenerationApiError(
        "Thiết lập 1–5 phiên hợp lệ: chọn học liệu và số lượng 0–10 (Thêm phải tăng, Bớt phải giảm).",
        400,
        "INVALID_INPUT",
      );
    // No difficulty here: the adult chooses it after playing the preview.
    return { gameType: value.gameType, prompt: "So sánh, thêm, bớt", comparisonChange: options.data };
  }
  if (value.gameType === "SHAPE_RECOGNITION") {
    const options = shapePickOptionsSchema.safeParse(value.shapeRecognition);
    if (!options.success)
      throw new GameGenerationApiError(
        "Chọn chế độ hình và từ 1 đến 20 đồ vật khác nhau.",
        400,
        "INVALID_INPUT",
      );
    return { gameType: value.gameType, prompt: "Nhận biết hình", shapeRecognition: options.data };
  }
  if (value.gameType === "MATCHING") {
    const options = matchingPickOptionsSchema.safeParse(value.matching);
    if (!options.success)
      throw new GameGenerationApiError(
        "Chọn từ 2 đến 10 học liệu có bóng khác nhau để ghép cặp.",
        400,
        "INVALID_INPUT",
      );
    return { gameType: value.gameType, prompt: "Ghép cặp bóng", matching: options.data };
  }
  if (value.gameType === "QUANTITY") {
    const parsed=quantityOptionsSchema.safeParse(value.quantity);
    if(!parsed.success) throw new GameGenerationApiError("Kiểm tra tên quả, tổng số quả tối đa mười và số lượng cần vào từng giỏ.",400,"INVALID_INPUT");
    return {gameType:value.gameType,prompt,quantity:parsed.data};
  }
  if (value.gameType === "PATTERN")
    return {
      gameType: value.gameType,
      prompt,
      pattern: value.pattern ?? { rules: ["AB"], sequenceCount: 5 },
    };
  return { gameType: value.gameType, prompt };
}
export function parseGeneratedGame(
  value: unknown,
  expectedType: GameType,
): GeneratedGame {
  if (
    !record(value) ||
    value.gameType !== expectedType ||
    !record(value.generation)
  )
    return invalidResponse();
  const content = gameContentSchema.safeParse(value.gameContent);
  const meta = value.generation;
  if (
    !content.success ||
    content.data.gameType !== expectedType ||
    typeof meta.requestId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(meta.requestId) ||
    typeof meta.model !== "string" ||
    !meta.model ||
    meta.model.length > 100 ||
    typeof meta.attempts !== "number" ||
    !Number.isInteger(meta.attempts) ||
    // Deterministic builders use 0 attempts; TIME_SEQUENCE also supports prompt generation (1–2).
    ((expectedType === "CLASSIFICATION" || expectedType === "QUANTITY_COMPARISON_CHANGE" || expectedType === "SHAPE_RECOGNITION" || expectedType === "MATCHING" || expectedType === "SPATIAL_POSITION" || expectedType === "NON_STANDARD_MEASUREMENT" || expectedType === "CLOCK_TIME" || expectedType === "PATTERN" || expectedType === "QUANTITY")
      ? meta.attempts !== 0
      : expectedType === "TIME_SEQUENCE" ? meta.attempts < 0 || meta.attempts > 2 : meta.attempts !== 1 && meta.attempts !== 2) ||
    meta.reviewRequired !== true ||
    !validDate(meta.validatedAt) ||
    !Array.isArray(meta.warnings) ||
    meta.warnings.length > 30 ||
    !meta.warnings.every(
      (warning: unknown) =>
        typeof warning === "string" && /^[A-Z_]{1,80}$/.test(warning),
    ) ||
    !record(meta.preview) ||
    typeof meta.preview.token !== "string" ||
    !meta.preview.token ||
    meta.preview.token.length > 16384 ||
    !validDate(meta.preview.expiresAt) ||
    Date.parse(meta.preview.expiresAt) <= Date.now() ||
    (meta.unavailableRequests !== undefined &&
      (!Array.isArray(meta.unavailableRequests) ||
        meta.unavailableRequests.length > 20 ||
        !meta.unavailableRequests.every((name: unknown) => typeof name === "string" && name.length > 0 && name.length <= 60)))
  )
    return invalidResponse();
  return {
    gameType: expectedType,
    gameContent: content.data,
    generation: {
      requestId: meta.requestId,
      model: meta.model,
      attempts: meta.attempts,
      reviewRequired: true,
      warnings: meta.warnings,
      ...(Array.isArray(meta.unavailableRequests) ? { unavailableRequests: meta.unavailableRequests as string[] } : {}),
      validatedAt: meta.validatedAt,
      preview: { token: meta.preview.token, expiresAt: meta.preview.expiresAt },
    },
  };
}

export class GameGenerationApi {
  constructor(
    private readonly token: string,
    private readonly baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "",
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = 150000,
  ) {}

  private async request(
    path: string,
    body: object | undefined,
    signal?: AbortSignal,
    method: "GET" | "POST" = "POST",
  ): Promise<unknown> {
    if (!this.baseUrl)
      throw new GameGenerationApiError(
        "Chưa cấu hình địa chỉ API cho giao diện.",
        0,
        "API_NOT_CONFIGURED",
      );
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) controller.abort();
    const timer = setTimeout(abort, this.timeoutMs);
    try {
      const response = await this.fetcher.call(
        globalThis,
        `${this.baseUrl.replace(/\/$/, "")}/api/v1/game-generation${path}`,
        {
          method,
          credentials: "include",
          cache: "no-store",
          redirect: "error",
          headers: {
            Authorization: `Bearer ${this.token}`,
            ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
          },
          body: method === "POST" ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        },
      );
      let envelope: unknown;
      try {
        envelope = await response.json();
      } catch (error) {
        if (controller.signal.aborted) throw error;
        if (response.ok) return invalidResponse();
      }
      if (!response.ok) {
        const code =
          record(envelope) && typeof envelope.code === "string"
            ? envelope.code
            : "REQUEST_FAILED";
        throw new GameGenerationApiError(
          messages[code] ??
            statusMessages[response.status] ??
            "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.",
          response.status,
          code,
        );
      }
      if (
        !record(envelope) ||
        envelope.success !== true ||
        !("data" in envelope)
      )
        return invalidResponse();
      return envelope.data;
    } catch (error) {
      if (signal?.aborted)
        throw new DOMException("Request cancelled", "AbortError");
      if (error instanceof GameGenerationApiError) throw error;
      if (controller.signal.aborted)
        throw new GameGenerationApiError(
          "Yêu cầu mất quá nhiều thời gian và có thể vẫn đang xử lý. Hãy đợi một chút trước khi thử lại.",
          0,
          "CLIENT_TIMEOUT",
        );
      throw new GameGenerationApiError(
        "Không kết nối được hệ thống. Vui lòng kiểm tra kết nối và thử lại.",
        0,
        "NETWORK_ERROR",
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }
  async spatialAssets(signal?: AbortSignal): Promise<{ id: string; name: string; category?: string }[]> {
    const value = await this.request("/spatial-position-assets", undefined, signal, "GET");
    if (!Array.isArray(value)) return invalidResponse();
    return value.map((choice: unknown) => {
      if (!record(choice) || !gameAssetIdSchema.safeParse(choice.id).success || typeof choice.name !== "string") return invalidResponse();
      return { id: choice.id as string, name: choice.name, ...(typeof choice.category === "string" ? { category: choice.category } : {}) };
    });
  }
  async measurementAssets(signal?: AbortSignal) {
    return parseMeasurementAssetChoices(await this.request("/measurement-assets", undefined, signal, "GET"));
  }
  async timeSequenceAssets(signal?: AbortSignal): Promise<TimeActivityChoice[]> {
    const value = await this.request("/time-sequence-assets", undefined, signal, "GET");
    if (!Array.isArray(value)) return invalidResponse();
    return value.map((choice: unknown) => {
      if (!record(choice) || !gameAssetIdSchema.safeParse(choice.id).success || typeof choice.name !== "string" || typeof choice.objectType !== "string" || typeof choice.phrase !== "string") return invalidResponse();
      return { id: choice.id as string, name: choice.name, objectType: choice.objectType, phrase: choice.phrase, image: choice.image === null ? null : parseAssetReadUrl(choice.image) };
    });
  }
  async referenceAssets(signal?: AbortSignal): Promise<ReferenceAssetCatalog> {
    try {
      return parseReferenceAssetCatalog(
        await this.request("/reference-assets", undefined, signal, "GET"),
      );
    } catch (error) {
      if (error instanceof GameGenerationApiError || (error instanceof DOMException && error.name === "AbortError"))
        throw error;
      return invalidResponse();
    }
  }
  async comparisonAssets(signal?: AbortSignal): Promise<ComparisonAssetChoice[]> {
    const parsed = parseComparisonAssetChoices(
      await this.request("/comparison-change-assets", undefined, signal, "GET"),
    );
    if (!parsed) return invalidResponse();
    return parsed;
  }
  async shapeAssets(signal?: AbortSignal): Promise<ShapeAssetChoice[]> {
    const parsed = parseShapeAssetChoices(
      await this.request("/shape-recognition-assets", undefined, signal, "GET"),
    );
    if (!parsed) return invalidResponse();
    return parsed;
  }
  async matchingAssets(signal?: AbortSignal): Promise<MatchingAssetChoice[]> {
    const parsed = parseMatchingAssetChoices(
      await this.request("/matching-assets", undefined, signal, "GET"),
    );
    if (!parsed) return invalidResponse();
    return parsed;
  }
  async generate(
    input: GenerateGameInput,
    signal?: AbortSignal,
  ): Promise<GeneratedGame> {
    const request = validateGameRequest(input);
    try {
      return parseGeneratedGame(
        await this.request("/generate", request, signal),
        request.gameType,
      );
    } catch (error) {
      if (
        request.gameType === "COUNTING" &&
        error instanceof GameGenerationApiError &&
        error.code === "ASSETS_INSUFFICIENT"
      )
        throw new GameGenerationApiError(
          "Chưa đủ hình ảnh phù hợp. Nếu đếm theo màu, hãy khai báo color cho từng ảnh (ví dụ RED, BLUE) và bổ sung ảnh khác màu để làm hình gây nhiễu.",
          error.status,
          error.code,
        );
      throw error;
    }
  }
  createPreviewReader(
    game: GeneratedGame,
    onUnauthorized?: () => void,
  ): PreviewAssetReader {
    const ids = new Set(getGameContentAssetIds(game.gameContent));
    const access: GeneratedPreviewAccess = game.generation.preview;
    const cache = new Map<string, AssetReadUrl>();
    const inFlight = new Map<string, Promise<AssetReadUrl>>();
    return {
      getReadUrl: async (
        assetId: string,
        force = false,
      ): Promise<AssetReadUrl> => {
        if (!ids.has(assetId))
          throw new GameGenerationApiError(
            "Ảnh không thuộc bản chơi thử này.",
            403,
            "FORBIDDEN",
          );
        if (Date.parse(access.expiresAt) <= Date.now())
          throw new GameGenerationApiError(
            messages.PREVIEW_ACCESS_EXPIRED,
            410,
            "PREVIEW_ACCESS_EXPIRED",
          );
        const cached = cache.get(assetId);
        if (
          !force &&
          cached &&
          Date.parse(cached.expiresAt) > Date.now() + 30000
        )
          return cached;
        const pending = inFlight.get(assetId);
        if (pending) return pending;
        const promise = this.request(
          `/preview-assets/${encodeURIComponent(assetId)}/read-url`,
          { previewToken: access.token },
        )
          .then(parseAssetReadUrl)
          .then((resource) => {
            cache.set(assetId, resource);
            return resource;
          })
          .catch((error) => {
            if (error instanceof GameGenerationApiError && error.status === 401)
              onUnauthorized?.();
            throw error;
          })
          .finally(() => inFlight.delete(assetId));
        inFlight.set(assetId, promise);
        return promise;
      },
    };
  }
}

export interface TimeActivityChoice {
  id: string;
  name: string;
  objectType: string;
  phrase: string;
  image: AssetReadUrl | null;
}
