import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { SystemReviewsController } from './system-reviews.controller.js';
import { SystemReviewsService } from './system-reviews.service.js';
import { ImprovementSurveysController } from './improvement-surveys.controller.js';
import { ImprovementSurveysService } from './improvement-surveys.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [
    SystemReviewsController,
    ImprovementSurveysController,
  ],
  providers: [SystemReviewsService, ImprovementSurveysService],
})
export class SystemReviewsModule {}
