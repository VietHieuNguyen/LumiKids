import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  adaptiveAssignmentPreviewSchema,
  adaptiveFamilyPreviewSchema,
  createAdaptiveAssignmentSchema,
  createAdaptiveFamilyActivitySchema,
} from '@lumikids/shared';
import type { z } from 'zod';
import type { Principal } from '../../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../../auth/decorators/auth.decorators.js';
import { AdaptiveAssignmentsService } from '../application/adaptive-assignments.service.js';

function parse<T extends z.ZodType>(schema: T, value: unknown, message: string): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}

const INVALID = 'Chọn 1–10 hoạt động khác nhau và người nhận hợp lệ.';

/** Assign built-in activities; each child gets one version per activity at their ADAPT-1 level. */
@Controller()
export class AdaptiveAssignmentsController {
  constructor(private readonly service: AdaptiveAssignmentsService) {}

  @Post('teacher/classrooms/:classId/adaptive-assignments/preview')
  @HttpCode(200)
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS', 'ASSIGN_ACTIVITIES')
  @Header('Cache-Control', 'private, no-store')
  teacherPreview(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() value: unknown,
  ) {
    return this.service.previewForClass(teacher, classId, parse(adaptiveAssignmentPreviewSchema, value, INVALID));
  }

  @Post('teacher/classrooms/:classId/adaptive-assignments')
  @Roles('ROLE_TEACHER')
  @Permissions('READ_OWN_CLASSROOMS', 'ASSIGN_ACTIVITIES')
  teacherCreate(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() value: unknown,
  ) {
    return this.service.createForClass(
      teacher,
      classId,
      parse(createAdaptiveAssignmentSchema.required({ requestKey: true, expectedChildIds: true, expectedRows: true }), value, 'Kiểm tra tên bài, thời hạn, hoạt động và người nhận.'),
    );
  }

  @Post('family/children/:childId/adaptive-activities/preview')
  @HttpCode(200)
  @Roles('ROLE_GUARDIAN')
  @Permissions('MANAGE_FAMILY', 'READ_GAMES')
  @Header('Cache-Control', 'private, no-store')
  guardianPreview(
    @CurrentUser() guardian: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Body() value: unknown,
  ) {
    return this.service.previewForChild(guardian, childId, parse(adaptiveFamilyPreviewSchema, value, INVALID).activityIds);
  }

  @Post('family/children/:childId/adaptive-activities')
  @Roles('ROLE_GUARDIAN')
  @Permissions('MANAGE_FAMILY', 'READ_GAMES')
  guardianCreate(
    @CurrentUser() guardian: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Body() value: unknown,
  ) {
    return this.service.createForChild(
      guardian,
      childId,
      parse(createAdaptiveFamilyActivitySchema, value, 'Kiểm tra tên lượt chơi và các hoạt động đã chọn (1–10).'),
    );
  }
}
