import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Query,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { aiHistoryQuerySchema, tokenUsageQuerySchema } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../auth/decorators/auth.decorators.js';
import { TokenUsageService } from './token-usage.service.js';
import { ExchangeRateService } from './exchange-rate.service.js';
import { BrowserRequestGuard } from '../auth/guards/browser-request.guard.js';

function parse(query: unknown) {
  const result = tokenUsageQuerySchema.safeParse(query);
  if (!result.success)
    throw new BadRequestException(
      'Khoảng ngày hoặc bộ lọc không hợp lệ (tối đa 366 ngày).',
    );
  return result.data;
}
@Controller('token-usage')
export class TokenUsageController {
  constructor(private readonly usage: TokenUsageService, private readonly currency: ExchangeRateService) {}
  @Post('exchange-rate/sync')
  @Permissions('READ_OWN_ACCOUNT')
  @UseGuards(ThrottlerGuard, BrowserRequestGuard)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @Header('Cache-Control', 'no-store')
  syncExchangeRate() { return this.currency.sync(); }
  @Get('history')
  @Roles('ROLE_ADMIN')
  @Permissions('MANAGE_USERS')
  @Throttle({ private: { ttl: 60_000, limit: 30 } })
  @Header('Cache-Control', 'no-store')
  history(@CurrentUser() user: Principal, @Query() query: unknown) {
    const parsed = aiHistoryQuerySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Bộ lọc lịch sử AI không hợp lệ.');
    return this.usage.history(user, parsed.data);
  }
  @Get('me')
  @Throttle({ private: { ttl: 60_000, limit: 30 } })
  @Permissions('READ_OWN_ACCOUNT')
  @Header('Cache-Control', 'no-store')
  mine(@CurrentUser() user: Principal, @Query() query: unknown) {
    return this.usage.report(user, parse(query), false);
  }
  @Get('teachers')
  @Throttle({ private: { ttl: 60_000, limit: 30 } })
  @Roles('ROLE_ADMIN')
  @Permissions('MANAGE_USERS')
  @Header('Cache-Control', 'no-store')
  teachers(@CurrentUser() user: Principal, @Query() query: unknown) {
    return this.usage.report(user, parse(query), true);
  }
}
