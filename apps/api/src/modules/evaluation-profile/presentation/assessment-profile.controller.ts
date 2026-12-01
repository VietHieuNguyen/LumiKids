import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import type {
  ChildPrincipal,
  Principal,
} from '../../../common/security/principal.js';
import {
  ChildRoute,
  CurrentChild,
  CurrentUser,
  Permissions,
  Roles,
} from '../../auth/decorators/auth.decorators.js';
import { isAssessmentAgeGroup } from '../domain/assessment-profile-rules.js';
import { PrismaAssessmentProfileReader } from '../infrastructure/prisma-assessment-profile-reader.js';

function parseAgeGroup(value: unknown) {
  if (value === undefined) return undefined;
  if (!isAssessmentAgeGroup(value))
    throw new BadRequestException('Nhóm tuổi đánh giá không hợp lệ.');
  return value;
}

@Controller()
export class AssessmentProfileController {
  constructor(private readonly profiles: PrismaAssessmentProfileReader) {}

  @Get('teacher/classrooms/:classId/children/:childId/assessment-profile')
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS')
  @Header('Cache-Control', 'private, no-store')
  teacher(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.read(
      { kind: 'teacher', userId: teacher.userId, classId },
      childId,
      parseAgeGroup(ageGroup),
    );
  }

  /** FR-4.1 AC-03: the profile over time (same access as the profile). */
  @Get('teacher/classrooms/:classId/children/:childId/assessment-profile/trend')
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS')
  @Header('Cache-Control', 'private, no-store')
  teacherTrend(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.trend(
      { kind: 'teacher', userId: teacher.userId, classId },
      childId,
      parseAgeGroup(ageGroup),
    );
  }

  @Get('admin/children/:childId/assessment-profile/trend')
  @Roles('ROLE_ADMIN')
  @Permissions('MANAGE_CLASSROOMS')
  @Header('Cache-Control', 'private, no-store')
  adminTrend(
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.trend({ kind: 'admin' }, childId, parseAgeGroup(ageGroup));
  }

  @Get('family/children/:childId/assessment-profile/trend')
  @Roles('ROLE_GUARDIAN')
  @Permissions('MANAGE_FAMILY')
  @Header('Cache-Control', 'private, no-store')
  guardianTrend(
    @CurrentUser() guardian: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.trend(
      { kind: 'guardian', userId: guardian.userId },
      childId,
      parseAgeGroup(ageGroup),
    );
  }

  @Get('admin/children/:childId/assessment-profile')
  @Roles('ROLE_ADMIN')
  @Permissions('MANAGE_CLASSROOMS')
  @Header('Cache-Control', 'private, no-store')
  admin(
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.read(
      { kind: 'admin' },
      childId,
      parseAgeGroup(ageGroup),
    );
  }

  @Get('family/children/:childId/assessment-profile')
  @Roles('ROLE_GUARDIAN')
  @Permissions('MANAGE_FAMILY')
  @Header('Cache-Control', 'private, no-store')
  guardian(
    @CurrentUser() guardian: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.read(
      { kind: 'guardian', userId: guardian.userId },
      childId,
      parseAgeGroup(ageGroup),
    );
  }

  @Get('gameplay/children/:childId/assessment-profile')
  @ChildRoute()
  @Permissions('READ_OWN_PLAY_SESSIONS')
  @Header('Cache-Control', 'private, no-store')
  child(
    @CurrentChild() child: ChildPrincipal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query('ageGroup') ageGroup: unknown,
  ) {
    return this.profiles.read(
      { kind: 'child', childId: child.childId },
      childId,
      parseAgeGroup(ageGroup),
    );
  }
}
