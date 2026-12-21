import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  Query,
} from '@nestjs/common';
import { reviewInputSchema } from '@lumikids/shared';
import { z } from 'zod';
import type { Principal } from '../../common/security/principal.js';
import {
  CurrentUser,
  Permissions,
  Roles,
} from '../auth/decorators/auth.decorators.js';
import { SystemReviewsService } from './system-reviews.service.js';

const pageSchema = z.coerce.number().int().min(1).max(1000000).default(1);

@Controller()
export class SystemReviewsController {
  constructor(private readonly reviews: SystemReviewsService) {}

  @Get('system-reviews')
  @Roles('ROLE_TEACHER', 'ROLE_GUARDIAN')
  community(@Query('page') value: unknown) {
    const page = pageSchema.safeParse(value);
    if (!page.success) throw new BadRequestException('Trang không hợp lệ.');
    return this.reviews.community(page.data);
  }

  @Get('system-reviews/me')
  @Roles('ROLE_TEACHER', 'ROLE_GUARDIAN')
  mine(@CurrentUser() user: Principal) {
    return this.reviews.mine(user.userId);
  }

  @Put('system-reviews/me')
  @Roles('ROLE_TEACHER', 'ROLE_GUARDIAN')
  save(@CurrentUser() user: Principal, @Body() value: unknown) {
    const input = reviewInputSchema.safeParse(value);
    if (!input.success)
      throw new BadRequestException(
        'Chọn từ 1 đến 5 sao và nhập tối đa 1.000 ký tự góp ý.',
      );
    return this.reviews.save(user, input.data);
  }

  @Get('admin/system-reviews')
  @Permissions('MANAGE_USERS')
  list(@Query('page') value: unknown) {
    const page = pageSchema.safeParse(value);
    if (!page.success) throw new BadRequestException('Trang không hợp lệ.');
    return this.reviews.list(page.data);
  }
}
