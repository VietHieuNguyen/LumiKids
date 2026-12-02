import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { notificationQuerySchema } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { CurrentUser, Permissions } from '../auth/decorators/auth.decorators.js';
import { NotificationsService } from './notifications.service.js';

@Controller('family/notifications')
@Permissions('MANAGE_FAMILY')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() guardian: Principal, @Query() query: unknown) {
    const parsed = notificationQuerySchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException('Tham số thông báo không hợp lệ.');
    return this.notifications.listForGuardian(guardian, parsed.data.limit);
  }

  @Patch(':notificationId/read')
  markRead(
    @CurrentUser() guardian: Principal,
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
  ) {
    return this.notifications.markRead(guardian, notificationId);
  }

  @Post('read-all')
  @HttpCode(200)
  markAllRead(@CurrentUser() guardian: Principal) {
    return this.notifications.markAllRead(guardian);
  }
}
