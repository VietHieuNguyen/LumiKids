import { BadRequestException, Controller, Get, Header, Query } from '@nestjs/common';
import { adminActivityRangeSchema } from '@lumikids/shared';
import { Permissions } from '../auth/decorators/auth.decorators.js';
import { AdminOverviewService } from './admin-overview.service.js';

@Controller('admin/overview')
@Permissions('MANAGE_CLASSROOMS')
export class AdminOverviewController {
  constructor(private readonly overview: AdminOverviewService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get() {
    return this.overview.overview();
  }

  @Get('activity')
  @Header('Cache-Control', 'no-store')
  activity(@Query() query: unknown) {
    const range = adminActivityRangeSchema.safeParse(query);
    if (!range.success) throw new BadRequestException('Chọn khoảng ngày hợp lệ, tối đa 366 ngày.');
    return this.overview.activity(range.data);
  }
}
