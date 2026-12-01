import { Injectable } from '@nestjs/common';
import type { RecommendationsResponse } from '@lumikids/shared';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { AssignmentsService } from '../../learning-content/assignments.service.js';
import { assessmentProfileRules as profileRules } from '../../evaluation-profile/domain/assessment-profile-rules.js';
import {
  PrismaAssessmentProfileReader,
  type AssessmentProfileViewer,
} from '../../evaluation-profile/infrastructure/prisma-assessment-profile-reader.js';
import { adaptiveRules } from '../domain/adaptive-rules.js';
import { recommendActivities } from '../domain/recommendations.js';
import { PrismaAdaptiveStates } from '../infrastructure/prisma-adaptive-states.js';
import { PrismaRecommendationSources } from '../infrastructure/prisma-recommendation-sources.js';

/**
 * FR-4.2: up to three activities for the child's weakest criteria, each with a version at the
 * ADAPT-1 target difficulty. Assigning one runs the adaptive allocation, which picks the version. Access and the contexts the viewer may see come from the assessment profile reader,
 * so suggestions never draw on home practice the viewer could not see. Nothing is assigned here:
 * a teacher assigns through the class flow, a guardian through a family pick (FR-4.2 AC-03).
 */
@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: PrismaAssessmentProfileReader,
    private readonly adaptive: PrismaAdaptiveStates,
    private readonly sources: PrismaRecommendationSources,
    private readonly assignments: AssignmentsService,
  ) {}

  async read(
    viewer: AssessmentProfileViewer,
    childId: string,
    now = new Date(),
  ): Promise<RecommendationsResponse> {
    const ageGroup = await this.sources.currentAgeGroup(childId, now);
    // The profile read is the access check (404 for a child outside the viewer's scope).
    const profile = await this.profiles.read(
      viewer,
      childId,
      ageGroup ?? undefined,
      now,
    );
    const base = {
      childId,
      ageGroup,
      ruleVersion: adaptiveRules.ruleVersion,
      generatedAt: now.toISOString(),
      contexts: profile.contexts,
    };
    if (!ageGroup) return { ...base, recommendations: [], targets: [] };

    const bySkill: Readonly<Record<string, readonly string[]>> =
      profileRules.criteriaByAgeGroup[ageGroup];
    const codes = profileRules.skillCodes.flatMap((code) => bySkill[code]);
    const criteria =
      profile.profiles.find((item) => item.ageGroup === ageGroup)?.criteria ??
      [];
    const scope = { childId, ageGroup };
    // The same gate the child's game list uses (open class assignment or family pick).
    const assigned = await this.assignments.playableVersionIds(childId);

    return this.prisma.$transaction(
      async (tx) => {
        const [targets, lastPracticed, candidates] = await Promise.all([
          this.adaptive.compute(tx, scope, codes, profile.contexts, now),
          this.sources.lastPracticed(
            tx,
            childId,
            ageGroup,
            codes,
            profile.contexts,
          ),
          this.sources.candidates(
            tx,
            childId,
            ageGroup,
            codes,
            profile.contexts,
            assigned,
          ),
        ]);
        const standings = codes.map((criterionCode) => {
          const state = criteria.find(
            (item) => item.criterionCode === criterionCode,
          );
          return {
            criterionCode,
            level: state?.level ?? ('LEVEL_0' as const),
            scoreCS: state?.scoreCS ?? null,
            lastPracticedAt: lastPracticed.get(criterionCode) ?? null,
          };
        });
        const targetMap = new Map(
          targets.map((target) => [target.criterionCode, target]),
        );
        return {
          ...base,
          recommendations: recommendActivities(
            standings,
            targetMap,
            candidates,
            now,
          ),
          targets: targets.map((target) => ({
            criterionCode: target.criterionCode,
            targetDifficulty: target.targetDifficulty,
            decision: target.decision,
            previousDifficulty: target.previousDifficulty,
            changedAt: target.changedAt?.toISOString() ?? null,
            reason: target.reason,
            evidenceSessionIds: target.sessionIds,
          })),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
