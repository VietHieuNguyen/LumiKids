import { Controller, Get, Header, Param, ParseUUIDPipe } from '@nestjs/common';
import type { Principal } from '../../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../../auth/decorators/auth.decorators.js';
import { RecommendationsService } from '../application/recommendations.service.js';

/** Suggestions are for adults only; children play what an adult assigned (no child route). */
@Controller()
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get('teacher/classrooms/:classId/children/:childId/recommendations')
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS')
  @Header('Cache-Control', 'private, no-store')
  teacher(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
  ) {
    return this.recommendations.read(
      { kind: 'teacher', userId: teacher.userId, classId },
      childId,
    );
  }

  @Get('family/children/:childId/recommendations')
  @Roles('ROLE_GUARDIAN')
  @Permissions('MANAGE_FAMILY')
  @Header('Cache-Control', 'private, no-store')
  guardian(
    @CurrentUser() guardian: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
  ) {
    return this.recommendations.read(
      { kind: 'guardian', userId: guardian.userId },
      childId,
    );
  }
}
