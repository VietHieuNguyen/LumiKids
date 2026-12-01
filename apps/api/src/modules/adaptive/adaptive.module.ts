import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { EvaluationProfileModule } from '../evaluation-profile/evaluation-profile.module.js';
import { ClassroomsModule } from '../classrooms/classrooms.module.js';
import { LearningContentModule } from '../learning-content/learning-content.module.js';
import { AdaptiveAssignmentsService } from './application/adaptive-assignments.service.js';
import { RecommendationsService } from './application/recommendations.service.js';
import { PrismaRecommendationSources } from './infrastructure/prisma-recommendation-sources.js';
import { RecommendationsController } from './presentation/recommendations.controller.js';
import { AdaptiveAssignmentsController } from './presentation/adaptive-assignments.controller.js';

/**
 * Adaptive Learning Engine v1 (ADAPT-1). States are written by the evaluation-profile module after
 * each completed session (PrismaAdaptiveStates, exported there); this module serves suggestions.
 */
@Module({
  imports: [PrismaModule, EvaluationProfileModule, LearningContentModule, ClassroomsModule],
  controllers: [RecommendationsController, AdaptiveAssignmentsController],
  providers: [RecommendationsService, PrismaRecommendationSources, AdaptiveAssignmentsService],
})
export class AdaptiveModule {}
