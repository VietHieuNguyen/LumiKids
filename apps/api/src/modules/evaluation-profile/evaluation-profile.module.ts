import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { PrismaAssessmentProfileReader } from './infrastructure/prisma-assessment-profile-reader.js';
import { AssessmentProfileController } from './presentation/assessment-profile.controller.js';
import { PrismaAssessmentSnapshots } from './infrastructure/prisma-assessment-snapshots.js';

@Module({
  imports: [PrismaModule],
  controllers: [AssessmentProfileController],
  providers: [PrismaAssessmentSnapshots, PrismaAssessmentProfileReader],
  exports: [PrismaAssessmentSnapshots],
})
export class EvaluationProfileModule {}
