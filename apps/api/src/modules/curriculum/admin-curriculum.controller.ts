import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  createCriterionSchema,
  createSkillSchema,
  createTopicSchema,
  updateCriterionSchema,
  updateSkillSchema,
  updateTopicSchema,
} from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { CurrentUser, Permissions } from '../auth/decorators/auth.decorators.js';
import { CurriculumService } from './curriculum.service.js';

function parse<T extends z.ZodType>(
  schema: T,
  value: unknown,
  fallback: string,
): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new BadRequestException(result.error.issues[0]?.message ?? fallback);
  return result.data;
}

/** FR-1.6: Admin management of curriculum domains, skills, criteria, topics, and activity templates. */
@Controller('admin/curriculum')
@Permissions('MANAGE_CLASSROOMS')
export class AdminCurriculumController {
  constructor(private readonly curriculum: CurriculumService) {}

  @Get()
  catalog() {
    return this.curriculum.adminCatalog();
  }

  @Post('skills')
  createSkill(@CurrentUser() admin: Principal, @Body() value: unknown) {
    return this.curriculum.createSkill(
      admin,
      parse(createSkillSchema, value, 'Kiểm tra mã, tên và mô tả chuẩn.'),
    );
  }

  @Patch('skills/:skillCode')
  updateSkill(
    @CurrentUser() admin: Principal,
    @Param('skillCode') skillCode: string,
    @Body() value: unknown,
  ) {
    return this.curriculum.updateSkill(
      admin,
      skillCode,
      parse(updateSkillSchema, value, 'Thông tin cập nhật chuẩn không hợp lệ.'),
    );
  }

  @Delete('skills/:skillCode')
  @HttpCode(200)
  deleteSkill(
    @CurrentUser() admin: Principal,
    @Param('skillCode') skillCode: string,
  ) {
    return this.curriculum.deleteSkill(admin, skillCode);
  }

  @Post('criteria')
  createCriterion(@CurrentUser() admin: Principal, @Body() value: unknown) {
    return this.curriculum.createCriterion(
      admin,
      parse(createCriterionSchema, value, 'Kiểm tra mã chỉ số, chuẩn và mô tả.'),
    );
  }

  @Patch('criteria/:criterionCode')
  updateCriterion(
    @CurrentUser() admin: Principal,
    @Param('criterionCode') criterionCode: string,
    @Body() value: unknown,
  ) {
    return this.curriculum.updateCriterion(
      admin,
      criterionCode,
      parse(updateCriterionSchema, value, 'Thông tin cập nhật chỉ số không hợp lệ.'),
    );
  }

  @Delete('criteria/:criterionCode')
  @HttpCode(200)
  deleteCriterion(
    @CurrentUser() admin: Principal,
    @Param('criterionCode') criterionCode: string,
  ) {
    return this.curriculum.deleteCriterion(admin, criterionCode);
  }

  @Post('topics')
  createTopic(@CurrentUser() admin: Principal, @Body() value: unknown) {
    return this.curriculum.createTopic(
      admin,
      parse(createTopicSchema, value, 'Kiểm tra mã và tên chủ đề.'),
    );
  }

  @Patch('topics/:topicId')
  updateTopic(
    @CurrentUser() admin: Principal,
    @Param('topicId', ParseUUIDPipe) topicId: string,
    @Body() value: unknown,
  ) {
    return this.curriculum.updateTopic(
      admin,
      topicId,
      parse(updateTopicSchema, value, 'Thông tin cập nhật chủ đề không hợp lệ.'),
    );
  }

  @Delete('topics/:topicId')
  @HttpCode(200)
  deleteTopic(
    @CurrentUser() admin: Principal,
    @Param('topicId', ParseUUIDPipe) topicId: string,
  ) {
    return this.curriculum.deleteTopic(admin, topicId);
  }
}
