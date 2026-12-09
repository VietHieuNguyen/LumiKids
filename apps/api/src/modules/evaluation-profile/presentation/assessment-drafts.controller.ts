import {
  BadRequestException,
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { Principal } from '../../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../../auth/decorators/auth.decorators.js';
import { isAssessmentAgeGroup } from '../domain/assessment-profile-rules.js';
import { AssessmentDraftsService } from '../application/assessment-drafts.service.js';

@Controller()
export class AssessmentDraftsController {
  constructor(private readonly drafts: AssessmentDraftsService) {}

  /** FR-3.2: AI-assisted draft notes for the class teacher to review. Nothing is published here. */
  @Post('teacher/classrooms/:classId/children/:childId/assessment-drafts')
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS')
  createDrafts(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Body() body: unknown,
  ) {
    const ageGroup =
      body && typeof body === 'object' && 'ageGroup' in body
        ? (body as { ageGroup: unknown }).ageGroup
        : undefined;
    if (ageGroup !== undefined && !isAssessmentAgeGroup(ageGroup))
      throw new BadRequestException('Nhóm tuổi đánh giá không hợp lệ.');
    return this.drafts.createDrafts(teacher, classId, childId, ageGroup);
  }
}
