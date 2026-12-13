import {
  assessmentProfileResponseSchema,
  assessmentTrendResponseSchema,
  recommendationsResponseSchema,
  teacherAssessmentListSchema,
  teacherAssessmentSchema,
  teacherAssessmentDetailSchema,
  allocationPreviewSchema,
  adaptiveAssignmentPreviewSchema,
  createAdaptiveAssignmentSchema,
  assignmentDetailSchema,
  assignmentSummaryListSchema,
  classGroupListSchema,
  classGroupSchema,
  classInviteListSchema,
  classInviteSchema,
  classJoinRequestListSchema,
  classJoinRequestSchema,
  issuedClassInviteSchema,
  createAssignmentSchema,
  ageGroupListSchema,
  adminChildIdsSchema,
  adminChildPageSchema,
  classroomBatchResultSchema,
  initialCodesResultSchema,
  unassignedChildListSchema,
  childProfileSchema,
  classroomChildDetailSchema,
  classroomDetailSchema,
  classroomSummaryListSchema,
  adminClassroomPageSchema,
  classroomTeacherListSchema,
  childLoginLockStateSchema,
  classLoginLockListSchema,
  createdChildIdSchema,
  issuedLoginCodeSchema,
  playHistoryPageSchema,
  schoolYearListSchema,
  schoolYearSchema,
} from "@lumikids/shared";
import type {
  AssessmentDraftMode,
  CreateTeacherAssessmentInput,
  UpdateTeacherAssessmentInput,
  CreateAssignmentInput,
  AdaptiveAssignmentPreviewInput,
  CreateAdaptiveAssignmentInput,
  CreateClassGroupInput,
  DecideReplayInput,
  ExtendAssignmentInput,
  UpdateAssignmentInput,
  UpdateClassGroupInput,
  CreateChildInput,
  CreateClassroomInput,
  CreateClassInviteInput,
  CreateSchoolYearInput,
  UpdateSchoolYearInput,
  UpdateChildInput,
  UpdateClassroomInput,
} from "@lumikids/shared";
import { playHistoryFilterParams } from "./play-history-filter-bar";
import type { PlayHistoryFilters } from "./play-history-filter-bar";

export class ClassroomApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
const fallback: Record<number, string> = {
  401: "Phiên đăng nhập đã hết hạn.",
  403: "Bạn chưa có quyền thực hiện thao tác này.",
  404: "Không tìm thấy dữ liệu, hoặc bạn không phụ trách lớp này.",
  429: "Có quá nhiều yêu cầu. Vui lòng đợi một chút.",
};

/** Admin (`/admin/*`) and teacher (`/teacher/classrooms/*`) classroom endpoints, on the adult session. */
/** Who is reading a class: its teacher, or an admin (read-only, any class). */
export type ClassroomScope = "teacher" | "admin";
export const classPath = (scope: ClassroomScope, classId: string) =>
  `/${scope === "admin" ? "admin" : "teacher"}/classrooms/${encodeURIComponent(classId)}`;

