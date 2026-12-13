import { lessonAiDraftSchema, lessonAiRewriteSchema, lessonImportResultSchema, lessonPlanListSchema, lessonPlanSchema } from "@lumikids/shared";
import type { CreateLessonPlanInput, LessonAiDraftRequestInput, LessonAiRewriteRequestInput, SaveLessonPlanInput } from "@lumikids/shared";
import type { ClassroomApi } from "../classrooms/api";

/** A little over the API's own 30-second limit, so its answer arrives before the browser gives up. */
const AI_TIMEOUT_MS = 35000;
const id = (value: string) => encodeURIComponent(value);

/** The teacher's own lesson plans (`/teacher/lesson-plans`). */
export class LessonPlanApi {
  constructor(private readonly api: ClassroomApi) {}
  async list(params: URLSearchParams, signal?: AbortSignal) {
    const query=new URLSearchParams(params);
    const items=new Map<string,ReturnType<typeof lessonPlanListSchema.parse>[number]>();
    const cursors=new Set<string>();
    for(;;){
      const page=lessonPlanListSchema.parse(await this.api.raw(`/teacher/lesson-plans?${query}`,{signal}));
      for(const plan of page)items.set(plan.lessonPlanId,plan);
      if(page.length<50)return Array.from(items.values());
      const after=page[page.length-1].lessonPlanId;
      if(cursors.has(after))throw new Error("Danh sách giáo án đã thay đổi. Vui lòng tải lại.");
      cursors.add(after);
      query.set("after",after);
    }
  }
  async detail(lessonPlanId: string, signal?: AbortSignal) {
    return lessonPlanSchema.parse(await this.api.raw(`/teacher/lesson-plans/${id(lessonPlanId)}`, { signal }));
  }
  /** UC-AI-07: the API reads the file (PDF, DOCX, Markdown or text); the teacher reviews the text before saving. */
  async importFile(file: File) {
    const body = new FormData();
    body.append("file", file);
    return lessonImportResultSchema.parse(await this.api.raw("/teacher/lesson-plans/import", { method: "POST", body }));
  }
  /** UC-AI-01: returns a draft to review; nothing is saved. */
  async aiDraft(input: LessonAiDraftRequestInput, signal?: AbortSignal) {
    return lessonAiDraftSchema.parse(
      await this.api.raw("/teacher/lesson-plans/ai-draft", { method: "POST", body: input, signal, timeoutMs: AI_TIMEOUT_MS }),
    );
  }
  /** UC-AI-02: returns a new text for one part; the plan is not changed. */
  async aiRewrite(lessonPlanId: string, input: LessonAiRewriteRequestInput, signal?: AbortSignal) {
    return lessonAiRewriteSchema.parse(
      await this.api.raw(`/teacher/lesson-plans/${id(lessonPlanId)}/ai-rewrite`, { method: "POST", body: input, signal, timeoutMs: AI_TIMEOUT_MS }),
    );
  }
  async create(input: CreateLessonPlanInput) {
    return lessonPlanSchema.parse(await this.api.raw("/teacher/lesson-plans", { method: "POST", body: input }));
  }
  async save(lessonPlanId: string, input: SaveLessonPlanInput) {
    return lessonPlanSchema.parse(await this.api.raw(`/teacher/lesson-plans/${id(lessonPlanId)}`, { method: "PUT", body: input }));
  }
  async duplicate(lessonPlanId: string) {
    return lessonPlanSchema.parse(await this.api.raw(`/teacher/lesson-plans/${id(lessonPlanId)}/duplicate`, { method: "POST", body: {} }));
  }
  async remove(lessonPlanId: string) {
    await this.api.raw(`/teacher/lesson-plans/${id(lessonPlanId)}`, { method: "DELETE" });
  }
}

export const lessonStatusLabels = { DRAFT: "Bản nháp", COMPLETE: "Hoàn thành" } as const;
export const lessonStatusTones = { DRAFT: "amber", COMPLETE: "green" } as const;
