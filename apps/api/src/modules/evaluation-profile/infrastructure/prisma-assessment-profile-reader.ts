import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ageInMonths,
  vietnamDate,
  gameContentSchema,
  getGameContentAssetIds,
  versionLabel,
  withLegacyInstruction,
} from '@lumikids/shared';
import type {
  AssessmentContext,
  AssessmentProfileResponse,
  AssessmentTrendResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
  EvidenceGame,
  GameDifficulty,
  GameType,
} from '@lumikids/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { teacherAssessmentConsent, teacherPlayEnrollment } from '../../classrooms/teacher-play-access.js';
import {
  evidenceWindowExpired,
  evidenceWindowStart,
  EXPIRED_EVIDENCE,
  localDay,
  type EvidenceBreakdown,
} from '../domain/assessment-profile.js';
import {
  assessmentProfileRules as rules,
  isAssessmentAgeGroup,
  type AssessmentAgeGroup,
} from '../domain/assessment-profile-rules.js';
import { assessmentTrend, trendRules } from '../domain/assessment-trend.js';
import {
  PrismaAssessmentSnapshots,
  readBreakdown,
} from './prisma-assessment-snapshots.js';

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
            ...teacherPlayEnrollment(viewer.classId, true),
            classroom: { teachers: { some: { userId: viewer.userId } } },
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

/** Common shape of a stored snapshot row and a profile computed on read. */
interface SnapshotRow {
  ageGroup: string;
  windowEnd: Date | null;
  computedAt: Date;
  level: CriterionLevel;
  ruleVersion: string;
  scopeVersion: string;
  insufficientEvidenceReasons: string[];
}
interface CriterionRow extends SnapshotRow {
  criterionCode: string;
  scoreCS: number | null;
  evidenceSessionCount: number;
  evidenceDayCount: number;
  evidenceContentSetCount: number;
  evidenceTaskCount: number;
  evidenceExclusionReasons: string[];
  evidenceBreakdown: Prisma.JsonValue | EvidenceBreakdown | null;
  sessionIds?: readonly string[];
}
interface SessionGameSummary {
  versionId: string;
  name: string;
  gameType: GameType;
  difficulty: GameDifficulty;
  coverAssetId: string | null;
}
type SessionGameMap = ReadonlyMap<string, SessionGameSummary>;
const difficultyRank: Record<GameDifficulty, number> = {
  EASY: 0,
  MEDIUM: 1,
  HARD: 2,
};

function extractCoverAssetId(content: unknown): string | null {
  const parsed = gameContentSchema.safeParse(withLegacyInstruction(content));
  if (!parsed.success) return null;
  return getGameContentAssetIds(parsed.data)[0] ?? null;
}

