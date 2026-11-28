import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AssessmentContext,
  AssessmentProfileResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
} from '@lumikids/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  evidenceWindowExpired,
  EXPIRED_EVIDENCE,
} from '../domain/assessment-profile.js';
import {
  assessmentProfileRules as rules,
  isAssessmentAgeGroup,
  type AssessmentAgeGroup,
} from '../domain/assessment-profile-rules.js';

export type AssessmentProfileViewer =
  | { kind: 'teacher'; userId: string; classId: string }
  | { kind: 'guardian'; userId: string }
  | { kind: 'admin' }
  | { kind: 'child'; childId: string };

const assessmentConsent = {
  revokedAt: null,
  scope: { has: 'ASSESSMENT' },
} as const;

function visibleChild(
  childId: string,
  viewer: AssessmentProfileViewer,
): Prisma.ChildWhereInput {
  switch (viewer.kind) {
    case 'teacher':
      return {
        childId,
        enrollments: {
          some: {
            classId: viewer.classId,
            endedAt: null,
            classroom: { teachers: { some: { userId: viewer.userId } } },
            OR: [
              { consent: assessmentConsent },
              { consent: null, child: { origin: 'SCHOOL' } },
            ],
          },
        },
      };
    case 'guardian':
      return {
        childId,
        guardians: { some: { guardianId: viewer.userId } },
        OR: [
          { enrollments: { none: { endedAt: null } } },
          {
            enrollments: {
              some: { endedAt: null, consent: assessmentConsent },
            },
          },
        ],
      };
    case 'admin':
      return {
        childId,
        OR: [
          { origin: 'SCHOOL' },
          {
            enrollments: {
              some: { endedAt: null, consent: assessmentConsent },
            },
          },
        ],
      };
    case 'child':
      return { childId: viewer.childId };
  }
}

function sameScope(
  a: { ageGroup: string; context: string; difficulty: string },
  b: { ageGroup: string; context: string; difficulty: string },
) {
  return (
    a.ageGroup === b.ageGroup &&
    a.context === b.context &&
    a.difficulty === b.difficulty
  );
}

function snapshotView(
  row: {
    windowEnd: Date | null;
    computedAt: Date;
    level: CriterionLevel;
    ruleVersion: string;
    insufficientEvidenceReasons: string[];
  },
  now: Date,
  dependencyExpired = false,
) {
  const windowEnd = row.windowEnd?.toISOString().slice(0, 10) ?? null;
  const expired = evidenceWindowExpired(windowEnd, now) || dependencyExpired;
  return {
    expired,
    view: {
      windowEnd,
      computedAt: row.computedAt.toISOString(),
      level: expired ? ('LEVEL_0' as const) : row.level,
      ruleVersion: row.ruleVersion,
      insufficientEvidenceReasons: expired
        ? [EXPIRED_EVIDENCE]
        : row.insufficientEvidenceReasons,
    },
  };
}

@Injectable()
export class PrismaAssessmentProfileReader {
  constructor(private readonly prisma: PrismaService) {}

  async read(
    viewer: AssessmentProfileViewer,
    childId: string,
    ageGroup?: AssessmentAgeGroup,
    now = new Date(),
  ): Promise<AssessmentProfileResponse> {
    if (viewer.kind === 'child' && viewer.childId !== childId)
      throw new NotFoundException();

    const contexts: AssessmentContext[] =
      viewer.kind === 'guardian' || viewer.kind === 'child'
        ? ['SCHOOL', 'HOME']
        : ['SCHOOL'];

    // Authorization and all three layers come from the same database snapshot.
    return this.prisma.$transaction(
      async (tx) => {
        const child = await tx.child.findFirst({
          where: visibleChild(childId, viewer),
          select: { childId: true },
        });
        if (!child) throw new NotFoundException();

        const base = {
          childId,
          ...(ageGroup ? { ageGroup } : {}),
          context: { in: contexts },
          scopeVersion: rules.scopeVersion,
        };
        const scopeFields = ['ageGroup', 'context', 'difficulty'] as const;
        const orderBy = { computedAt: 'desc' } as const;
        const [criteria, skills, profiles] = await Promise.all([
          tx.criterionState.findMany({
            where: { ...base, ruleVersion: rules.ruleVersions.criterionState },
            orderBy,
            distinct: [...scopeFields, 'criterionCode'],
            omit: { sessionIds: true },
          }),
          tx.skillState.findMany({
            where: { ...base, ruleVersion: rules.ruleVersions.skillState },
            orderBy,
            distinct: [...scopeFields, 'skillCode'],
          }),
          tx.childDevelopmentProfile.findMany({
            where: {
              ...base,
              ruleVersion: rules.ruleVersions.childDevelopmentProfile,
            },
            orderBy,
            distinct: [...scopeFields],
          }),
        ]);

        return {
          childId,
          contexts,
          ruleVersions: rules.ruleVersions,
          scopeVersion: rules.scopeVersion,
          profiles: profiles.flatMap(
            (profile): ChildDevelopmentProfileView[] => {
              if (!isAssessmentAgeGroup(profile.ageGroup)) return [];
              const { ageGroup, context, difficulty, scopeVersion } = profile;
              const bySkill: Readonly<Record<string, readonly string[]>> =
                rules.criteriaByAgeGroup[ageGroup];
              const inScopeCodes = new Set(Object.values(bySkill).flat());
              const profileCriteria = criteria
                .filter(
                  (row) =>
                    sameScope(row, profile) &&
                    inScopeCodes.has(row.criterionCode),
                )
                .map((row) => {
                  const { view, expired } = snapshotView(row, now);
                  return {
                    expired,
                    criterion: {
                      ...view,
                      criterionCode: row.criterionCode,
                      scoreCS: expired ? null : row.scoreCS,
                      evidenceSessionCount: row.evidenceSessionCount,
                      evidenceDayCount: row.evidenceDayCount,
                      evidenceContentSetCount: row.evidenceContentSetCount,
                      evidenceTaskCount: row.evidenceTaskCount,
                      evidenceExclusionReasons: row.evidenceExclusionReasons,
                    },
                  };
                });
              const profileSkills = skills
                .filter(
                  (row) =>
                    sameScope(row, profile) &&
                    Object.hasOwn(bySkill, row.skillCode),
                )
                .map((row) => {
                  const inputs = profileCriteria.filter(({ criterion }) =>
                    bySkill[row.skillCode].includes(criterion.criterionCode),
                  );
                  const { view, expired } = snapshotView(
                    row,
                    now,
                    row.scoreSS !== null &&
                      inputs.some((input) => input.expired),
                  );
                  return {
                    expired,
                    skill: {
                      ...view,
                      skillCode: row.skillCode,
                      scoreSS: expired ? null : row.scoreSS,
                      criterionCount: inputs.filter(
                        ({ criterion }) => criterion.level !== 'LEVEL_0',
                      ).length,
                    },
                  };
                });
              const { view, expired } = snapshotView(
                profile,
                now,
                profile.scoreCDP !== null &&
                  profileSkills.some((input) => input.expired),
              );
              return [
                {
                  ...view,
                  ageGroup,
                  context,
                  difficulty,
                  scopeVersion,
                  scoreCDP: expired ? null : profile.scoreCDP,
                  criteria: profileCriteria.map(({ criterion }) => criterion),
                  skills: profileSkills.map(({ skill }) => skill),
                },
              ];
            },
          ),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
