import { PromptRoster } from '../../common/security/prompt-privacy.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import type { ConfigType } from '@nestjs/config';
import aiConfig from '../../common/config/ai.config.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { TokenUsageModule } from '../token-usage/token-usage.module.js';
import { TokenUsageService } from '../token-usage/token-usage.service.js';
import { HttpLessonAiWriter } from './http-lesson-ai-writer.js';
import { LessonAiService } from './lesson-ai.service.js';
import { LESSON_AI_WRITER } from './lesson-ai.writer.js';
import type { LessonAiWriter } from './lesson-ai.writer.js';
import { LessonPlansController } from './lesson-plans.controller.js';
import { LessonPlansRepository } from './lesson-plans.repository.js';
import { LessonPlansService } from './lesson-plans.service.js';

@Module({
  imports: [PrismaModule, TokenUsageModule, ConfigModule.forFeature(aiConfig)],
  controllers: [LessonPlansController],
  providers: [
    LessonPlansRepository,
    LessonPlansService,
    PromptRoster,
    LessonAiService,
    {
      provide: LESSON_AI_WRITER,
      inject: [aiConfig.KEY, TokenUsageService],
      useFactory: (config: ConfigType<typeof aiConfig>, usage: TokenUsageService): LessonAiWriter =>
        new HttpLessonAiWriter(config, usage),
    },
  ],
})
export class LessonPlansModule {}
