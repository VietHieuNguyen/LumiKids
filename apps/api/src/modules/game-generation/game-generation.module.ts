import { PrismaModule } from '../../prisma/prisma.module.js';
import { PromptRoster } from '../../common/security/prompt-privacy.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import type { ConfigType } from '@nestjs/config';
import { AiClient } from '@lumikids/ai-client';
import aiConfig from '../../common/config/ai.config.js';
import { GameAssetModule } from '../game-assets/game-asset.module.js';
import { GameGenerationController } from './game-generation.controller.js';
import { GameGenerationService } from './game-generation.service.js';
import { GamePreviewAccessService } from './game-preview-access.service.js';
import { JwtModule } from '@nestjs/jwt';
import authConfig from '../../common/config/auth.config.js';
import { TokenUsageModule } from '../token-usage/token-usage.module.js';

@Module({
  imports: [
    PrismaModule,
    TokenUsageModule,
    ConfigModule.forFeature(aiConfig),
    ConfigModule.forFeature(authConfig),
    JwtModule.register({}),
    GameAssetModule,
  ],
  controllers: [GameGenerationController],
  exports: [GamePreviewAccessService],
  providers: [
    PromptRoster,
    GameGenerationService,
    GamePreviewAccessService,
    {
      provide: AiClient,
      inject: [aiConfig.KEY],
      useFactory: (config: ConfigType<typeof aiConfig>) =>
        new AiClient({
          baseUrl: config.url ?? '',
          token: config.token ?? '',
          timeoutMs: config.timeoutMs,
        }),
    },
  ],
})
export class GameGenerationModule {}
