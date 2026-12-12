import type { Prisma } from '../../generated/prisma/client.js';

export const teacherAssessmentConsent = {
  revokedAt: null,
  scope: { hasEvery: ['PLAY_RESULTS', 'ASSESSMENT'] },
};

// A school-created profile can have no consent record. A revoked consent
// must never fall back to this school-only exception.
export function teacherPlayEnrollment(classId: string, assessment = false) {
  return {
    classId,
    endedAt: null,
    OR: [
      { consent: null, child: { origin: 'SCHOOL' } },
      { consent: assessment ? teacherAssessmentConsent : { revokedAt: null, scope: { has: 'PLAY_RESULTS' } } },
    ],
  } satisfies Prisma.ClassroomEnrollmentWhereInput;
}