function aggregateEvidenceGames(
  sessionIds: readonly string[] | undefined,
  sessionGames: SessionGameMap,
): EvidenceGame[] {
  if (!sessionIds?.length || sessionGames.size === 0) return [];
  const grouped = new Map<string, EvidenceGame>();
  for (const sessionId of sessionIds) {
    const game = sessionGames.get(sessionId);
    if (!game) continue;
    const key = `${game.versionId}:${game.difficulty}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.sessionCount += 1;
    } else {
      grouped.set(key, { ...game, sessionCount: 1 });
    }
  }
  return [...grouped.values()].sort(
    (a, b) =>
      difficultyRank[a.difficulty] - difficultyRank[b.difficulty] ||
      b.sessionCount - a.sessionCount ||
      a.name.localeCompare(b.name, 'vi'),
  );
}
interface SkillRow extends SnapshotRow {
  skillCode: string;
  scoreSS: number | null;
}
interface ProfileRow extends SnapshotRow {
  scoreCDP: number | null;
}
interface ProfileRows {
  criteria: CriterionRow[];
  skills: SkillRow[];
  profiles: ProfileRow[];
}
type LastSufficient = {
  level: CriterionLevel;
  score: number;
  computedAt: string;
} | null;
/** Latest sufficient result per layer, keyed `${ageGroup}/${code}` ("" for the profile). */
type LastSufficientMap = ReadonlyMap<string, LastSufficient>;
const noHistory: LastSufficientMap = new Map();

function lastSufficientEntry(
  key: string,
  level: CriterionLevel,
  score: number | null,
  computedAt: Date,
): [string, LastSufficient][] {
  return score === null || level === 'LEVEL_0'
    ? []
    : [[key, { level, score, computedAt: computedAt.toISOString() }]];
}

function snapshotView(row: SnapshotRow, now: Date, dependencyExpired = false) {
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

/**
 * A recomputed criterion is listed only if it ever had evidence, as a stored profile lists only
 * criteria with snapshots; criteria never played stay out instead of showing as empty rows.
 */
function hadEvidence(criterion: {
  windowEnd: string | null;
  evidenceExclusionReasons: readonly string[];
}): boolean {
  return (
    criterion.windowEnd !== null || criterion.evidenceExclusionReasons.length > 0
  );
}

function toRowDate<T extends { windowEnd: string | null }>(snapshot: T) {
  return {
    ...snapshot,
    windowEnd: snapshot.windowEnd ? new Date(snapshot.windowEnd) : null,
  };
}

function profileViews(
  rows: ProfileRows,
  now: Date,
  history: LastSufficientMap,
  sessionGames: SessionGameMap,
): ChildDevelopmentProfileView[] {
  const last = (key: string) => history.get(key) ?? null;
  return rows.profiles.flatMap((profile): ChildDevelopmentProfileView[] => {
    const { ageGroup, scopeVersion } = profile;
    if (!isAssessmentAgeGroup(ageGroup)) return [];
    const bySkill: Readonly<Record<string, readonly string[]>> =
      rules.criteriaByAgeGroup[ageGroup];
    const inScopeCodes = new Set(Object.values(bySkill).flat());
    const profileCriteria = rows.criteria
      .filter(
        (row) =>
          row.ageGroup === ageGroup && inScopeCodes.has(row.criterionCode),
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
            evidenceBreakdown: readBreakdown(row.evidenceBreakdown),
            evidenceGames: expired
              ? []
              : aggregateEvidenceGames(row.sessionIds, sessionGames),
            lastSufficient: last(`${ageGroup}/${row.criterionCode}`),
          },
        };
      });
    const profileSkills = rows.skills
      .filter(
        (row) =>
          row.ageGroup === ageGroup && Object.hasOwn(bySkill, row.skillCode),
      )
      .map((row) => {
        const inputs = profileCriteria.filter(({ criterion }) =>
          bySkill[row.skillCode].includes(criterion.criterionCode),
        );
        const { view, expired } = snapshotView(
          row,
          now,
          row.scoreSS !== null && inputs.some((input) => input.expired),
        );
        return {
          expired,
          skill: {
            ...view,
            skillCode: row.skillCode,
            scoreSS: expired ? null : row.scoreSS,
            lastSufficient: last(`${ageGroup}/${row.skillCode}`),
            criterionCount: inputs.filter(
              ({ criterion }) => criterion.level !== 'LEVEL_0',
            ).length,
          },
        };
      });
    const { view, expired } = snapshotView(
      profile,
      now,
      profile.scoreCDP !== null && profileSkills.some((input) => input.expired),
    );
    return [
      {
        ...view,
        ageGroup,
        scopeVersion,
        scoreCDP: expired ? null : profile.scoreCDP,
        lastSufficient: last(`${ageGroup}/`),
        criteria: profileCriteria.map(({ criterion }) => criterion),
        skills: profileSkills.map(({ skill }) => skill),
      },
    ];
  });
}

@Injectable()
export class PrismaAssessmentProfileReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: PrismaAssessmentSnapshots,
  ) {}

  /** Both periods use one authorized, consistent set of scored plays and the same rule set. */
  async readDraftWindows(
    viewer: Extract<AssessmentProfileViewer, { kind: 'teacher' }>,
    childId: string,
    requestedGroup?: AssessmentAgeGroup,
    now = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      const child = await tx.child.findFirst({
        where: visibleChild(childId, viewer),
        select: { dob: true, status: true },
      });
      if (!child) throw new NotFoundException();
      if (child.status !== 'ACTIVE') throw new NotFoundException();
      const years = Math.floor(ageInMonths(child.dob, vietnamDate(now)) / 12);
      const ageGroup = requestedGroup ?? `${years}-${years + 1}`;
      if (!isAssessmentAgeGroup(ageGroup)) return null;
      const contexts: AssessmentContext[] = await this.homeHidden(tx, viewer, childId)
        ? ['SCHOOL'] : ['SCHOOL', 'HOME'];
      const scope = { childId, ageGroup };
      const day = 86_400_000;
      const duration = rules.evidence.windowDays * day;
      const start = evidenceWindowStart(now);
      const rows = await this.snapshots.evidence(tx, scope, now, new Date(start - duration));
      const window = (from: number, until: Date) => {
        const plays = rows.filter((row) => row.completedAt && +row.completedAt >= from && row.completedAt <= until);
        const batch = this.snapshots.calculateProfile(scope, contexts, until, plays);
        const used = new Set(batch.criteria.flatMap((row) => row.sessionIds));
        const sessions = plays.flatMap((row) =>
          used.has(row.sessionId) && row.completedAt && row.context ? [{
            sessionId: row.sessionId, criterionCode: row.criterionCode,
            completedAt: row.completedAt.toISOString(), context: row.context,
            score: row.score, ruleVersion: row.ruleVersion,
          }] : [],
        ).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
        return {
          ...batch.profile, ageGroup, skills: batch.skills, criteria: batch.criteria,
          sessions, periodStart: localDay(from), periodEnd: localDay(until),
        };
      };
      return { contexts, current: window(start, now), previous: window(start - duration, new Date(start - 1)) };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async read(
    viewer: AssessmentProfileViewer,
    childId: string,
    ageGroup?: AssessmentAgeGroup,
    now = new Date(),
  ): Promise<AssessmentProfileResponse> {
    if (viewer.kind === 'child' && viewer.childId !== childId)
      throw new NotFoundException();

    // Authorization and all three layers come from the same database snapshot.
    return this.prisma.$transaction(
      async (tx) => {
        const child = await tx.child.findFirst({
          where: visibleChild(childId, viewer),
          select: { childId: true },
        });
        if (!child) throw new NotFoundException();

        const contexts: AssessmentContext[] = (await this.homeHidden(
          tx,
          viewer,
          childId,
        ))
          ? ['SCHOOL']
          : ['SCHOOL', 'HOME'];
        const combined = contexts.length === 2;
        const rows = combined
          ? await this.currentRows(tx, childId, ageGroup, now)
          : await this.schoolOnlyRows(tx, childId, ageGroup, now);
        // Earlier results include home practice, so they are shown only with the combined profile.
        const history = combined
          ? await this.lastSufficient(tx, childId, ageGroup)
          : noHistory;
        const sessionGames = await this.playedGamesBySession(tx, rows.criteria);

        return {
          childId,
          contexts,
          ruleVersions: rules.ruleVersions,
          scopeVersion: rules.scopeVersion,
          profiles: profileViews(rows, now, history, sessionGames),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  /**
   * FR-4.1 AC-03: the profile over time for each age group the child has scored sessions in. The
   * same access check and visible contexts as `read`; computed on read, nothing is written.
   */
  async trend(
    viewer: AssessmentProfileViewer,
    childId: string,
    ageGroup?: AssessmentAgeGroup,
    now = new Date(),
  ): Promise<AssessmentTrendResponse> {
    if (viewer.kind === 'child') throw new NotFoundException();
    return this.prisma.$transaction(
      async (tx) => {
        const child = await tx.child.findFirst({
          where: visibleChild(childId, viewer),
          select: { childId: true },
        });
        if (!child) throw new NotFoundException();
        const contexts: AssessmentContext[] = (await this.homeHidden(
          tx,
          viewer,
          childId,
        ))
          ? ['SCHOOL']
          : ['SCHOOL', 'HOME'];
        const groups = await tx.playSession.findMany({
          where: {
            childId,
            status: 'COMPLETED',
            evaluation: { isNot: null },
            context: { in: contexts },
            ...(ageGroup ? { ageGroup } : {}),
          },
          distinct: ['ageGroup'],
          select: { ageGroup: true },
        });
        const trends = [];
        for (const { ageGroup: group } of groups) {
          if (!isAssessmentAgeGroup(group)) continue;
          const scope = { childId, ageGroup: group };
          const evidence = await this.snapshots.evidence(tx, scope, now);
          const versionIds = [...new Set(evidence.map((row) => row.versionId))];
          const versionRows =
            versionIds.length > 0
              ? await tx.activityVersion.findMany({
                  where: { versionId: { in: versionIds } },
                  select: {
                    versionId: true,
                    versionNumber: true,
                    activity: { select: { name: true, gameType: true } },
                  },
                })
              : [];
          const versions = new Map(
            versionRows.map((row) => [
              row.versionId,
              {
                gameName: versionLabel(row.activity.name, row.versionNumber),
                gameType: row.activity.gameType,
              },
            ]),
          );
          trends.push({
            ageGroup: group,
            points: assessmentTrend(scope, evidence, now, contexts, versions),
          });
        }
        return {
          childId,
          contexts,
          ruleVersions: rules.ruleVersions,
          scopeVersion: rules.scopeVersion,
          horizonDays: trendRules.horizonDays,
          trends: trends.sort((a, b) => a.ageGroup.localeCompare(b.ageGroup)),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  /**
   * The play contexts a viewer may draw on for this child, without reading the profile: school and
   * home, or school only for staff without the guardian's sharing consent. The caller has checked
   * that the viewer may act for the child (class recipient or managed child).
   */
  async contexts(
    viewer: AssessmentProfileViewer,
    childId: string,
  ): Promise<AssessmentContext[]> {
    const hidden = await this.prisma.$transaction((tx) =>
      this.homeHidden(tx, viewer, childId),
    );
    return hidden ? ['SCHOOL'] : ['SCHOOL', 'HOME'];
  }

  /**
   * The stored profile combines school and home practice. Staff may see it only while the
   * guardian's sharing consent is in force; a school-created child without consent who has home
   * sessions is shown a profile rebuilt from school sessions (BR-15, FR-3.6 AC-03).
   */
  private async homeHidden(
    tx: Prisma.TransactionClient,
    viewer: AssessmentProfileViewer,
    childId: string,
  ): Promise<boolean> {
    if (viewer.kind === 'guardian' || viewer.kind === 'child') return false;
    const consented = await tx.child.findFirst({
      where: {
        childId,
        enrollments: {
          some: {
            endedAt: null,
            consent: viewer.kind === 'teacher'
              ? teacherAssessmentConsent
              : assessmentConsent,
            ...(viewer.kind === 'teacher' ? { classId: viewer.classId } : {}),
          },
        },
      },
      select: { childId: true },
    });
    if (consented) return false;
    if (viewer.kind === 'teacher') return true;
    const homeSessions = await tx.playSession.count({
      where: { childId, context: 'HOME', evaluation: { isNot: null } },
    });
    return homeSessions > 0;
  }

  /**
   * Stored snapshots, except that an age group with a snapshot past its windowEnd (its oldest
   * session has left the 30-day window) is recomputed from the evaluations on read. The sweeper
   * stores the recomputed result shortly after.
   */
  private async currentRows(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup | undefined,
    now: Date,
  ): Promise<ProfileRows> {
    const stored = await this.storedRows(tx, childId, ageGroup);
    const today = localDay(now);
    const stale = new Set(
      [...stored.criteria, ...stored.skills, ...stored.profiles]
        .filter(
          (row) =>
            row.windowEnd !== null &&
            row.windowEnd.toISOString().slice(0, 10) < today &&
            !row.insufficientEvidenceReasons.includes(EXPIRED_EVIDENCE),
        )
        .map((row) => row.ageGroup),
    );
    if (stale.size === 0) return stored;
    const rows: ProfileRows = {
      criteria: stored.criteria.filter((row) => !stale.has(row.ageGroup)),
      skills: stored.skills.filter((row) => !stale.has(row.ageGroup)),
      profiles: stored.profiles.filter((row) => !stale.has(row.ageGroup)),
    };
    for (const group of stale) {
      if (!isAssessmentAgeGroup(group)) continue;
      const batch = await this.snapshots.computeProfile(
        tx,
        { childId, ageGroup: group },
        ['SCHOOL', 'HOME'],
        now,
      );
      rows.criteria.push(...batch.criteria.filter(hadEvidence).map(toRowDate));
      rows.skills.push(...batch.skills.map(toRowDate));
      if (batch.profile) rows.profiles.push(toRowDate(batch.profile));
    }
    return rows;
  }

  /** Latest sufficient (LEVEL_1–4) result of each criterion, standard and profile. */
  private async lastSufficient(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup | undefined,
  ): Promise<LastSufficientMap> {
    const base = {
      childId,
      ...(ageGroup ? { ageGroup } : {}),
      scopeVersion: rules.scopeVersion,
      level: { not: 'LEVEL_0' as const },
    };
    const orderBy = { computedAt: 'desc' } as const;
    const [criteria, skills, profiles] = await Promise.all([
      tx.criterionState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.criterionState },
        orderBy,
        distinct: ['ageGroup', 'criterionCode'],
        select: {
          ageGroup: true,
          criterionCode: true,
          level: true,
          scoreCS: true,
          computedAt: true,
        },
      }),
      tx.skillState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.skillState },
        orderBy,
        distinct: ['ageGroup', 'skillCode'],
        select: {
          ageGroup: true,
          skillCode: true,
          level: true,
          scoreSS: true,
          computedAt: true,
        },
      }),
      tx.childDevelopmentProfile.findMany({
        where: {
          ...base,
          ruleVersion: rules.ruleVersions.childDevelopmentProfile,
        },
        orderBy,
        distinct: ['ageGroup'],
        select: { ageGroup: true, level: true, scoreCDP: true, computedAt: true },
      }),
    ]);
    return new Map([
      ...criteria.flatMap((row) =>
        lastSufficientEntry(
          `${row.ageGroup}/${row.criterionCode}`,
          row.level,
          row.scoreCS,
          row.computedAt,
        ),
      ),
      ...skills.flatMap((row) =>
        lastSufficientEntry(
          `${row.ageGroup}/${row.skillCode}`,
          row.level,
          row.scoreSS,
          row.computedAt,
        ),
      ),
      ...profiles.flatMap((row) =>
        lastSufficientEntry(
          `${row.ageGroup}/`,
          row.level,
          row.scoreCDP,
          row.computedAt,
        ),
      ),
    ]);
  }

  private async storedRows(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup | undefined,
  ): Promise<ProfileRows> {
    const base = {
      childId,
      ...(ageGroup ? { ageGroup } : {}),
      scopeVersion: rules.scopeVersion,
    };
    const orderBy = { computedAt: 'desc' } as const;
    const [criteria, skills, profiles] = await Promise.all([
      tx.criterionState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.criterionState },
        orderBy,
        distinct: ['ageGroup', 'criterionCode'],
      }),
      tx.skillState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.skillState },
        orderBy,
        distinct: ['ageGroup', 'skillCode'],
      }),
      tx.childDevelopmentProfile.findMany({
        where: {
          ...base,
          ruleVersion: rules.ruleVersions.childDevelopmentProfile,
        },
        orderBy,
        distinct: ['ageGroup'],
      }),
    ]);
    return { criteria, skills, profiles };
  }

  private async schoolOnlyRows(
    tx: Prisma.TransactionClient,
    childId: string,
    ageGroup: AssessmentAgeGroup | undefined,
    now: Date,
  ): Promise<ProfileRows> {
    const sessionAgeGroups = await tx.playSession.findMany({
      where: {
        childId,
        context: 'SCHOOL',
        evaluation: { isNot: null },
        ...(ageGroup ? { ageGroup } : {}),
      },
      distinct: ['ageGroup'],
      select: { ageGroup: true },
    });
    const rows: ProfileRows = { criteria: [], skills: [], profiles: [] };
    for (const { ageGroup: group } of sessionAgeGroups) {
      if (!isAssessmentAgeGroup(group)) continue;
      const batch = await this.snapshots.computeProfile(
        tx,
        { childId, ageGroup: group },
        ['SCHOOL'],
        now,
      );
      rows.criteria.push(...batch.criteria.filter(hadEvidence).map(toRowDate));
      rows.skills.push(...batch.skills.map(toRowDate));
      if (batch.profile) rows.profiles.push(toRowDate(batch.profile));
    }
    return rows;
  }

  /**
   * Resolves the games played in each criterion's evidence sessions so visual views can display
   * played thumbnails grouped by difficulty without exposing private session IDs.
   */
  private async playedGamesBySession(
    tx: Prisma.TransactionClient,
    criteria: readonly CriterionRow[],
  ): Promise<SessionGameMap> {
    const ids = [
      ...new Set(criteria.flatMap((row) => row.sessionIds ?? []).filter(Boolean)),
    ];
    if (ids.length === 0) return new Map();

    const rows = await tx.playSession.findMany({
      where: { sessionId: { in: ids } },
      select: {
        sessionId: true,
        difficulty: true,
        versionId: true,
        version: {
          select: {
            versionNumber: true,
            gameType: true,
            difficulty: true,
            content: true,
            activity: { select: { name: true } },
          },
        },
      },
    });

    const coverCache = new Map<string, string | null>();
    const map = new Map<string, SessionGameSummary>();
    for (const row of rows) {
      if (!row?.sessionId || !row?.version) continue;
      let coverAssetId = coverCache.get(row.versionId);
      if (coverAssetId === undefined) {
        coverAssetId = extractCoverAssetId(row.version.content);
        coverCache.set(row.versionId, coverAssetId);
      }
      map.set(row.sessionId, {
        versionId: row.versionId,
        name: versionLabel(row.version.activity.name, row.version.versionNumber),
        gameType: row.version.gameType,
        difficulty: row.difficulty ?? row.version.difficulty,
        coverAssetId,
      });
    }
    return map;
  }
}
