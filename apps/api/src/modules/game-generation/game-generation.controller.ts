import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { GenerateGameInput } from '@lumikids/ai-client';
import type { Principal } from '../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
} from '../auth/decorators/auth.decorators.js';
import { GenerateGameValidationPipe } from './dto/generate-game.dto.js';
import { GameGenerationService } from './game-generation.service.js';
import { GamePreviewAccessService } from './game-preview-access.service.js';
import { z } from 'zod';

const previewRequestSchema = z.strictObject({
  previewToken: z.string().min(1).max(16384),
});

@Controller('game-generation')
export class GameGenerationController {
  constructor(
    private readonly generation: GameGenerationService,
    private readonly preview: GamePreviewAccessService,
  ) {}
  @Post('generate')
  @HttpCode(200)
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  async generate(
    @CurrentUser() user: Principal,
    @Body(GenerateGameValidationPipe) input: GenerateGameInput,
  ) {
    const result = await this.generation.generate(user, input);
    return {
      ...result,
      generation: {
        ...result.generation,
        preview: await this.preview.issue(user, result.gameContent),
      },
    };
  }

  /** Pictures an adult may choose per NON_STANDARD_MEASUREMENT stage, with short-lived image URLs. */
  @Get('spatial-position-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  spatialAssets(@CurrentUser() user: Principal) {
    return this.generation.spatialAssetChoices(user);
  }

  @Get('measurement-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  measurementAssets(@CurrentUser() user: Principal) {
    return this.generation.measurementAssetChoices(user);
  }

  /** Chỉ số 48: daily-activity pictures an adult may put in a three-day diary stage. */
  @Get('time-sequence-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  timeSequenceAssets(@CurrentUser() user: Principal) {
    return this.generation.timeSequenceAssetChoices(user);
  }

  /** Read-only catalog of ACTIVE animals and environments with images for adult prompt reference. */
  @Get('reference-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  referenceAssets(@CurrentUser() user: Principal) {
    return this.generation.referenceAssetCatalog(user);
  }

  /** Countable ACTIVE assets (fruits, animals, school supplies, toys, etc.) for Chỉ số 43. */
  @Get('comparison-change-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  comparisonAssets(@CurrentUser() user: Principal) {
    return this.generation.comparisonAssetChoices(user);
  }

  /** Verified shape-tagged everyday objects for Chỉ số 45 (Nhận biết hình). */
  @Get('shape-recognition-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  shapeAssets(@CurrentUser() user: Principal) {
    return this.generation.shapeAssetChoices(user);
  }

  /** ACTIVE shadow-paired library assets for deterministic MATCHING (Ghép cặp bóng). */
  @Get('matching-assets')
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  matchingAssets(@CurrentUser() user: Principal) {
    return this.generation.matchingAssetChoices(user);
  }

  @Post('preview-assets/:id/read-url')
  @HttpCode(200)
  @Permissions('GENERATE_GAME_CONTENT')
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: 600, ttl: 60_000 },
    private: { limit: 600, ttl: 60_000 },
  })
  readPreviewAsset(
    @CurrentUser() user: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const parsed = previewRequestSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Invalid preview access request.');
    return this.preview.readUrl(user, id, parsed.data.previewToken);
  }
}
