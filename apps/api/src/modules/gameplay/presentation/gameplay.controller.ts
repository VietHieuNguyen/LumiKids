import { z } from 'zod';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  playableGameQuerySchema,
  presenceSignalSchema,
  startPlaySessionSchema,
  submitInteractionsSchema,
} from '@lumikids/shared';
import {
  ChildRoute,
  CurrentChild,
  Permissions,
} from '../../auth/decorators/auth.decorators.js';
import type { ChildPrincipal } from '../../../common/security/principal.js';
import { GameplayService } from '../application/gameplay.service.js';

/** Child-only: requires a child access token (sign-in with a login code). */
@Controller('gameplay')
@ChildRoute()
export class GameplayController {
  private readonly logger = new Logger(GameplayController.name);
  constructor(private readonly gameplay: GameplayService) {}

  @Get('me')
  @Permissions('READ_OWN_PLAY_SESSIONS')
  corner(@CurrentChild() child: ChildPrincipal) {
    return this.gameplay.corner(child);
  }

  @Get('assignments')
  @Permissions('PLAY_GAMES')
  assignments(@CurrentChild() child: ChildPrincipal) {
    return this.gameplay.listAssignments(child);
  }

  @Get('assignments/pending-replays')
  @Permissions('PLAY_GAMES')
  pendingReplays(@CurrentChild() child: ChildPrincipal) {
    return this.gameplay.pendingReplays(child);
  }

  /** After the deadline the child asks the teacher to play again; idempotent while pending. */
  @Post('assignments/:assignmentId/replay-requests')
  @Permissions('PLAY_GAMES')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  requestReplay(
    @CurrentChild() child: ChildPrincipal,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body() body:unknown,
  ) {
    const parsed = z.object({ versionId: z.uuid().optional(), requestKey: z.uuid().optional() }).safeParse(body ?? {});
    if(!parsed.success) throw new BadRequestException();
    return this.gameplay.requestReplay(child, assignmentId, parsed.data.versionId, parsed.data.requestKey);
  }

  @Get('games')
  @Permissions('PLAY_GAMES')
  list(@CurrentChild() child: ChildPrincipal, @Query() value: unknown) {
    const parsed = playableGameQuerySchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Bộ lọc trò chơi không hợp lệ.');
    return this.gameplay.listGames(child, parsed.data);
  }

  @Get('games/:versionId')
  @Permissions('PLAY_GAMES')
  detail(
    @CurrentChild() child: ChildPrincipal,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query('assignmentId', new ParseUUIDPipe({ optional: true })) assignmentId?: string,
  ) {
    return this.gameplay.gameDetail(child, versionId, assignmentId);
  }

  @Get('games/:versionId/assets/:assetId/read-url')
  @Permissions('PLAY_GAMES')
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: 600, ttl: 60_000 },
    private: { limit: 600, ttl: 60_000 },
  })
  readUrl(
    @CurrentChild() child: ChildPrincipal,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    return this.gameplay.assetReadUrl(child, versionId, assetId);
  }

  @Post('sessions')
  @Permissions('PLAY_GAMES')
  start(@CurrentChild() child: ChildPrincipal, @Body() value: unknown) {
    const parsed = startPlaySessionSchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Yêu cầu bắt đầu lượt chơi không hợp lệ.');
    return this.gameplay.start(child, parsed.data);
  }

  @Get('sessions/:sessionId')
  @Permissions('READ_OWN_PLAY_SESSIONS')
  get(
    @CurrentChild() child: ChildPrincipal,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.gameplay.get(child, sessionId);
  }

  @Post('sessions/:sessionId/events')
  @HttpCode(200)
  @Permissions('SUBMIT_OWN_INTERACTIONS')
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: 240, ttl: 60_000 },
    private: { limit: 240, ttl: 60_000 },
  })
  submit(
    @CurrentChild() child: ChildPrincipal,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() value: unknown,
  ) {
    const parsed = submitInteractionsSchema.safeParse(value);
    if (!parsed.success) {
      // FR-3.6 AC-04: rejected and logged (issue paths only, never the child's answers).
      this.logger.warn(
        `INTERACTION_SCHEMA_REJECTED session=${sessionId} issues=${parsed.error.issues
          .slice(0, 5)
          .map((issue) => issue.path.join('.') || 'root')
          .join(',')}`,
      );
      throw new BadRequestException('Dữ liệu thao tác không hợp lệ.');
    }
    return this.gameplay.submit(child, sessionId, parsed.data.events);
  }

  /** Heartbeat while the game is on screen, PAUSED when hidden (FR-3.6 AC-05). */
  @Post('sessions/:sessionId/presence')
  @HttpCode(204)
  @Permissions('SUBMIT_OWN_INTERACTIONS')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async presence(
    @CurrentChild() child: ChildPrincipal,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() value: unknown,
  ) {
    const parsed = presenceSignalSchema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException('Tín hiệu lượt chơi không hợp lệ.');
    await this.gameplay.presence(child, sessionId, parsed.data.state);
  }

  @Post('sessions/:sessionId/abandon')
  @HttpCode(200)
  @Permissions('SUBMIT_OWN_INTERACTIONS')
  abandon(
    @CurrentChild() child: ChildPrincipal,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.gameplay.abandon(child, sessionId);
  }
}
