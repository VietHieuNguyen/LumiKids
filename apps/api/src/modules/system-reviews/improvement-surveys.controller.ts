import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import {
  surveyAnswerSchema,
  surveyAudienceSchema,
  surveyRoleSchema,
  teacherSurveyAnswerSchema,
} from '@lumikids/shared';
import { z } from 'zod';
import type { Principal } from '../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../auth/decorators/auth.decorators.js';
import { ImprovementSurveysService } from './improvement-surveys.service.js';

@Controller()
export class ImprovementSurveysController {
  constructor(private readonly surveys: ImprovementSurveysService) {}

  @Post('improvement-surveys/invite')
  @HttpCode(200)
  @Roles('ROLE_TEACHER', 'ROLE_GUARDIAN')
  invite(
    @CurrentUser() user: Principal,
    @Body('role') requestedRole?: unknown,
  ) {
    const role = surveyRoleSchema.safeParse(
      requestedRole ??
        user.roles.find((r) => r === 'ROLE_TEACHER' || r === 'ROLE_GUARDIAN'),
    );
    if (!role.success || !user.roles.includes(role.data))
      throw new ForbiddenException();
    return this.surveys.invite(user.userId, role.data);
  }

  @Post('improvement-surveys/answer')
  @HttpCode(200)
  @Roles('ROLE_TEACHER', 'ROLE_GUARDIAN')
  answer(@CurrentUser() user: Principal, @Body() body: unknown) {
    if (user.roles.includes('ROLE_TEACHER')) {
      const teacher = teacherSurveyAnswerSchema.safeParse(body);
      if (teacher.success)
        return this.surveys.answer(user.userId, 'ROLE_TEACHER', teacher.data);
    }
    if (user.roles.includes('ROLE_GUARDIAN')) {
      const guardian = surveyAnswerSchema.safeParse(body);
      if (guardian.success)
        return this.surveys.answer(user.userId, 'ROLE_GUARDIAN', guardian.data);
    }
    throw new BadRequestException('Vui lòng kiểm tra lại câu trả lời.');
  }

  @Get('admin/improvement-surveys')
  @Permissions('MANAGE_USERS')
  report(@Query('page') value: unknown, @Query('audience') audience: unknown) {
    const group = surveyAudienceSchema.default('guardian').safeParse(audience);
    if (!group.success)
      throw new BadRequestException('Nhóm khảo sát không hợp lệ.');
    const parsed = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .default(1)
      .safeParse(value);
    if (!parsed.success) throw new BadRequestException('Trang không hợp lệ.');
    return this.surveys.report(parsed.data, group.data);
  }
}
