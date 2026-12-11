import {
  BadRequestException,
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { assessmentDraftModeSchema } from '@lumikids/shared';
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
    const raw = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const ageGroup = 'ageGroup' in raw ? raw.ageGroup : undefined;
    if (ageGroup !== undefined && !isAssessmentAgeGroup(ageGroup))
      throw new BadRequestException('Nhóm tuổi đánh giá không hợp lệ.');
    const rawMode = 'mode' in raw ? raw.mode : undefined;
    const parsedMode = rawMode === undefined ? 'SUMMARY' : assessmentDraftModeSchema.safeParse(rawMode);
    if (typeof parsedMode !== 'string' && !parsedMode.success)
      throw new BadRequestException('Chế độ gợi ý nhận xét không hợp lệ.');
    const mode = typeof parsedMode === 'string' ? parsedMode : parsedMode.data;
    return this.drafts.createDrafts(teacher, classId, childId, ageGroup, mode);
  }
}
