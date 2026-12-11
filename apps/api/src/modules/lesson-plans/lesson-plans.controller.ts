import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  createLessonPlanSchema,
  lessonAiDraftRequestSchema,
  lessonAiRewriteRequestSchema,
  lessonPlanQuerySchema,
  saveLessonPlanSchema,
} from '@lumikids/shared';
import { CurrentUser, Permissions } from '../auth/decorators/auth.decorators.js';
import type { Principal } from '../../common/security/principal.js';
import { parse } from '../family/parse.js';
import { LESSON_IMPORT_MAX_BYTES, extractLessonImportText, type LessonImportFile } from './lesson-import.js';
import { LessonAiService } from './lesson-ai.service.js';
import { LessonPlansService } from './lesson-plans.service.js';

const INVALID = 'Kiểm tra tên giáo án, các phần nội dung và danh sách hoạt động (tối đa 30).';

@Controller('teacher/lesson-plans')
@Permissions('MANAGE_LESSON_PLANS')
export class LessonPlansController {
  constructor(
    private readonly plans: LessonPlansService,
    private readonly ai: LessonAiService,
  ) {}

  @Get()
  list(@CurrentUser() teacher: Principal, @Query() value: unknown) {
    return this.plans.list(teacher, parse(lessonPlanQuerySchema, value, 'Bộ lọc giáo án không hợp lệ.'));
  }
  /** UC-AI-07: reads text from an uploaded file so the teacher can review it before creating a draft. */
  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: LESSON_IMPORT_MAX_BYTES, files: 1, fields: 0, parts: 2 } }))
  importFile(@UploadedFile() file?: LessonImportFile) {
    return extractLessonImportText(file);
  }
  /** UC-AI-01: a draft to review. It is not saved; the teacher creates the plan from it. */
  @Post('ai-draft')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  aiDraft(@CurrentUser() teacher: Principal, @Body() value: unknown) {
    return this.ai.draft(
      teacher,
      parse(lessonAiDraftRequestSchema, value, 'Nhập chủ đề, nhóm tuổi, chuẩn và thời lượng từ 10 đến 120 phút.'),
    );
  }
  /** UC-AI-02: a new text for one part. The plan itself is not changed. */
  @Post(':lessonPlanId/ai-rewrite')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  aiRewrite(
    @CurrentUser() teacher: Principal,
    @Param('lessonPlanId', ParseUUIDPipe) id: string,
    @Body() value: unknown,
  ) {
    return this.ai.rewrite(
      teacher,
      id,
      parse(lessonAiRewriteRequestSchema, value, 'Nội dung viết lại tối đa 4000 ký tự, yêu cầu tối đa 500 ký tự.'),
    );
  }
  @Post()
  create(@CurrentUser() teacher: Principal, @Body() value: unknown) {
    return this.plans.create(teacher, parse(createLessonPlanSchema, value, INVALID));
  }
  @Get(':lessonPlanId')
  detail(@CurrentUser() teacher: Principal, @Param('lessonPlanId', ParseUUIDPipe) id: string) {
    return this.plans.detail(teacher, id);
  }
  @Put(':lessonPlanId')
  save(
    @CurrentUser() teacher: Principal,
    @Param('lessonPlanId', ParseUUIDPipe) id: string,
    @Body() value: unknown,
  ) {
    return this.plans.save(teacher, id, parse(saveLessonPlanSchema, value, INVALID));
  }
  @Post(':lessonPlanId/duplicate')
  duplicate(@CurrentUser() teacher: Principal, @Param('lessonPlanId', ParseUUIDPipe) id: string) {
    return this.plans.duplicate(teacher, id);
  }
  @Delete(':lessonPlanId')
  @HttpCode(200)
  async remove(@CurrentUser() teacher: Principal, @Param('lessonPlanId', ParseUUIDPipe) id: string) {
    await this.plans.remove(teacher, id);
    return null;
  }
}
