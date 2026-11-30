import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { EvaluationProfileModule } from '../evaluation-profile/evaluation-profile.module.js';
import { LearningContentModule } from '../learning-content/learning-content.module.js';
import { RecommendationsService } from './application/recommendations.service.js';
import { PrismaRecommendationSources } from './infrastructure/prisma-recommendation-sources.js';
import { RecommendationsController } from './presentation/recommendations.controller.js';

/**
 * Adaptive Learning Engine v1 (ADAPT-1). States are written by the evaluation-profile module after
 * each completed session (PrismaAdaptiveStates, exported there); this module serves suggestions.
 */
@Module({
  imports: [PrismaModule, EvaluationProfileModule, LearningContentModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, PrismaRecommendationSources],
})
export class AdaptiveModule {}
