import { Injectable } from '@nestjs/common';
import { ageGroupAccepts, ageInMonths, versionLabel, vietnamDate } from '@lumikids/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  isAssessmentAgeGroup,
  type AssessmentAgeGroup,
} from '../../evaluation-profile/domain/assessment-profile-rules.js';
import type { CandidateActivity } from '../domain/recommendations.js';

type Context = 'SCHOOL' | 'HOME';

const byCode = (a: string, b: string) =>
  a.localeCompare(b, 'en', { numeric: true });

/** Read-only queries behind activity suggestions. */
@Injectable()
export class PrismaRecommendationSources {
  constructor(private readonly prisma: PrismaService) {}

  /** The age group that accepts the child today (Vietnam calendar day), as "min-max". */
  async currentAgeGroup(
    childId: string,
    now: Date,
  ): Promise<AssessmentAgeGroup | null> {
    const child = await this.prisma.child.findUnique({
      where: { childId },
      select: { dob: true },
    });
    if (!child) return null;
    const months = ageInMonths(child.dob, vietnamDate(now));
    const groups = await this.prisma.ageGroup.findMany({
      select: { minAge: true, maxAge: true },
    });
    const group = groups.find((item) => ageGroupAccepts(item, months));
    const label = group ? `${group.minAge}-${group.maxAge}` : null;
    return isAssessmentAgeGroup(label) ? label : null;
  }

  /** Active versions for the age group, scored on one of the criteria (any difficulty). */
  async candidates(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup,
    criterionCodes: readonly string[],
    contexts: readonly Context[],
    assigned: ReadonlySet<string>,
  ): Promise<CandidateActivity[]> {
    const [minAge, maxAge] = ageGroup.split('-').map(Number);
    const versions = await tx.activityVersion.findMany({
      where: {
        status: 'ACTIVE',
        ageGroup: { minAge, maxAge },
        criterions: { some: { criterionCode: { in: [...criterionCodes] } } },
      },
      orderBy: [{ activityId: 'asc' }, { versionNumber: 'desc' }],
      select: {
        versionId: true,
        activityId: true,
        difficulty: true,
        gameType: true,
        versionNumber: true,
        activity: { select: { name: true } },
        criterions: { select: { criterionCode: true } },
      },
    });
    const played = await tx.playSession.groupBy({
      by: ['versionId'],
      where: {
        childId,
        versionId: { in: versions.map((v) => v.versionId) },
        context: { in: [...contexts] },
      },
      _max: { startedAt: true },
    });
    const lastPlayed = new Map(
      played.map((row) => [row.versionId, row._max.startedAt]),
    );

    return versions.flatMap((version) => {
      // A version is scored on one criterion; legacy versions use the smallest code.
      const criterionCode = version.criterions
        .map((c) => c.criterionCode)
        .sort(byCode)[0];
      if (!criterionCode || !criterionCodes.includes(criterionCode)) return [];
      return [
        {
          versionId: version.versionId,
          activityId: version.activityId,
          gameName: versionLabel(version.activity.name, version.versionNumber),
          gameType: version.gameType,
          difficulty: version.difficulty,
          criterionCode,
          lastPlayedAt: lastPlayed.get(version.versionId) ?? null,
          alreadyAssigned: assigned.has(version.versionId),
        },
      ];
    });
  }

  /** Latest completed, scored session per criterion within the age group. */
  async lastPracticed(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup,
    criterionCodes: readonly string[],
    contexts: readonly Context[],
  ): Promise<Map<string, Date>> {
    const rows = await tx.playSession.findMany({
      where: {
        childId,
        ageGroup,
        status: 'COMPLETED',
        context: { in: [...contexts] },
        evaluation: { criterionCode: { in: [...criterionCodes] } },
      },
      select: { endedAt: true, evaluation: { select: { criterionCode: true } } },
    });
    const latest = new Map<string, Date>();
    for (const { endedAt, evaluation } of rows) {
      if (!endedAt || !evaluation) continue;
      const previous = latest.get(evaluation.criterionCode);
      if (!previous || endedAt > previous)
        latest.set(evaluation.criterionCode, endedAt);
    }
    return latest;
  }
}
