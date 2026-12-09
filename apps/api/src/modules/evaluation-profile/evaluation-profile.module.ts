import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import assessmentProfileConfig from '../../common/config/assessment-profile.config.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { ClassroomsModule } from '../classrooms/classrooms.module.js';
import { AssessmentDraftsService } from './application/assessment-drafts.service.js';
import { AssessmentDraftsController } from './presentation/assessment-drafts.controller.js';
import { DRAFT_WRITER } from './domain/assessment-draft-writer.js';
import { MockDraftWriter } from './infrastructure/mock-draft-writer.js';
import { HttpDraftWriter } from './infrastructure/http-draft-writer.js';
import { TokenUsageModule } from '../token-usage/token-usage.module.js';
import type { ConfigType } from '@nestjs/config';
import aiConfig from '../../common/config/ai.config.js';
import { TokenUsageService } from '../token-usage/token-usage.service.js';
import type { DraftWriter } from './domain/assessment-draft-writer.js';
import { PrismaAdaptiveStates } from '../adaptive/infrastructure/prisma-adaptive-states.js';
import { PendingAssessmentSweeper } from './infrastructure/pending-assessment-sweeper.js';
import { PrismaAssessmentProfileReader } from './infrastructure/prisma-assessment-profile-reader.js';
import { AssessmentProfileController } from './presentation/assessment-profile.controller.js';
import { PrismaAssessmentSnapshots } from './infrastructure/prisma-assessment-snapshots.js';

@Module({
  imports: [PrismaModule, ClassroomsModule, TokenUsageModule, ConfigModule.forFeature(assessmentProfileConfig), ConfigModule.forFeature(aiConfig)],
  controllers: [AssessmentProfileController, AssessmentDraftsController],
  providers: [
    PrismaAssessmentSnapshots,
    PrismaAssessmentProfileReader,
    PendingAssessmentSweeper,
    PrismaAdaptiveStates,
    AssessmentDraftsService,
    {
      provide: DRAFT_WRITER,
      inject: [aiConfig.KEY, TokenUsageService],
      useFactory: (config: ConfigType<typeof aiConfig>, usage: TokenUsageService): DraftWriter =>
        config.url && config.token ? new HttpDraftWriter(config, usage) : new MockDraftWriter(),
    },
  ],
  exports: [
    PrismaAssessmentSnapshots,
    PrismaAssessmentProfileReader,
    PrismaAdaptiveStates,
  ],
})
export class EvaluationProfileModule {}
