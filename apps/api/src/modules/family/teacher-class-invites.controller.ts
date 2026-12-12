import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { createClassInviteSchema, decideJoinRequestSchema, joinRequestBatchSchema, joinRequestPageQuerySchema } from '@lumikids/shared';
import { CurrentUser, Permissions } from '../auth/decorators/auth.decorators.js';
import type { Principal } from '../../common/security/principal.js';
import { ClassInvitesService } from './class-invites.service.js';
import { parse } from './parse.js';

/** Invitations of one of the teacher's classes and the guardians' join requests. */
@Controller('teacher/classrooms/:classId')
@Permissions('READ_OWN_CLASSROOMS', 'MANAGE_CLASS_INVITES')
export class TeacherClassInvitesController {
  constructor(private readonly invites: ClassInvitesService) {}

  @Get('invites')
  list(@CurrentUser() teacher: Principal, @Param('classId', ParseUUIDPipe) classId: string) {
    return this.invites.list(teacher, classId);
  }
  @Post('invites')
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() value: unknown,
  ) {
    return this.invites.create(
      teacher,
      classId,
      parse(createClassInviteSchema, value ?? {}, 'Thời hạn 1–30 ngày, tối đa 1–200 lượt dùng.'),
    );
  }
  @Post('invites/:inviteId/revoke')
  @HttpCode(200)
  revoke(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ) {
    return this.invites.revoke(teacher, classId, inviteId);
  }
  @Get('join-requests')
  @Header('Cache-Control', 'no-store')
  joinRequests(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() value: unknown,
  ) {
    const { page } = parse(joinRequestPageQuerySchema, value, 'Số trang không hợp lệ.');
    return this.invites.joinRequests(teacher, classId, page);
  }
  @Post('join-requests/approve-batch')
  @HttpCode(200)
  approveBatch(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() value: unknown,
  ) {
    const { requestIds } = parse(joinRequestBatchSchema, value, 'Chọn các yêu cầu cần duyệt.');
    return this.invites.approveBatch(teacher, classId, requestIds);
  }
  @Post('join-requests/:requestId/decision')
  @HttpCode(200)
  decide(
    @CurrentUser() teacher: Principal,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() value: unknown,
  ) {
    return this.invites.decide(
      teacher,
      classId,
      requestId,
      parse(decideJoinRequestSchema, value, 'Chọn duyệt hoặc từ chối.').approve,
    );
  }
}
