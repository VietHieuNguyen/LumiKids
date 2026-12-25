import type { Response } from 'express';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  gameAgeGroupSchema,
  gameLibraryQuerySchema,
  gameStatusSchema,
  saveGameSchema,
} from '@lumikids/shared';
import {
  CurrentUser,
  Permissions,
} from '../auth/decorators/auth.decorators.js';
import type { Principal } from '../../common/security/principal.js';
import { GameLibraryService } from './game-library.service.js';

@Controller('game-library')
export class GameLibraryController {
  constructor(private readonly games: GameLibraryService) {}
  @Get()
  @Permissions('READ_GAMES')
  list(@CurrentUser() user: Principal, @Query() value: unknown) {
    const parsed = gameLibraryQuerySchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Bộ lọc kho trò chơi không hợp lệ.');
    return this.games.list(user, parsed.data);
  }
  /** Built-in activities (one per game type, one criterion each) with their version counts. */
  @Get('activities')
  @Permissions('READ_GAMES')
  activities(@CurrentUser() user: Principal) {
    return this.games.activities(user);
  }
  @Post()
  @Permissions('READ_GAMES', 'SAVE_GAMES', 'GENERATE_GAME_CONTENT')
  save(@CurrentUser() user: Principal, @Body() value: unknown) {
    const parsed = saveGameSchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException(
        'Kiểm tra độ khó, nhóm tuổi và xác nhận duyệt nội dung.',
      );
    return this.games.save(user, parsed.data);
  }
  @Get(':versionId')
  @Permissions('READ_GAMES')
  detail(
    @CurrentUser() user: Principal,
    @Param('versionId', ParseUUIDPipe) id: string,
  ) {
    return this.games.detail(user, id);
  }
  @Patch(':versionId/status')
  @Permissions('READ_GAMES')
  status(
    @CurrentUser() user: Principal,
    @Param('versionId', ParseUUIDPipe) id: string,
    @Body() value: unknown,
  ) {
    const parsed = gameStatusSchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Trạng thái trò chơi không hợp lệ.');
    return this.games.status(user, id, parsed.data.status);
  }
  @Patch(':versionId/age-group')
  @Permissions('READ_GAMES')
  ageGroup(
    @CurrentUser() user: Principal,
    @Param('versionId', ParseUUIDPipe) id: string,
    @Body() value: unknown,
  ) {
    const parsed = gameAgeGroupSchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Nhóm tuổi không hợp lệ.');
    return this.games.ageGroup(user, id, parsed.data.ageGroupId);
  }
  @Get(':versionId/assets/:assetId/thumbnail')
  @Permissions('READ_GAMES')
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: 600, ttl: 60_000 },
    private: { limit: 600, ttl: 60_000 },
  })
  async thumbnail(
    @CurrentUser() user: Principal,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Res() response: Response,
  ) {
    const image = await this.games.thumbnail(user, versionId, assetId);
    response.type('image/webp').vary('Authorization').set({
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    }).send(image);
  }

  @Get(':versionId/assets/:assetId/read-url')
  @Permissions('READ_GAMES')
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: 600, ttl: 60_000 },
    private: { limit: 600, ttl: 60_000 },
  })
  readUrl(
    @CurrentUser() user: Principal,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    return this.games.readUrl(user, versionId, assetId);
  }
}
