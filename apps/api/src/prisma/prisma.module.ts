import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import childDataConfig from '../common/config/child-data.config.js';
import databaseConfig from '../common/config/database.config.js';
import { PrismaService } from './prisma.service.js';

@Module({
  imports: [ConfigModule.forFeature(databaseConfig), ConfigModule.forFeature(childDataConfig)],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