export class ClassroomApi {
  constructor(
    private readonly token: string,
    private readonly unauthorized: () => void,
    private readonly origin = process.env.NEXT_PUBLIC_API_URL ?? "",
  ) {}
  private async request(
    path: string,
    options: { method?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {},
  ): Promise<unknown> {
    if (!this.origin) throw new ClassroomApiError("Chưa cấu hình địa chỉ API.", 0);
    let response: Response;
    try {
      response = await fetch(`${this.origin.replace(/\/$/, "")}/api/v1${path}`, {
        method: options.method ?? "GET",
        credentials: "include",
        cache: "no-store",
        redirect: "error",
        signal: options.signal
          ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs ?? 20000)])
          : AbortSignal.timeout(options.timeoutMs ?? 20000),
        headers: {
          Authorization: `Bearer ${this.token}`,
          ...(options.method && options.method !== "GET" ? { "X-CSRF-Protection": "1" } : {}),
          // A FormData upload sets its own multipart boundary.
          ...(options.body === undefined || options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        },
        ...(options.body === undefined
          ? {}
          : { body: options.body instanceof FormData ? options.body : JSON.stringify(options.body) }),
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ClassroomApiError("Chưa kết nối được máy chủ. Vui lòng thử lại.", 0);
    }
    let envelope: unknown;
    try {
      envelope = await response.json();
    } catch {
      throw new ClassroomApiError("Phản hồi chưa hợp lệ.", response.status);
    }
    if (!response.ok) {
      if (response.status === 401) this.unauthorized();
      const code = record(envelope) && typeof envelope.code === "string" ? envelope.code : undefined;
      // 4xx messages from these endpoints are reviewed Vietnamese text written by the API.
      const message =
        response.status < 500 && ![401, 403].includes(response.status) && record(envelope) && typeof envelope.message === "string"
          ? envelope.message
          : undefined;
      throw new ClassroomApiError(
        message ?? fallback[response.status] ?? "Chưa xử lý được yêu cầu. Vui lòng thử lại.",
        response.status,
        code,
      );
    }
    if (!record(envelope) || envelope.success !== true)
      throw new ClassroomApiError("Phản hồi chưa hợp lệ.", 0);
    return envelope.data;
  }
  /** For feature clients built on the same session (AssignmentApi). */
  raw(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {}) {
    return this.request(path, options);
  }
  private send(path: string, method: string, body?: unknown) {
    return this.request(path, { method, body: body ?? {} });
  }
  private static id(value: string) {
    return encodeURIComponent(value);
  }

  // ---------- Admin ----------
  async ageGroups(signal?: AbortSignal) {
    return ageGroupListSchema.parse(await this.request("/admin/age-groups", { signal }));
  }
  async schoolYears(signal?: AbortSignal) {
    return schoolYearListSchema.parse(await this.request("/admin/school-years", { signal }));
  }
  async createSchoolYear(input: CreateSchoolYearInput) {
    return schoolYearSchema.parse(await this.send("/admin/school-years", "POST", input));
  }
  async updateSchoolYear(schoolYearId: string, input: UpdateSchoolYearInput) {
    return schoolYearSchema.parse(await this.send(`/admin/school-years/${ClassroomApi.id(schoolYearId)}`, "PATCH", input));
  }
  async teachers(signal?: AbortSignal) {
    return classroomTeacherListSchema.parse(await this.request("/admin/teachers", { signal }));
  }
  async teacherOptions(q: string, signal?: AbortSignal) {
    return classroomTeacherListSchema.parse(await this.raw(`/admin/teachers/search?${new URLSearchParams({ q })}`, { signal }));
  }
  async adminClassrooms(params: URLSearchParams, signal?: AbortSignal) {
    return classroomSummaryListSchema.parse(await this.request(`/admin/classrooms?${params}`, { signal }));
  }
  async adminClassroomPage(params: URLSearchParams, signal?: AbortSignal) {
    return adminClassroomPageSchema.parse(await this.raw(`/admin/classrooms/page?${params}`, { signal }));
  }
  async adminClassroom(classId: string, signal?: AbortSignal) {
    return classroomDetailSchema.parse(await this.request(`/admin/classrooms/${ClassroomApi.id(classId)}`, { signal }));
  }
  async createClassroom(input: CreateClassroomInput) {
    return classroomDetailSchema.parse(await this.send("/admin/classrooms", "POST", input));
  }
  async updateClassroom(classId: string, input: UpdateClassroomInput) {
    return classroomDetailSchema.parse(await this.send(`/admin/classrooms/${ClassroomApi.id(classId)}`, "PATCH", input));
  }
  async addTeacher(classId: string, userId: string) {
    return classroomDetailSchema.parse(await this.send(`/admin/classrooms/${ClassroomApi.id(classId)}/teachers`, "POST", { userId }));
  }
  async removeTeacher(classId: string, userId: string) {
    return classroomDetailSchema.parse(
      await this.request(`/admin/classrooms/${ClassroomApi.id(classId)}/teachers/${ClassroomApi.id(userId)}`, { method: "DELETE" }),
    );
  }
  async unassignedChildren(signal?: AbortSignal) {
    return unassignedChildListSchema.parse(await this.request("/admin/children/unassigned", { signal }));
  }
  async createChild(input: CreateChildInput) {
    return classroomDetailSchema.parse(await this.send("/admin/children", "POST", input));
  }
  /** A child profile not yet in a class (classId omitted). */
  async createUnassignedChild(input: { fullName: string; dob: string; gender: "MALE" | "FEMALE" }) {
    return createdChildIdSchema.parse(await this.send("/admin/children", "POST", input));
  }
  async updateChild(childId: string, input: UpdateChildInput) {
    return childProfileSchema.parse(await this.send(`/admin/children/${ClassroomApi.id(childId)}`, "PATCH", input));
  }
  async enrollSchoolChildren(classId: string, childIds: string[]) {
    return classroomBatchResultSchema.parse(await this.send("/admin/children/enrollments/batch", "POST", { classId, childIds }));
  }
  /** One page of the child directory; filters, sorting and paging run on the server. */
  async adminChildren(params: URLSearchParams, signal?: AbortSignal) {
    return adminChildPageSchema.parse(await this.request(`/admin/children?${params}`, { signal }));
  }
  /** Every child matching the filters (capped), with what a batch preview needs. */
  async adminChildIds(params: URLSearchParams) {
    return adminChildIdsSchema.parse(await this.request(`/admin/children/ids?${params}`));
  }
  async setChildrenStatus(childIds: string[], status: "ACTIVE" | "DISABLED", reason: string) {
    return classroomBatchResultSchema.parse(await this.send("/admin/children/status/batch", "POST", { childIds, status, reason }));
  }
  async transferChild(childId: string, classId: string) {
    return classroomDetailSchema.parse(await this.send(`/admin/children/${ClassroomApi.id(childId)}/transfer`, "POST", { classId }));
  }

  // ---------- Teacher ----------
  async myClassrooms(signal?: AbortSignal) {
    return classroomSummaryListSchema.parse(await this.request("/teacher/classrooms", { signal }));
  }
  async myClassroom(classId: string, signal?: AbortSignal) {
    return classroomDetailSchema.parse(await this.request(`/teacher/classrooms/${ClassroomApi.id(classId)}`, { signal }));
  }
  /** FR-4.1 AC-03: the profile over time; teacher path with a class, admin path without. */
  async assessmentTrend(childId: string, signal?: AbortSignal, classId?: string) {
    const path = classId ? classPath("teacher", classId) : "/admin";
    return assessmentTrendResponseSchema.parse(await this.request(`${path}/children/${ClassroomApi.id(childId)}/assessment-profile/trend`, { signal }));
  }
  async assessmentProfile(childId: string, signal?: AbortSignal, classId?: string) {
    const path = classId ? classPath("teacher", classId) : "/admin";
    return assessmentProfileResponseSchema.parse(await this.request(`${path}/children/${ClassroomApi.id(childId)}/assessment-profile`, { signal }));
  }
  /** FR-4.2 suggestions for a child of the teacher's class. */
  async recommendations(classId: string, childId: string, signal?: AbortSignal) {
    return recommendationsResponseSchema.parse(await this.request(`${classPath("teacher", classId)}/children/${ClassroomApi.id(childId)}/recommendations`, { signal }));
  }
  async child(classId: string, childId: string, signal?: AbortSignal, scope: ClassroomScope = "teacher") {
    return classroomChildDetailSchema.parse(
      await this.request(`${classPath(scope, classId)}/children/${ClassroomApi.id(childId)}`, { signal }),
    );
  }
  /** FR-3.1 teacher notes on one child. Only the class teacher reaches these routes. */
  assessmentPath(classId: string, childId: string) {
    return `/teacher/classrooms/${ClassroomApi.id(classId)}/children/${ClassroomApi.id(childId)}/assessments`;
  }
  async assessments(classId: string, childId: string, signal?: AbortSignal) {
    return teacherAssessmentListSchema.parse(await this.request(this.assessmentPath(classId, childId), { signal }));
  }
  async assessment(classId: string, childId: string, assessmentId: string, signal?: AbortSignal) {
    return teacherAssessmentDetailSchema.parse(
      await this.request(`${this.assessmentPath(classId, childId)}/${ClassroomApi.id(assessmentId)}`, { signal }),
    );
  }
  /** FR-3.2: AI-assisted DRAFT notes (SUMMARY: 1 Overall + 3 Skills, or CRITERIA: per criterion). */
  async createAssessmentDrafts(classId: string, childId: string, mode: AssessmentDraftMode = "SUMMARY", ageGroup?: string) {
    const body = (await this.request(
      `/teacher/classrooms/${ClassroomApi.id(classId)}/children/${ClassroomApi.id(childId)}/assessment-drafts`,
      { method: "POST", body: { mode, ageGroup }, timeoutMs: 90000 },
    )) as { created?: unknown; skipped?: unknown };
    return {
      created: teacherAssessmentListSchema.parse(body.created ?? []),
      skipped: Array.isArray(body.skipped)
        ? (body.skipped as {
            failed?:boolean;
            scope?: "CRITERION" | "SKILL" | "OVERALL";
            skillCode?: string | null;
            criterionCode: string;
            label?: string;
            reason: string;
          }[])
        : [],
    };
  }
  async createAssessment(classId: string, childId: string, input: CreateTeacherAssessmentInput) {
    return teacherAssessmentSchema.parse(await this.request(this.assessmentPath(classId, childId), { method: "POST", body: input }));
  }
  async updateAssessment(classId: string, childId: string, assessmentId: string, input: UpdateTeacherAssessmentInput) {
    return teacherAssessmentSchema.parse(
      await this.request(`${this.assessmentPath(classId, childId)}/${ClassroomApi.id(assessmentId)}`, { method: "PATCH", body: input }),
    );
  }
  async publishAssessment(classId: string, childId: string, assessmentId: string, expectedUpdatedAt: string) {
    return teacherAssessmentSchema.parse(
      await this.request(`${this.assessmentPath(classId, childId)}/${ClassroomApi.id(assessmentId)}/publish`, { method: "POST", body: { expectedUpdatedAt } }),
    );
  }
  async deleteAssessment(classId: string, childId: string, assessmentId: string) {
    await this.request(`${this.assessmentPath(classId, childId)}/${ClassroomApi.id(assessmentId)}`, { method: "DELETE" });
  }
  async playHistory(
    classId: string,
    childId: string,
    page: number,
    signal?: AbortSignal,
    scope: ClassroomScope = "teacher",
    filters?: PlayHistoryFilters,
  ) {
    const query = new URLSearchParams({
      page: String(page),
      pageSize: "20",
      ...playHistoryFilterParams(filters),
    });
    return playHistoryPageSchema.parse(
      await this.request(
        `${classPath(scope, classId)}/children/${ClassroomApi.id(childId)}/play-sessions?${query}`,
        { signal },
      ),
    );
  }
  // ---------- Teacher: invitations and join requests ----------
  async invites(classId: string, signal?: AbortSignal) {
    return classInviteListSchema.parse(await this.request(`/teacher/classrooms/${ClassroomApi.id(classId)}/invites`, { signal }));
  }
  async createInvite(classId: string, input: CreateClassInviteInput) {
    return issuedClassInviteSchema.parse(await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/invites`, "POST", input));
  }
  async revokeInvite(classId: string, inviteId: string) {
    return classInviteSchema.parse(
      await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/invites/${ClassroomApi.id(inviteId)}/revoke`, "POST"),
    );
  }
  async joinRequests(classId: string, signal?: AbortSignal, page = 1) {
    return classJoinRequestListSchema.parse(await this.request(`/teacher/classrooms/${ClassroomApi.id(classId)}/join-requests?page=${page}`, { signal }));
  }
  async approveJoinRequests(classId: string, requestIds: string[]) {
    return classroomBatchResultSchema.parse(await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/join-requests/approve-batch`, "POST", { requestIds }));
  }
  async issueInitialCodes(classId: string, childIds: string[]) {
    return initialCodesResultSchema.parse(await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/children/initial-login-codes`, "POST", { childIds }));
  }
  async decideJoinRequest(classId: string, requestId: string, approve: boolean) {
    return classJoinRequestSchema.parse(
      await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/join-requests/${ClassroomApi.id(requestId)}/decision`, "POST", { approve }),
    );
  }

  /** Admin may issue a child's code in any class or at home. */
  /** Child sign-in lock (FR-1.5): Admin locks or unlocks a child in a class; the reason is kept. */
  async childLoginLock(childId: string, signal?: AbortSignal) {
    return childLoginLockStateSchema.parse(await this.request(`/admin/children/${ClassroomApi.id(childId)}/login-lock`, { signal }));
  }
  async lockChildLogin(childId: string, reason: string, invalidateCode: boolean) {
    return childLoginLockStateSchema.parse(await this.send(`/admin/children/${ClassroomApi.id(childId)}/login-lock`, "POST", { reason, invalidateCode }));
  }
  async unlockChildLogin(childId: string, reason: string) {
    return childLoginLockStateSchema.parse(await this.send(`/admin/children/${ClassroomApi.id(childId)}/login-unlock`, "POST", { reason }));
  }
  /** Running locks on children in this class, for the class teacher. */
  async classLoginLocks(classId: string, signal?: AbortSignal) {
    return classLoginLockListSchema.parse(await this.request(`/teacher/classrooms/${ClassroomApi.id(classId)}/login-locks`, { signal }));
  }
  async teacherChildLoginLock(classId: string, childId: string, signal?: AbortSignal) {
    return childLoginLockStateSchema.parse(
      await this.request(`/teacher/classrooms/${ClassroomApi.id(classId)}/children/${ClassroomApi.id(childId)}/login-lock`, { signal }),
    );
  }
  async issueChildCodeAsAdmin(childId: string) {
    return issuedLoginCodeSchema.parse(await this.send(`/admin/children/${ClassroomApi.id(childId)}/login-code`, "POST"));
  }
  async issueLoginCode(classId: string, childId: string) {
    return issuedLoginCodeSchema.parse(
      await this.send(`/teacher/classrooms/${ClassroomApi.id(classId)}/children/${ClassroomApi.id(childId)}/login-code`, "POST"),
    );
  }
}

/** Groups and assignments of one class (teacher; an admin scope only reads list/detail). */
export class AssignmentApi {
  constructor(
    private readonly classrooms: ClassroomApi,
    private readonly classId: string,
    readonly scope: ClassroomScope = "teacher",
  ) {}
  private path(suffix = "") {
    return `${classPath(this.scope, this.classId)}${suffix}`;
  }
  async groups(signal?: AbortSignal) {
    return classGroupListSchema.parse(await this.classrooms.raw(this.path("/groups"), { signal }));
  }
  async createGroup(input: CreateClassGroupInput) {
    return classGroupSchema.parse(await this.classrooms.raw(this.path("/groups"), { method: "POST", body: input }));
  }
  async updateGroup(groupId: string, input: UpdateClassGroupInput) {
    return classGroupSchema.parse(
      await this.classrooms.raw(this.path(`/groups/${encodeURIComponent(groupId)}`), { method: "PATCH", body: input }),
    );
  }
  async deleteGroup(groupId: string) {
    await this.classrooms.raw(this.path(`/groups/${encodeURIComponent(groupId)}`), { method: "DELETE" });
  }
  async list(signal?: AbortSignal, filter = "all", after?: string, date = "") {
    const query = new URLSearchParams({ limit: "21" });
    if (after) query.set("after", after);
    if (filter === "replay") query.set("replay", "pending");
    else if (filter !== "all") query.set("state", filter);
    if (date) {
      query.set("from", new Date(date + "T00:00:00+07:00").toISOString());
      query.set("to", new Date(date + "T23:59:59.999+07:00").toISOString());
    }
    return assignmentSummaryListSchema.parse(await this.classrooms.raw(this.path("/assignments") + "?" + query, { signal }));
  }
  async detail(assignmentId: string, signal?: AbortSignal) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(this.path(`/assignments/${encodeURIComponent(assignmentId)}`), { signal }),
    );
  }
  async create(input: CreateAssignmentInput) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(this.path("/assignments"), { method: "POST", body: createAssignmentSchema.parse(input) }),
    );
  }
  /** ADAPTIVE: the version each recipient would get for each activity (nothing is written). */
  async previewAdaptive(input: AdaptiveAssignmentPreviewInput, signal?: AbortSignal) {
    return allocationPreviewSchema.parse(
      await this.classrooms.raw(`${classPath("teacher", this.classId)}/adaptive-assignments/preview`, {
        method: "POST",
        body: adaptiveAssignmentPreviewSchema.parse(input),
        signal,
      }),
    );
  }
  async createAdaptive(input: CreateAdaptiveAssignmentInput) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(`${classPath("teacher", this.classId)}/adaptive-assignments`, {
        method: "POST",
        body: createAdaptiveAssignmentSchema.parse(input),
      }),
    );
  }
  async update(assignmentId: string, input: UpdateAssignmentInput) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(this.path(`/assignments/${encodeURIComponent(assignmentId)}`), { method: "PATCH", body: input }),
    );
  }
  async extend(assignmentId: string, input: ExtendAssignmentInput) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(this.path(`/assignments/${encodeURIComponent(assignmentId)}/extend`), { method: "POST", body: input }),
    );
  }
  async decide(assignmentId: string, requestId: string, input: DecideReplayInput) {
    return assignmentDetailSchema.parse(
      await this.classrooms.raw(
        this.path(`/assignments/${encodeURIComponent(assignmentId)}/replay-requests/${encodeURIComponent(requestId)}/decision`),
        { method: "POST", body: input },
      ),
    );
  }
}

export function classroomError(error: unknown) {
  return error instanceof ClassroomApiError ? error.message : "Chưa xử lý được yêu cầu. Vui lòng thử lại.";
}
