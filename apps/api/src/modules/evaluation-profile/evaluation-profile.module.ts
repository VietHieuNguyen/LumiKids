import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import assessmentProfileConfig from '../../common/config/assessment-profile.config.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { PrismaAdaptiveStates } from '../adaptive/infrastructure/prisma-adaptive-states.js';
import { PendingAssessmentSweeper } from './infrastructure/pending-assessment-sweeper.js';
import { PrismaAssessmentProfileReader } from './infrastructure/prisma-assessment-profile-reader.js';
import { AssessmentProfileController } from './presentation/assessment-profile.controller.js';
import { PrismaAssessmentSnapshots } from './infrastructure/prisma-assessment-snapshots.js';

@Module({
  imports: [PrismaModule, ConfigModule.forFeature(assessmentProfileConfig)],
  controllers: [AssessmentProfileController],
  providers: [
    PrismaAssessmentSnapshots,
    PrismaAssessmentProfileReader,
    PendingAssessmentSweeper,
    PrismaAdaptiveStates,
  ],
  exports: [
    PrismaAssessmentSnapshots,
    PrismaAssessmentProfileReader,
    PrismaAdaptiveStates,
  ],
})
export class EvaluationProfileModule {}
