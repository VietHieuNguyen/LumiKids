var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { lockClass, lockForEnrollment } from './enrollment-lock.js';
import { SHARING_CONSENT_VERSION } from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import { Injectable } from '@nestjs/common';
import { teacherPlayEnrollment } from './teacher-play-access.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { adminWordFilters } from '../../common/admin/word-search.js';
const summaryInclude = {
    schoolYear: true,
    ageGroup: true,
    _count: {
        select: { teachers: true, enrollments: { where: { endedAt: null } } },
    },
};
const childSelect = {
    childId: true,
    fullName: true,
    dob: true,
    gender: true,
    status: true,
    loginCodeIssuedAt: true,
};
const directoryChildSelect = {
    ...childSelect,
    createdAt: true,
    _count: { select: { guardians: true } },
    enrollments: {
        where: { endedAt: null },
        take: 1,
        select: {
            startedAt: true,
            classroom: {
                select: {
                    classId: true,
                    className: true,
                    schoolYear: { select: { name: true } },
                    ageGroup: { select: { name: true } },
                },
            },
        },
    },
};
export const schoolChildWhere = {
    OR: [{ origin: 'SCHOOL' }, { enrollments: { some: { endedAt: null } } }],
};
export function nameWords(query) {
    return query
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.toLowerCase());
}
export function matchesAllWords(fullName, words) {
    const name = fullName.toLowerCase();
    return words.every((word) => name.includes(word));
}
function childDirectoryWhere(filter, includeHome = false) {
    const and = includeHome ? [] : [schoolChildWhere];
    if (filter.classId === 'none')
        and.push({ enrollments: { none: { endedAt: null } } });
    else if (filter.classId)
        and.push({
            enrollments: { some: { endedAt: null, classId: filter.classId } },
        });
    if (filter.managed === 'FAMILY')
        and.push({ guardians: { some: {} } });
    if (filter.managed === 'SCHOOL')
        and.push({ guardians: { none: {} } });
    if (filter.code === 'HAS')
        and.push({ loginCodeIssuedAt: { not: null } });
    if (filter.code === 'NONE')
        and.push({ loginCodeIssuedAt: null });
    if (filter.status)
        and.push({ status: filter.status });
    return { AND: and };
}
const detailInclude = {
    ...summaryInclude,
    teachers: {
        orderBy: { addedAt: 'asc' },
        select: {
            teacher: { select: { userId: true, fullName: true, email: true } },
        },
    },
    enrollments: {
        where: { endedAt: null },
        orderBy: { child: { fullName: 'asc' } },
        select: { startedAt: true, child: { select: childSelect } },
    },
};
let ClassroomsRepository = class ClassroomsRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    listAgeGroups() {
        return this.prisma.ageGroup.findMany({ orderBy: { displayOrder: 'asc' } });
    }
    findAgeGroup(ageGroupId) {
        return this.prisma.ageGroup.findUnique({ where: { ageGroupId } });
    }
    listSchoolYears() {
        return this.prisma.schoolYear.findMany({ orderBy: { startDate: 'desc' } });
    }
    async ageGroupUsage() {
        const [groups, active] = await Promise.all([
            this.prisma.ageGroup.findMany({
                orderBy: { displayOrder: 'asc' },
                include: {
                    _count: {
                        select: { classrooms: true, versions: true, lessonPlans: true },
                    },
                },
            }),
            this.prisma.classroom.groupBy({
                by: ['ageGroupId'],
                where: { status: 'ACTIVE' },
                _count: { _all: true },
            }),
        ]);
        const activeBy = new Map(active.map((row) => [row.ageGroupId, row._count._all]));
        return groups.map((group) => ({
            ...group,
            activeClassroomCount: activeBy.get(group.ageGroupId) ?? 0,
        }));
    }
    renameAgeGroup(ageGroupId, name) {
        return this.prisma.ageGroup.update({
            where: { ageGroupId },
            data: { name },
        });
    }
    async reorderAgeGroups(ageGroupIds) {
        await this.prisma.$transaction(ageGroupIds.map((ageGroupId, index) => this.prisma.ageGroup.update({
            where: { ageGroupId },
            data: { displayOrder: index + 1 },
        })));
    }
    async schoolYearUsage() {
        const [years, classes] = await Promise.all([
            this.prisma.schoolYear.findMany({ orderBy: { startDate: 'desc' } }),
            this.prisma.classroom.findMany({
                select: {
                    schoolYearId: true,
                    status: true,
                    _count: { select: { enrollments: { where: { endedAt: null } } } },
                },
            }),
        ]);
        return years.map((year) => {
            const own = classes.filter((item) => item.schoolYearId === year.schoolYearId);
            return {
                ...year,
                classroomCount: own.length,
                activeClassroomCount: own.filter((item) => item.status === 'ACTIVE')
                    .length,
                childCount: own.reduce((sum, item) => sum + item._count.enrollments, 0),
            };
        });
    }
    findSchoolYear(schoolYearId) {
        return this.prisma.schoolYear.findUnique({ where: { schoolYearId } });
    }
    createSchoolYear(data) {
        return this.prisma.schoolYear.create({ data });
    }
    updateSchoolYear(schoolYearId, data) {
        return this.prisma.schoolYear.update({ where: { schoolYearId }, data });
    }
    async listClassrooms(filter) {
        const rows = await this.prisma.classroom.findMany({
            where: {
                schoolYearId: filter.schoolYearId,
                status: filter.status,
                ...(filter.teacherUserId
                    ? { teachers: { some: { userId: filter.teacherUserId } } }
                    : {}),
            },
            include: { _count: summaryInclude._count },
            orderBy: [{ schoolYear: { startDate: 'desc' } }, { className: 'asc' }],
        });
        if (!rows.length)
            return [];
        const [years, ages] = await Promise.all([
            this.prisma.schoolYear.findMany({
                where: {
                    schoolYearId: {
                        in: [...new Set(rows.map((row) => row.schoolYearId))],
                    },
                },
            }),
            this.prisma.ageGroup.findMany({
                where: {
                    ageGroupId: { in: [...new Set(rows.map((row) => row.ageGroupId))] },
                },
            }),
        ]);
        const yearById = new Map(years.map((year) => [year.schoolYearId, year]));
        const ageById = new Map(ages.map((age) => [age.ageGroupId, age]));
        return rows.map((row) => ({
            ...row,
            schoolYear: yearById.get(row.schoolYearId),
            ageGroup: ageById.get(row.ageGroupId),
        }));
    }
    async adminClassroomPage(query) {
        const teacherCount = Prisma.sql `(SELECT count(*) FROM "ClassroomTeacher" ct WHERE ct."classId" = c."classId")`;
        const filters = [
            Prisma.sql `c."schoolYearId" = ${query.schoolYearId}::uuid`,
            ...adminWordFilters(query.q, Prisma.sql `concat_ws(' ', c."className", a.name)`),
        ];
        if (query.status)
            filters.push(Prisma.sql `c.status = ${query.status}::"ClassroomStatus"`);
        if (query.age)
            filters.push(Prisma.sql `c."ageGroupId" = ${query.age}`);
        if (query.teachers === 'NONE')
            filters.push(Prisma.sql `${teacherCount} = 0`);
        const sorts = {
            name: Prisma.sql `lower(c."className")`,
            age: Prisma.sql `a."minAge"`,
            teachers: teacherCount,
            children: Prisma.sql `(SELECT count(*) FROM "ClassroomEnrollment" e WHERE e."classId" = c."classId" AND e."endedAt" IS NULL)`,
        };
        const direction = query.dir === 'desc' ? Prisma.sql `DESC` : Prisma.sql `ASC`;
        return this.prisma.$transaction(async (tx) => {
            const [{ ids, total }] = await tx.$queryRaw(Prisma.sql `
        WITH matching AS (
          SELECT c."classId", c."className", ${sorts[query.sort]} AS ordering
          FROM "Classroom" c JOIN "AgeGroup" a USING ("ageGroupId")
          WHERE ${Prisma.join(filters, ' AND ')}
        )
        SELECT ARRAY(SELECT "classId" FROM matching ORDER BY ordering ${direction}, lower("className") ${direction}, "classId" LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}) AS ids,
               (SELECT count(*)::int FROM matching) AS total`);
            const rows = await tx.classroom.findMany({
                where: { classId: { in: ids } },
                include: summaryInclude,
            });
            const byId = new Map(rows.map((row) => [row.classId, row]));
            return { total, rows: ids.flatMap((id) => byId.get(id) ?? []) };
        }, { isolationLevel: 'RepeatableRead' });
    }
    findClassroom(classId) {
        return this.prisma.classroom.findUnique({
            where: { classId },
            include: detailInclude,
        });
    }
    createClassroom(data) {
        const { teacherUserIds = [], ...fields } = data;
        return this.prisma.classroom.create({
            data: {
                ...fields,
                teachers: { create: teacherUserIds.map((userId) => ({ userId })) },
            },
            select: { classId: true },
        });
    }
    teacherIds(classId) {
        return this.prisma.classroomTeacher
            .findMany({ where: { classId }, select: { userId: true } })
            .then((rows) => rows.map((row) => row.userId));
    }
    updateClassroom(classId, data) {
        return this.prisma.$transaction(async (tx) => {
            await lockClass(tx, classId);
            if (data.status === 'ARCHIVED' &&
                (await tx.classroomEnrollment.count({
                    where: { classId, endedAt: null },
                })))
                throw new ApiProblem('CLASSROOM_NOT_EMPTY');
            return tx.classroom.update({ where: { classId }, data });
        });
    }
    countCurrentChildren(classId) {
        return this.prisma.classroomEnrollment.count({
            where: { classId, endedAt: null },
        });
    }
    teacherOptions(query) {
        const filters = adminWordFilters(query, Prisma.sql `concat_ws(' ', u."fullName", u.email, u.phone)`);
        return this.prisma.$queryRaw(Prisma.sql `
      SELECT u."userId", u."fullName", u.email FROM "User" u
      JOIN "UserRole" ur ON ur."userId" = u."userId"
      JOIN "Role" r ON r."roleId" = ur."roleId" AND r.code = 'ROLE_TEACHER'
      WHERE u.status = 'ACTIVE' ${filters.length ? Prisma.sql `AND ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
      ORDER BY lower(u."fullName"), u."userId" LIMIT 30`);
    }
    listActiveTeachers() {
        return this.prisma.user.findMany({
            where: {
                status: 'ACTIVE',
                roles: { some: { role: { code: 'ROLE_TEACHER' } } },
            },
            select: { userId: true, fullName: true, email: true },
            orderBy: { fullName: 'asc' },
        });
    }
    async isActiveTeacher(userId) {
        const count = await this.prisma.user.count({
            where: {
                userId,
                status: 'ACTIVE',
                roles: { some: { role: { code: 'ROLE_TEACHER' } } },
            },
        });
        return count > 0;
    }
    async isClassTeacher(classId, userId) {
        const row = await this.prisma.classroomTeacher.findUnique({
            where: { classId_userId: { classId, userId } },
            select: { classId: true },
        });
        return row !== null;
    }
    async addTeacher(classId, userId) {
        await this.prisma.classroomTeacher.createMany({
            data: [{ classId, userId }],
            skipDuplicates: true,
        });
    }
    async removeTeacher(classId, userId) {
        await this.prisma.classroomTeacher.deleteMany({
            where: { classId, userId },
        });
    }
    findChild(childId) {
        return this.prisma.child.findUnique({
            where: { childId },
            select: childSelect,
        });
    }
    createChild(profile, classId, now) {
        return this.prisma.$transaction(async (tx) => {
            if (classId)
                await lockForEnrollment(tx, classId);
            return tx.child.create({
                data: {
                    ...profile,
                    ...(classId
                        ? { enrollments: { create: { classId, startedAt: now } } }
                        : {}),
                },
                select: { childId: true },
            });
        });
    }
    updateChild(childId, data) {
        return this.prisma.child.update({ where: { childId }, data });
    }
    async pageChildren(query, includeHome = false) {
        const within = (where) => includeHome ? where : { AND: [schoolChildWhere, where] };
        const words = nameWords(query.q);
        const sortByCreated = query.sort === 'createdAt' && words.length === 0;
        const where = childDirectoryWhere(query, includeHome);
        const listing = sortByCreated
            ? this.prisma
                .$transaction([
                this.prisma.child.count({ where }),
                this.prisma.child.findMany({
                    where,
                    orderBy: [{ createdAt: query.dir }, { childId: 'asc' }],
                    skip: (query.page - 1) * query.pageSize,
                    take: query.pageSize,
                    select: directoryChildSelect,
                }),
            ])
                .then(([total, rows]) => ({ total, rows }))
            : this.prisma.child
                .findMany({
                where: childDirectoryWhere({ ...query, q: '' }, includeHome),
                select: directoryChildSelect,
            })
                .then((candidates) => {
                const matched = candidates.filter((child) => matchesAllWords(child.fullName, words));
                const direction = query.dir === 'desc' ? -1 : 1;
                matched.sort((a, b) => {
                    const key = query.sort === 'dob'
                        ? a.dob.localeCompare(b.dob)
                        : query.sort === 'createdAt'
                            ? a.createdAt.getTime() - b.createdAt.getTime()
                            : a.fullName.localeCompare(b.fullName, 'vi');
                    return key * direction || a.childId.localeCompare(b.childId);
                });
                const start = (query.page - 1) * query.pageSize;
                return {
                    total: matched.length,
                    rows: matched.slice(start, start + query.pageSize),
                };
            });
        const [{ total, rows }, all, unassigned, withoutCode, disabled] = await Promise.all([
            listing,
            this.prisma.child.count({ where: includeHome ? {} : schoolChildWhere }),
            this.prisma.child.count({
                where: within({
                    ...(includeHome ? {} : { origin: 'SCHOOL' }),
                    enrollments: { none: { endedAt: null } },
                }),
            }),
            this.prisma.child.count({
                where: within({ status: 'ACTIVE', loginCodeIssuedAt: null }),
            }),
            this.prisma.child.count({ where: within({ status: 'DISABLED' }) }),
        ]);
        return { total, rows, counts: { all, unassigned, withoutCode, disabled } };
    }
    async childIds(filter, limit) {
        const words = nameWords(filter.q);
        const candidates = await this.prisma.child.findMany({
            where: childDirectoryWhere({ ...filter, q: '' }),
            select: {
                childId: true,
                fullName: true,
                status: true,
                _count: { select: { guardians: true } },
                enrollments: {
                    where: { endedAt: null },
                    take: 1,
                    select: { classId: true },
                },
            },
        });
        const rows = candidates
            .filter((child) => matchesAllWords(child.fullName, words))
            .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi') ||
            a.childId.localeCompare(b.childId))
            .slice(0, limit + 1);
        return rows.map((row) => ({
            childId: row.childId,
            fullName: row.fullName,
            status: row.status,
            classId: row.enrollments[0]?.classId ?? null,
            managedByFamily: row._count.guardians > 0,
        }));
    }
    countGuardians(childId) {
        return this.prisma.guardianChild.count({ where: { childId } });
    }
    async setChildStatus(childId, status, actorUserId, reason) {
        return this.prisma.$transaction(async (tx) => {
            const result = await tx.child.updateMany({
                where: { childId, status: { not: status } },
                data: { status },
            });
            if (result.count)
                await tx.auditLog.create({
                    data: {
                        actorUserId,
                        action: 'CHILD_STATUS_CHANGED',
                        targetType: 'Child',
                        targetId: childId,
                        detail: { status, reason },
                    },
                });
            if (result.count && status === 'DISABLED') {
                await tx.childAuthSession.updateMany({
                    where: { childId, revokedAt: null },
                    data: { revokedAt: new Date() },
                });
            }
            return result.count === 1;
        });
    }
    listUnassignedChildren() {
        return this.prisma.child.findMany({
            where: { enrollments: { none: { endedAt: null } } },
            orderBy: { fullName: 'asc' },
            select: { ...childSelect, _count: { select: { guardians: true } } },
        });
    }
    async placeSchoolChild(childId, classId, now) {
        return this.prisma.$transaction(async (tx) => {
            await lockForEnrollment(tx, classId, childId);
            const child = await tx.child.findUnique({
                where: { childId },
                select: {
                    status: true,
                    _count: {
                        select: {
                            guardians: true,
                            enrollments: { where: { endedAt: null } },
                        },
                    },
                },
            });
            if (!child || child.status !== 'ACTIVE')
                return 'NOT_ELIGIBLE';
            if (child._count.guardians)
                return 'FAMILY_PROFILE';
            if (child._count.enrollments)
                return 'HAS_CLASS';
            const target = await tx.classroom.findFirst({
                where: { classId, status: 'ACTIVE' },
                select: { classId: true },
            });
            if (!target)
                return 'NOT_ELIGIBLE';
            await tx.classroomEnrollment.create({
                data: { classId, childId, startedAt: now },
            });
            return 'COMPLETED';
        });
    }
    findCurrentEnrollment(childId) {
        return this.prisma.classroomEnrollment.findFirst({
            where: { childId, endedAt: null },
            select: {
                enrollmentId: true,
                classId: true,
                startedAt: true,
                child: { select: { status: true } },
            },
        });
    }
    async transfer(current, childId, classId, now) {
        const endedAt = new Date(Math.max(now.getTime(), current.startedAt.getTime() + 1));
        return this.prisma.$transaction(async (tx) => {
            await lockForEnrollment(tx, classId, childId);
            const from = await tx.classroomEnrollment.findUniqueOrThrow({
                where: { enrollmentId: current.enrollmentId },
                select: { classId: true },
            });
            const closed = await tx.classroomEnrollment.updateMany({
                where: { enrollmentId: current.enrollmentId, endedAt: null },
                data: { endedAt },
            });
            if (closed.count !== 1)
                return false;
            const legacy = await tx.sharingConsent.findFirst({
                where: {
                    enrollmentId: current.enrollmentId,
                    revokedAt: null,
                    version: { not: SHARING_CONSENT_VERSION },
                },
                select: { consentId: true },
            });
            if (legacy)
                throw new ApiProblem('TRANSFER_CONSENT_REQUIRED');
            const opened = await tx.classroomEnrollment.create({
                data: { classId, childId, startedAt: endedAt },
                select: { enrollmentId: true },
            });
            await tx.sharingConsent.updateMany({
                where: { enrollmentId: current.enrollmentId, revokedAt: null },
                data: { enrollmentId: opened.enrollmentId, classId },
            });
            await tx.notificationOutbox.create({
                data: {
                    eventId: 'transfer:' + current.enrollmentId,
                    kind: 'transfer',
                    payload: {
                        childId,
                        fromEnrollmentId: current.enrollmentId,
                        fromClassId: from.classId,
                        toClassId: classId,
                    },
                },
            });
            return true;
        });
    }
    async teacherPlayAccess(classId, childId) {
        const enrollment = await this.prisma.classroomEnrollment.findFirst({
            where: { childId, ...teacherPlayEnrollment(classId) },
            select: { consent: { select: { consentId: true } } },
        });
        if (!enrollment)
            return null;
        return { includeHome: enrollment.consent !== null };
    }
    async sharesPlayResults(classId, childId) {
        const enrollment = await this.prisma.classroomEnrollment.findFirst({
            where: {
                classId,
                childId,
                endedAt: null,
                consent: { revokedAt: null, scope: { has: 'PLAY_RESULTS' } },
            },
            select: { enrollmentId: true },
        });
        return enrollment !== null;
    }
    findClassroomHeader(classId) {
        return this.prisma.classroom.findUnique({
            where: { classId },
            select: {
                classId: true,
                className: true,
                ageGroup: { select: { name: true } },
                schoolYear: { select: { name: true } },
                teachers: {
                    orderBy: { addedAt: 'asc' },
                    select: { teacher: { select: { fullName: true } } },
                },
            },
        });
    }
    childGuardians(childId) {
        return this.prisma.guardianChild.findMany({
            where: { childId },
            orderBy: { createdAt: 'asc' },
            select: {
                guardian: {
                    select: { relationship: true, user: { select: { fullName: true } } },
                },
            },
        });
    }
    async listPeriods(classId, childId) {
        const [periods, revoked] = await Promise.all([
            this.prisma.classroomEnrollment.findMany({
                where: {
                    classId,
                    childId,
                    OR: [{ consent: null }, { consent: { revokedAt: null } }],
                },
                orderBy: { startedAt: 'asc' },
                select: { startedAt: true, endedAt: true },
            }),
            this.prisma.sharingConsent.findMany({
                where: { childId, revokedAt: { not: null } },
                select: { grantedAt: true, revokedAt: true },
            }),
        ]);
        return periods.filter(({ startedAt, endedAt }) => !revoked.some(({ grantedAt, revokedAt }) => endedAt !== null &&
            revokedAt !== null &&
            grantedAt <= startedAt &&
            endedAt <= revokedAt));
    }
    async currentChildren(classId) {
        const rows = await this.prisma.classroomEnrollment.findMany({
            where: { classId, endedAt: null },
            orderBy: { child: { fullName: 'asc' } },
            select: {
                child: { select: { childId: true, fullName: true, status: true } },
            },
        });
        return rows.map((row) => row.child);
    }
    childNames(childIds) {
        return this.prisma.child.findMany({
            where: { childId: { in: [...childIds] } },
            select: { childId: true, fullName: true },
        });
    }
    listGroups(classId) {
        return this.prisma.classGroup.findMany({
            where: { classId },
            orderBy: { name: 'asc' },
            select: {
                groupId: true,
                name: true,
                members: {
                    where: {
                        child: { enrollments: { some: { classId, endedAt: null } } },
                    },
                    select: { childId: true },
                },
            },
        });
    }
    findGroup(classId, groupId) {
        return this.prisma.classGroup.findFirst({
            where: { classId, groupId },
            select: {
                groupId: true,
                name: true,
                members: {
                    where: {
                        child: { enrollments: { some: { classId, endedAt: null } } },
                    },
                    select: { childId: true },
                },
            },
        });
    }
    createGroup(classId, name, childIds, createdBy) {
        return this.prisma.classGroup.create({
            data: {
                classId,
                name,
                createdBy,
                members: { create: childIds.map((childId) => ({ childId })) },
            },
            select: { groupId: true },
        });
    }
    async updateGroup(groupId, data) {
        await this.prisma.$transaction(async (tx) => {
            if (data.name !== undefined)
                await tx.classGroup.update({
                    where: { groupId },
                    data: { name: data.name },
                });
            if (data.childIds) {
                await tx.classGroupMember.deleteMany({ where: { groupId } });
                await tx.classGroupMember.createMany({
                    data: data.childIds.map((childId) => ({ groupId, childId })),
                });
            }
        });
    }
    async deleteGroup(groupId) {
        await this.prisma.classGroup.delete({ where: { groupId } });
    }
    async listPlaySessions(childId, periods, page, pageSize, includeHome, scope = 'LIBRARY', filters = {}) {
        if (!includeHome && filters.context === 'HOME') {
            return { total: 0, rows: [] };
        }
        const andClauses = [];
        if (filters.context === 'HOME') {
            andClauses.push({ context: 'HOME' });
        }
        else if (filters.context === 'SCHOOL' || !includeHome) {
            andClauses.push({ context: 'SCHOOL' });
        }
        if (filters.difficulty) {
            andClauses.push({
                OR: [
                    { difficulty: filters.difficulty },
                    { difficulty: null, version: { difficulty: filters.difficulty } },
                ],
            });
        }
        if (filters.status) {
            andClauses.push({ status: filters.status });
        }
        const where = {
            childId,
            version: {
                scope,
                ...(filters.skillCode || filters.criterionCode
                    ? {
                        criterions: {
                            some: {
                                ...(filters.criterionCode
                                    ? { criterionCode: filters.criterionCode }
                                    : {}),
                                ...(filters.skillCode
                                    ? { criterion: { skillCode: filters.skillCode } }
                                    : {}),
                            },
                        },
                    }
                    : {}),
            },
            ...(andClauses.length ? { AND: andClauses } : {}),
            OR: periods.map((period) => ({
                startedAt: {
                    gte: period.startedAt,
                    ...(period.endedAt ? { lt: period.endedAt } : {}),
                },
            })),
        };
        const [total, rows] = await this.prisma.$transaction([
            this.prisma.playSession.count({ where }),
            this.prisma.playSession.findMany({
                where,
                orderBy: [{ startedAt: 'desc' }, { sessionId: 'asc' }],
                skip: (page - 1) * pageSize,
                take: pageSize,
                select: {
                    sessionId: true,
                    versionId: true,
                    status: true,
                    context: true,
                    difficulty: true,
                    eventCount: true,
                    startedAt: true,
                    endedAt: true,
                    performance: true,
                    activeMs: true,
                    dataCompleteness: true,
                    evaluation: {
                        select: {
                            criterionCode: true,
                            score: true,
                            level: true,
                            summary: true,
                            minimumItemsMet: true,
                            ruleVersion: true,
                            criterion: { select: { description: true } },
                        },
                    },
                    version: {
                        select: {
                            gameType: true,
                            versionNumber: true,
                            scope: true,
                            difficulty: true,
                            activity: { select: { name: true } },
                        },
                    },
                },
            }),
        ]);
        return { total, rows };
    }
};
ClassroomsRepository = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], ClassroomsRepository);
export { ClassroomsRepository };
//# sourceMappingURL=classrooms.repository.js.map