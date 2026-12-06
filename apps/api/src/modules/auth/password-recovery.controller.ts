import { BadRequestException, Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { forgotPasswordSchema, resetPasswordSchema } from '@lumikids/shared';
import { Public } from './decorators/auth.decorators.js';
import { BrowserRequestGuard } from './guards/browser-request.guard.js';
import { PasswordRecoveryService } from './password-recovery.service.js';

@Controller('auth')
@UseGuards(ThrottlerGuard, BrowserRequestGuard)
export class PasswordRecoveryController {
  constructor(private readonly recovery: PasswordRecoveryService) {}
  @Post('forgot-password')
  @Public()
  @HttpCode(202)
  @Throttle({ default: { ttl: 3_600_000, limit: 10 } })
  request(@Body() value: unknown) {
    const input = forgotPasswordSchema.safeParse(value);
    if (!input.success) throw new BadRequestException('Email không hợp lệ.');
    return this.recovery.request(input.data.email);
  }
  @Post('reset-password')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { ttl: 900_000, limit: 20 } })
  async reset(@Body() value: unknown) {
    const input = resetPasswordSchema.safeParse(value);
    if (!input.success) throw new BadRequestException('Nhập email, mã 6 chữ số và mật khẩu mới từ 10 đến 128 ký tự.');
    await this.recovery.reset(input.data);
    return { reset: true };
  }
}
