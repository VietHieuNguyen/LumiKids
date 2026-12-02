import {
  allocationPreviewSchema,
  childLoginLockStateSchema,
  createAdaptiveFamilyActivitySchema,
  assessmentProfileResponseSchema,
  assessmentTrendResponseSchema,
  recommendationsResponseSchema,
  familyActivityListSchema,
  familyActivitySchema,
  familyChildListSchema,
  familyChildSchema,
  guardianNotificationListSchema,
  invitePreviewSchema,
  issuedLoginCodeSchema,
  markAllNotificationsReadResponseSchema,
  markNotificationReadResponseSchema,
  playHistoryPageSchema,
  teacherAssessmentListSchema,
  SHARING_CONSENT_VERSION,
} from "@lumikids/shared";
import { supportGrantListSchema, supportGrantSchema } from "@lumikids/shared";
import type { AllocationOverride, CreateFamilyActivityInput, CreateFamilyChildInput, UpdateFamilyChildInput } from "@lumikids/shared";
import type { ClassroomApi } from "../classrooms/api";
import { playHistoryFilterParams } from "../classrooms/play-history-filter-bar";
import type { PlayHistoryFilters } from "../classrooms/play-history-filter-bar";

const id = (value: string) => encodeURIComponent(value);

/** The guardian's area (`/family`), on the same adult session as the staff screens. */
export class FamilyApi {
  constructor(private readonly api: ClassroomApi) {}
  async children(signal?: AbortSignal) {
    return familyChildListSchema.parse(await this.api.raw("/family/children", { signal }));
  }
  async createChild(input: CreateFamilyChildInput) {
    return familyChildSchema.parse(await this.api.raw("/family/children", { method: "POST", body: input }));
  }
  async updateChild(childId: string, input: UpdateFamilyChildInput) {
    return familyChildSchema.parse(await this.api.raw(`/family/children/${id(childId)}`, { method: "PATCH", body: input }));
  }
  async issueLoginCode(childId: string) {
    return issuedLoginCodeSchema.parse(await this.api.raw(`/family/children/${id(childId)}/login-code`, { method: "POST", body: {} }));
  }
  async childLoginLock(childId: string, signal?: AbortSignal) {
    return childLoginLockStateSchema.parse(
      await this.api.raw(`/family/children/${id(childId)}/login-lock`, { signal }),
    );
  }
  async lockChildLogin(childId: string, reason: string) {
    return childLoginLockStateSchema.parse(
      await this.api.raw(`/family/children/${id(childId)}/login-lock`, { method: "POST", body: { reason } }),
    );
  }
  async unlockChildLogin(childId: string) {
    return childLoginLockStateSchema.parse(
      await this.api.raw(`/family/children/${id(childId)}/login-unlock`, { method: "POST", body: {} }),
    );
  }
  async assessmentTrend(childId: string, signal?: AbortSignal) {
    return assessmentTrendResponseSchema.parse(await this.api.raw(`/family/children/${id(childId)}/assessment-profile/trend`, { signal }));
  }
  async assessmentProfile(childId: string, signal?: AbortSignal) {
    return assessmentProfileResponseSchema.parse(await this.api.raw(`/family/children/${id(childId)}/assessment-profile`, { signal }));
  }
  /** FR-4.2 suggestions; the guardian confirms with a family pick. */
  async recommendations(childId: string, signal?: AbortSignal) {
    return recommendationsResponseSchema.parse(await this.api.raw(`/family/children/${id(childId)}/recommendations`, { signal }));
  }
  async playHistory(
    childId: string,
    page: number,
    signal?: AbortSignal,
    scope: "LIBRARY" | "FAMILY" = "LIBRARY",
    filters?: PlayHistoryFilters,
  ) {
    const query = new URLSearchParams({
      page: String(page),
      pageSize: "20",
      scope,
      ...playHistoryFilterParams(filters),
    });
    return playHistoryPageSchema.parse(await this.api.raw(`/family/children/${id(childId)}/play-sessions?${query}`, { signal }));
  }
  /** FR-4.3: the teacher's published notes only; drafts never reach the family. */
  async teacherNotes(childId: string, signal?: AbortSignal) {
    return teacherAssessmentListSchema.parse(await this.api.raw(`/family/children/${id(childId)}/teacher-notes`, { signal }));
  }
  /** Privacy: the guardian decides whether support staff may see this home child, and for how long. */
  async supportGrants(childId: string, signal?: AbortSignal) {
    return supportGrantListSchema.parse(await this.api.raw(`/family/children/${id(childId)}/support-grants`, { signal }));
  }
  async grantSupport(childId: string, hours: number) {
    return supportGrantSchema.parse(await this.api.raw(`/family/children/${id(childId)}/support-grants`, { method: "POST", body: { hours } }));
  }
  async revokeSupport(childId: string, grantId: string) {
    return supportGrantSchema.parse(await this.api.raw(`/family/children/${id(childId)}/support-grants/${id(grantId)}/revoke`, { method: "POST", body: {} }));
  }
  async activities(childId: string, signal?: AbortSignal) {
    return familyActivityListSchema.parse(await this.api.raw(`/family/children/${id(childId)}/activities`, { signal }));
  }
  async createActivity(childId: string, input: CreateFamilyActivityInput) {
    return familyActivitySchema.parse(await this.api.raw(`/family/children/${id(childId)}/activities`, { method: "POST", body: input }));
  }
  /** The version the child would get for each activity, at their ADAPT-1 level (nothing is written). */
  async previewAdaptive(childId: string, activityIds: string[], signal?: AbortSignal) {
    return allocationPreviewSchema.parse(
      await this.api.raw(`/family/children/${id(childId)}/adaptive-activities/preview`, { method: "POST", body: { activityIds }, signal }),
    );
  }
  async createAdaptive(childId: string, input: { title: string; activityIds: string[]; dueAt: string | null; overrides: AllocationOverride[] }) {
    return familyActivitySchema.parse(
      await this.api.raw(`/family/children/${id(childId)}/adaptive-activities`, {
        method: "POST",
        body: createAdaptiveFamilyActivitySchema.parse(input),
      }),
    );
  }
  async cancelActivity(childId: string, assignmentId: string) {
    await this.api.raw(`/family/children/${id(childId)}/activities/${id(assignmentId)}/cancel`, { method: "POST", body: {} });
  }
  async leaveClass(childId: string) {
    return familyChildSchema.parse(await this.api.raw(`/family/children/${id(childId)}/leave-class`, { method: "POST", body: {} }));
  }
  async previewInvite(code: string, signal?: AbortSignal) {
    return invitePreviewSchema.parse(await this.api.raw("/family/invites/preview", { method: "POST", body: { code }, signal }));
  }
  async requestJoin(code: string, childId: string) {
    return familyChildSchema.parse(
      await this.api.raw("/family/join-requests", {
        method: "POST",
        body: { code, childId, consentVersion: SHARING_CONSENT_VERSION, consentAccepted: true },
      }),
    );
  }
  async notifications(limit = 20, signal?: AbortSignal) {
    return guardianNotificationListSchema.parse(
      await this.api.raw(`/family/notifications?limit=${limit}`, { signal }),
    );
  }
  async markNotificationRead(notificationId: string) {
    return markNotificationReadResponseSchema.parse(
      await this.api.raw(`/family/notifications/${id(notificationId)}/read`, {
        method: "PATCH",
        body: {},
      }),
    );
  }
  async markAllNotificationsRead() {
    return markAllNotificationsReadResponseSchema.parse(
      await this.api.raw("/family/notifications/read-all", { method: "POST", body: {} }),
    );
  }
}

/** "ABCDE-FGHJK", or the code inside a pasted `…/family/join?code=…` link. */
export function inviteCodeFrom(input: string): string {
  const trimmed = input.trim();
  const fromLink = /[?&]code=([^&#\s]+)/.exec(trimmed);
  return (fromLink ? decodeURIComponent(fromLink[1]) : trimmed).toUpperCase();
}

export const relationshipLabels = { MOTHER: "Mẹ", FATHER: "Bố", GRANDPARENT: "Ông / bà", OTHER: "Người giám hộ" } as const;
export const consentScopeLabels = {
  PROFILE: "Họ tên, ngày sinh và giới tính của con",
  PLAY_RESULTS: "Các lượt chơi và kết quả từng lượt",
  ASSESSMENT: "Điểm đánh giá theo chỉ số của từng lượt chơi",
} as const;
