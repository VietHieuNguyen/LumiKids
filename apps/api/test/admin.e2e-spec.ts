import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { randomBytes, randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { TeacherAccountsService } from '../src/modules/auth/teacher-accounts.service.js';
import { GuardianAccountsService } from '../src/modules/auth/guardian-accounts.service.js';
import { AccountProfileService } from '../src/modules/auth/account-profile.service.js';
import { AdminOverviewService } from '../src/modules/admin-overview/admin-overview.service.js';
import { SiteSettingsService } from '../src/modules/site-settings/site-settings.service.js';
import { ClassroomsService } from '../src/modules/classrooms/classrooms.service.js';
import { configureHttp } from '../src/common/http/configure-http.js';
import {
  stubStorageEnvironment,
  teacherFixture,
} from './game-asset.fixtures.js';
import type { Principal } from '../src/common/security/principal.js';

const testSessionId = randomUUID();

describe('Admin HTTP contract (offline; services mocked)', () => {
  let app: INestApplication;
  let actor: Principal;
  const secret = randomBytes(48).toString('base64url');
  const teacher: Principal = {
    ...teacherFixture,
    permissions: ['READ_OWN_ACCOUNT', 'READ_OWN_CLASSROOMS'],
  };
  const admin: Principal = {
    ...teacherFixture,
    userId: randomUUID(),
    roles: ['ROLE_ADMIN'],
    permissions: ['READ_OWN_ACCOUNT', 'MANAGE_CLASSROOMS', 'MANAGE_USERS'],
  };
  const accounts = {
    list: vi.fn(() => Promise.resolve([])),
    create: vi.fn(() =>
      Promise.resolve({ account: {}, temporaryPassword: 'abcd-efgh-jkmn' }),
    ),
    changeOwnPassword: vi.fn(() => Promise.resolve()),
    bulkStatus: vi.fn(() => Promise.resolve({ updated: [], skipped: [] })),
    detail: vi.fn(() => Promise.resolve({})),
  };
  const overview = { overview: vi.fn(() => Promise.resolve({ totals: {} })) };
  const surveys = {
    findFirst: vi.fn<() => Promise<{ invitedAt: Date; answeredAt: Date | null } | null>>().mockResolvedValue(null),
    create: vi.fn(async () => ({ id: randomUUID() })),
    updateMany: vi.fn(async () => ({ count: 1 })),
    groupBy: vi.fn(async () => [
      { ease: 'OK', usefulness: 'VERY', priorities: ['SPEED', 'GAMES'], _count: 2 },
      { ease: 'HARD', usefulness: 'VERY', priorities: ['GAMES'], _count: 1 },
    ]),
    findMany: vi.fn(async () => []),
  };
  const reviews = {
    count: vi.fn(async () => 0),
    upsert: vi.fn(async () => ({ rating: 4, comment: 'Dễ dùng' })),
    findUnique: vi.fn(async () => null),
    aggregate: vi.fn(async () => ({ _count: 3, _avg: { rating: 4 } })),
    groupBy: vi.fn(async () => [
      { rating: 5, _count: 2 },
      { rating: 2, _count: 1 },
    ]),
    findMany: vi.fn(async () => []),
  };
  const profiles = {
    get: vi.fn(() => Promise.resolve({})),
    update: vi.fn(() => Promise.resolve({})),
  };
  const site = {
    getFresh: vi.fn(() => Promise.resolve({ siteName: 'Updated' })),
    get: vi.fn(() => Promise.resolve({ siteName: 'LumiKids' })),
    update: vi.fn(() => Promise.resolve({})),
    replaceLogo: vi.fn(() => Promise.resolve({})),
    removeLogo: vi.fn(() => Promise.resolve({})),
    logo: vi.fn(() =>
      Promise.resolve({ body: Buffer.from('png'), mimeType: 'image/png' }),
    ),
  };
  const catalogue = {
    ageGroupUsage: vi.fn(() => Promise.resolve([])),
    renameAgeGroup: vi.fn(() => Promise.resolve({})),
    reorderAgeGroups: vi.fn(() => Promise.resolve([])),
    schoolYearUsage: vi.fn(() => Promise.resolve([])),
  };
  const guardians = {
    page: vi.fn(() => Promise.resolve({ items: [], total: 0, counts: {} })),
    ids: vi.fn(() => Promise.resolve({ items: [], truncated: false })),
    update: vi.fn(() => Promise.resolve({})),
    resetPassword: vi.fn(() =>
      Promise.resolve({ account: {}, temporaryPassword: 'abcd-efgh-jkmn' }),
    ),
    bulkStatus: vi.fn(() => Promise.resolve({ updated: [], skipped: [] })),
    detail: vi.fn(() => Promise.resolve({})),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    stubStorageEnvironment();
    vi.stubEnv('JWT_ACCESS_SECRET', secret);
    vi.stubEnv('AUTH_ALLOWED_ORIGINS', 'http://localhost:3000');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://fixture:fixture@localhost:5433/fixture',
    );
    actor = teacher;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        systemReview: reviews,
        improvementSurvey: surveys,
        $transaction: (queries: Promise<unknown>[] | ((tx: unknown) => unknown)) =>
          typeof queries === 'function'
            ? queries({ improvementSurvey: surveys, $queryRaw: async () => [] })
            : Promise.all(queries),
      })
      .overrideProvider(UsersService)
      .useValue({
        requireActivePrincipal: async (_userId: string, sid: string) => {
          if (sid !== testSessionId) throw new UnauthorizedException();
          return actor;
        },
      })
      .overrideProvider(TeacherAccountsService)
      .useValue(accounts)
      .overrideProvider(AdminOverviewService)
      .useValue(overview)
      .overrideProvider(GuardianAccountsService)
      .useValue(guardians)
      .overrideProvider(AccountProfileService)
      .useValue(profiles)
      .overrideProvider(SiteSettingsService)
      .useValue(site)
      .overrideProvider(ClassroomsService)
      .useValue(catalogue)
      .compile();
    app = module.createNestApplication();
    configureHttp(app);
    await app.init();
  });
  afterEach(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });
  const token = () =>
    app.get(JwtService).signAsync(
      { sid: testSessionId, tokenUse: 'access' },
      {
        secret,
        algorithm: 'HS256',
        subject: actor.userId,
        issuer: 'lumikids-api',
        audience: 'lumikids-web',
        expiresIn: 900,
        jwtid: randomUUID(),
      },
    );

  const surveyPost = async (path: string, body: object = {}) =>
    request(app.getHttpServer())
      .post('/api/v1/improvement-surveys/' + path)
      .auth(await token(), { type: 'bearer' })
      .set('Origin', 'http://localhost:3000')
      .set('X-CSRF-Protection', '1')
      .send(body);

  it('opens feedback on demand without a cooldown or history lookup', async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await surveyPost('invite');
      expect(response.status).toBe(200);
      expect(response.body.data.invitationId).toBeTruthy();
      expect(response.body.data.role).toBe('ROLE_TEACHER');
    }
    expect(surveys.create).toHaveBeenCalledTimes(3);
    expect(surveys.findFirst).not.toHaveBeenCalled();
    actor = admin;
    expect((await surveyPost('invite')).status).toBe(403);
  });

  it('accepts only valid selections for an open invitation belonging to this adult', async () => {
    actor = { ...teacher, roles: ['ROLE_GUARDIAN'] };
    const invitationId = randomUUID();
    const valid = { invitationId, ease: 'OK', usefulness: 'VERY', priorities: ['GAMES', 'SPEED'] };
    for (const priorities of [[], ['GAMES', 'GAMES'], ['NONE', 'GAMES'], ['UNKNOWN']]) {
      expect((await surveyPost('answer', { ...valid, priorities })).status).toBe(400);
    }
    expect((await surveyPost('answer', { ...valid, suggestion: 'a'.repeat(1001) })).status).toBe(400);
    expect(surveys.updateMany).not.toHaveBeenCalled();
    expect((await surveyPost('answer', valid)).status).toBe(200);
    expect(surveys.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: actor.userId, id: invitationId, answeredAt: null, role: 'ROLE_GUARDIAN', questionnaire: 'GENERAL' }),
    }));
    expect(surveys.updateMany.mock.calls[0]).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ where: expect.objectContaining({ invitedAt: expect.anything() }) }),
    ]));
    surveys.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await surveyPost('answer', valid)).status).toBe(409);
  });

  it('binds invitations and answer choices to the authorized teaching or family context', async () => {
    const invitationId = randomUUID();
    const teaching = { invitationId, ease: 'SIMPLE', usefulness: 'OFTEN', priorities: ['PLANNING', 'ASSIGNING'] };
    const family = { invitationId, ease: 'EASY', usefulness: 'VERY', priorities: ['GAMES'] };
    expect((await surveyPost('invite', { role: 'ROLE_GUARDIAN' })).status).toBe(403);
    expect((await surveyPost('answer', family)).status).toBe(400);
    expect((await surveyPost('answer', { ...teaching, priorities: ['GAMES'] })).status).toBe(400);
    expect((await surveyPost('answer', teaching)).status).toBe(200);
    expect(surveys.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ role: 'ROLE_TEACHER', questionnaire: 'TEACHER' }),
    }));
    actor = { ...teacher, roles: ['ROLE_GUARDIAN'] };
    expect((await surveyPost('answer', teaching)).status).toBe(400);
    actor = { ...teacher, roles: ['ROLE_TEACHER', 'ROLE_GUARDIAN'] };
    const invite = await surveyPost('invite', { role: 'ROLE_GUARDIAN' });
    expect(invite.body.data.role).toBe('ROLE_GUARDIAN');
    expect(surveys.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ role: 'ROLE_GUARDIAN', questionnaire: 'GENERAL' }),
    }));
  });

  it('only lets admins read survey responses and counts each selected priority', async () => {
    const report = async () => request(app.getHttpServer())
      .get('/api/v1/admin/improvement-surveys').auth(await token(), { type: 'bearer' });
    expect((await report()).status).toBe(403);
    actor = admin;
    const response = await report();
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      total: 3, counts: { priorities: { GAMES: 3, SPEED: 2 }, usefulness: { VERY: 3 } },
    });
    for (const [audience, questionnaire] of [['teacher', 'TEACHER'], ['legacy', 'GENERAL']]) {
      await request(app.getHttpServer()).get('/api/v1/admin/improvement-surveys?audience=' + audience)
        .auth(await token(), { type: 'bearer' }).expect(200);
      expect(surveys.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
        where: { role: 'ROLE_TEACHER', questionnaire, answeredAt: { not: null } },
      }));
    }
  });

  it('restricts individual feedback to its author and the admin report', async () => {
    const self = '/api/v1/system-reviews/me';
    const report = '/api/v1/admin/system-reviews';
    const server = app.getHttpServer();
    await request(server).get(self).expect(401);
    for (const role of ['ROLE_TEACHER', 'ROLE_GUARDIAN'] as const) {
      actor = { ...teacher, userId: randomUUID(), roles: [role] };
      const jwt = await token();
      await request(server)
        .get(report)
        .auth(jwt, { type: 'bearer' })
        .expect(403);
      const result = await request(server)
        .get(self)
        .auth(jwt, { type: 'bearer' })
        .expect(200);
      expect(result.body.data).toEqual({ mine: null, total: 3, average: 4 });
      expect(reviews.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: actor.userId },
        }),
      );
      await request(server)
        .put(self)
        .auth(jwt, { type: 'bearer' })
        .set('Origin', 'http://localhost:3000')
        .set('X-CSRF-Protection', '1')
        .send({ rating: 4, comment: ' Dễ dùng ' })
        .expect(200);
      expect(reviews.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: actor.userId },
          create: { userId: actor.userId, role, rating: 4, comment: 'Dễ dùng', isPublic: false },
        }),
      );
    }
    actor = admin;
    const jwt = await token();
    await request(server)
      .put(self)
      .auth(jwt, { type: 'bearer' })
      .set('Origin', 'http://localhost:3000')
      .set('X-CSRF-Protection', '1')
      .send({ rating: 5 })
      .expect(403);
    const result = await request(server)
      .get(report)
      .auth(jwt, { type: 'bearer' })
      .expect(200);
    expect(result.body.data).toMatchObject({
      average: 4,
      total: 3,
      counts: [0, 1, 0, 0, 2],
    });
  });

  it('serves shared feedback to teachers and guardians without account identifiers', async () => {
    const path = '/api/v1/system-reviews';
    await request(app.getHttpServer()).get(path).expect(401);
    for (const role of ['ROLE_TEACHER', 'ROLE_GUARDIAN'] as const) {
      actor = { ...teacher, roles: [role] };
      reviews.findMany.mockResolvedValueOnce([{
        user: { fullName: 'Nguyễn Hà An' }, role: 'ROLE_TEACHER',
        updatedAt: new Date('2026-12-21T12:00:00.000Z'), rating: 5, comment: 'Dễ dùng',
      }] as never);
      reviews.count.mockResolvedValueOnce(21);
      const response = await request(app.getHttpServer()).get(path + '?page=2')
        .auth(await token(), { type: 'bearer' }).expect(200);
      expect(response.body.data).toEqual({
        total: 21,
        items: [{ authorName: 'An', role: 'ROLE_TEACHER', updatedAt: '2026-12-21T12:00:00.000Z', rating: 5, comment: 'Dễ dùng' }],
      });
      expect(reviews.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
        where: { isPublic: true }, skip: 20, take: 20,
      }));
      await request(app.getHttpServer()).get(path + '?page=0')
        .auth(await token(), { type: 'bearer' }).expect(400);
    }
    actor = admin;
    await request(app.getHttpServer()).get(path).auth(await token(), { type: 'bearer' }).expect(403);
  });

  it('saves the authors explicit sharing choice', async () => {
    await request(app.getHttpServer()).put('/api/v1/system-reviews/me')
      .auth(await token(), { type: 'bearer' })
      .set('Origin', 'http://localhost:3000').set('X-CSRF-Protection', '1')
      .send({ rating: 5, comment: 'Chia sẻ', isPublic: true }).expect(200);
    expect(reviews.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: { role: 'ROLE_TEACHER', rating: 5, comment: 'Chia sẻ', isPublic: true },
    }));
  });

  it('rejects invalid reviews and attempts to write for another account', async () => {
    for (const body of [
      { rating: 0 },
      { rating: 6 },
      { rating: 2.5 },
      { rating: '4' },
      { rating: 5, userId: randomUUID() },
      { rating: 1, comment: 'a'.repeat(1001) },
    ]) {
      await request(app.getHttpServer())
        .put('/api/v1/system-reviews/me')
        .auth(await token(), { type: 'bearer' })
        .set('Origin', 'http://localhost:3000')
        .set('X-CSRF-Protection', '1')
        .send(body)
        .expect(400);
    }
    expect(reviews.upsert).not.toHaveBeenCalled();
  });

  it('keeps the dashboard and teacher accounts for admins', async () => {
    for (const path of [
      '/api/v1/admin/overview',
      '/api/v1/admin/teacher-accounts',
    ])
      await request(app.getHttpServer())
        .get(path)
        .auth(await token(), { type: 'bearer' })
        .expect(403);
    actor = admin;
    for (const path of [
      '/api/v1/admin/overview',
      '/api/v1/admin/teacher-accounts',
    ])
      await request(app.getHttpServer())
        .get(path)
        .auth(await token(), { type: 'bearer' })
        .expect(200);
  });

  it('keeps guardian accounts for admins: lock/unlock only, password never cached', async () => {
    const guardianId = randomUUID();
    await request(app.getHttpServer())
      .get('/api/v1/admin/guardian-accounts')
      .auth(await token(), { type: 'bearer' })
      .expect(403);
    actor = admin;
    await request(app.getHttpServer())
      .get('/api/v1/admin/guardian-accounts?children=UNPLACED&sort=name&dir=asc&page=3')
      .auth(await token(), { type: 'bearer' })
      .expect(200);
    expect(guardians.page).toHaveBeenCalledWith(expect.objectContaining({ children: 'UNPLACED', sort: 'name', page: 3, pageSize: 25 }));
    await request(app.getHttpServer())
      .get('/api/v1/admin/guardian-accounts?sort=lastLogin')
      .auth(await token(), { type: 'bearer' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/admin/guardian-accounts/ids?status=DISABLED')
      .auth(await token(), { type: 'bearer' })
      .expect(200);
    expect(guardians.ids).toHaveBeenCalledWith(expect.objectContaining({ status: 'DISABLED' }));
    for (const body of [
      { status: 'PENDING_VERIFICATION' },
      { status: 'ACTIVE', fullName: 'x' },
      {},
    ])
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/guardian-accounts/${guardianId}`)
        .auth(await token(), { type: 'bearer' })
        .send(body)
        .expect(400);
    expect(guardians.update).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/guardian-accounts/${guardianId}`)
      .auth(await token(), { type: 'bearer' })
      .send({ status: 'DISABLED' })
      .expect(200);
    expect(guardians.update).toHaveBeenCalledWith(guardianId, {
      status: 'DISABLED',
    });
    const reset = await request(app.getHttpServer())
      .post(`/api/v1/admin/guardian-accounts/${guardianId}/password-reset`)
      .auth(await token(), { type: 'bearer' })
      .expect(200);
    expect(reset.headers['cache-control']).toBe('no-store');
  });

  it('changes many account statuses at once, within limits, admins only', async () => {
    const ids = (count: number) =>
      Array.from({ length: count }, () => randomUUID());
    for (const path of ['teacher-accounts', 'guardian-accounts']) {
      actor = teacher;
      await request(app.getHttpServer())
        .post(`/api/v1/admin/${path}/bulk-status`)
        .auth(await token(), { type: 'bearer' })
        .send({ userIds: ids(1), status: 'DISABLED' })
        .expect(403);
      actor = admin;
      const one = randomUUID();
      for (const body of [
        { userIds: [], status: 'DISABLED' },
        { userIds: ids(101), status: 'DISABLED' },
        { userIds: [one, one], status: 'DISABLED' },
        { userIds: ids(2), status: 'PENDING_VERIFICATION' },
        { userIds: ['not-a-uuid'], status: 'ACTIVE' },
      ])
        await request(app.getHttpServer())
          .post(`/api/v1/admin/${path}/bulk-status`)
          .auth(await token(), { type: 'bearer' })
          .send(body)
          .expect(400);
      const chosen = ids(3);
      await request(app.getHttpServer())
        .post(`/api/v1/admin/${path}/bulk-status`)
        .auth(await token(), { type: 'bearer' })
        .send({ userIds: chosen, status: 'DISABLED' })
        .expect(200);
      await request(app.getHttpServer())
        .get(`/api/v1/admin/${path}/${chosen[0]}`)
        .auth(await token(), { type: 'bearer' })
        .expect(200);
    }
    expect(accounts.bulkStatus).toHaveBeenCalledTimes(1);
    expect(guardians.bulkStatus).toHaveBeenCalledTimes(1);
    expect(guardians.detail).toHaveBeenCalledTimes(1);
  });

  it('shows the branding to everyone and lets only admins change it', async () => {
    await request(app.getHttpServer()).get('/api/v1/site-settings').expect(200);
    const logo = await request(app.getHttpServer())
      .get('/api/v1/site-settings/logo?v=abc')
      .expect(200);
    expect(logo.headers['content-type']).toMatch(/^image\/png/);
    expect(logo.headers['x-content-type-options']).toBe('nosniff');
    expect(logo.headers['cache-control']).toBe('public, max-age=86400');
    await request(app.getHttpServer())
      .patch('/api/v1/admin/site-settings')
      .auth(await token(), { type: 'bearer' })
      .send({ siteName: 'Hoa Sen' })
      .expect(403);
    actor = admin;
    await request(app.getHttpServer())
      .get('/api/v1/admin/site-settings')
      .auth(await token(), { type: 'bearer' })
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(site.getFresh).toHaveBeenCalledTimes(1);
    for (const body of [
      {},
      { siteName: '' },
      { landingScene: 'MOON' },
      { logoObjectKey: 'x' },
    ])
      await request(app.getHttpServer())
        .patch('/api/v1/admin/site-settings')
        .auth(await token(), { type: 'bearer' })
        .send(body)
        .expect(400);
    expect(site.update).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .patch('/api/v1/admin/site-settings')
      .auth(await token(), { type: 'bearer' })
      .send({ siteName: ' Hoa Sen ', tagline: '' })
      .expect(200);
    expect(site.update).toHaveBeenCalledWith({
      siteName: 'Hoa Sen',
      tagline: null,
    });
  });

  it('lets admins rename and reorder age groups but never change their ages', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/age-groups')
      .auth(await token(), { type: 'bearer' })
      .expect(403);
    actor = admin;
    for (const body of [
      { minAge: 2 },
      { name: 'Mầm', maxAge: 4 },
      { name: '  ' },
    ])
      await request(app.getHttpServer())
        .patch('/api/v1/admin/age-groups/AG_3_4')
        .auth(await token(), { type: 'bearer' })
        .send(body)
        .expect(400);
    expect(catalogue.renameAgeGroup).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .patch('/api/v1/admin/age-groups/AG_3_4')
      .auth(await token(), { type: 'bearer' })
      .send({ name: ' Mầm ' })
      .expect(200);
    expect(catalogue.renameAgeGroup).toHaveBeenCalledWith('AG_3_4', {
      name: 'Mầm',
    });
    await request(app.getHttpServer())
      .put('/api/v1/admin/age-groups/order')
      .auth(await token(), { type: 'bearer' })
      .send({ ageGroupIds: ['A', 'A'] })
      .expect(400);
    await request(app.getHttpServer())
      .put('/api/v1/admin/age-groups/order')
      .auth(await token(), { type: 'bearer' })
      .send({ ageGroupIds: ['B', 'A'] })
      .expect(200);
    expect(catalogue.reorderAgeGroups).toHaveBeenCalledWith({
      ageGroupIds: ['B', 'A'],
    });
  });

  it('lets any adult edit their own name and phone, never email or roles', async () => {
    for (const body of [
      { email: 'x@example.test' },
      { roles: ['ROLE_ADMIN'] },
      { fullName: '   ' },
      {},
    ])
      await request(app.getHttpServer())
        .patch('/api/v1/auth/profile')
        .auth(await token(), { type: 'bearer' })
        .send(body)
        .expect(400);
    expect(profiles.update).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .patch('/api/v1/auth/profile')
      .auth(await token(), { type: 'bearer' })
      .send({ fullName: ' Cô Lan ', phone: '0900' })
      .expect(200);
    expect(profiles.update).toHaveBeenCalledWith(
      expect.objectContaining({ userId: actor.userId }),
      { fullName: 'Cô Lan', phone: '0900' },
    );
  });

  it('validates a new teacher and never caches the temporary password', async () => {
    actor = admin;
    await request(app.getHttpServer())
      .post('/api/v1/admin/teacher-accounts')
      .auth(await token(), { type: 'bearer' })
      .send({ fullName: 'Cô Lan', email: 'not-an-email' })
      .expect(400);
    expect(accounts.create).not.toHaveBeenCalled();
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/teacher-accounts')
      .auth(await token(), { type: 'bearer' })
      .send({ fullName: 'Cô Lan', email: ' Lan@Example.TEST ' })
      .expect(201);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(accounts.create).toHaveBeenCalledWith({
      fullName: 'Cô Lan',
      email: 'lan@example.test',
      phone: '',
      specialization: '',
    });
  });

  it('changes the own password behind CSRF and clears the refresh cookie', async () => {
    const bearer = await token();
    const send = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/password')
        .auth(bearer, { type: 'bearer' })
        .send({
          currentPassword: 'old-password',
          newPassword: 'a-new-password',
        });
    await send().expect(403);
    const response = await send()
      .set('X-CSRF-Protection', '1')
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(String(response.headers['set-cookie'])).toMatch(
      /Expires=Thu, 01 Jan 1970/,
    );
    expect(accounts.changeOwnPassword).toHaveBeenCalledWith(actor, {
      currentPassword: 'old-password',
      newPassword: 'a-new-password',
    });
  });
});
