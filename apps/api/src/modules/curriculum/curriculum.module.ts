import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { AdminCurriculumController } from './admin-curriculum.controller.js';
import { CurriculumController } from './curriculum.controller.js';
import { CurriculumService } from './curriculum.service.js';
import { CurriculumRepository } from './curriculum.repository.js';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [CurriculumController, AdminCurriculumController],
  providers: [CurriculumService, CurriculumRepository],
  exports: [CurriculumService],
})
export class CurriculumModule {}
