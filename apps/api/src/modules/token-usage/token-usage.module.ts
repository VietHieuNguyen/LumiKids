import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import usagePricingConfig from '../../common/config/usage-pricing.config.js';
import authConfig from '../../common/config/auth.config.js';
import { ExchangeRateService } from './exchange-rate.service.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { TokenUsageController } from './token-usage.controller.js';
import { TokenUsageService } from './token-usage.service.js';

@Module({
  imports: [PrismaModule, ConfigModule.forFeature(usagePricingConfig), ConfigModule.forFeature(authConfig)],
  controllers: [TokenUsageController],
  providers: [TokenUsageService, ExchangeRateService],
  exports: [TokenUsageService],
})
export class TokenUsageModule {}
