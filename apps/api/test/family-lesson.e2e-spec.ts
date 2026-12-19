import { randomBytes, randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { AuthSessionsRepository } from '../src/modules/auth/auth-sessions.repository.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { FamilyService } from '../src/modules/family/family.service.js';
import { LessonPlansService } from '../src/modules/lesson-plans/lesson-plans.service.js';
import { configureHttp } from '../src/common/http/configure-http.js';
import { stubStorageEnvironment, teacherFixture } from './game-asset.fixtures.js';

describe('Family and lesson HTTP contracts with mocked services', () => {
  let app: INestApplication;
  let permission: string;
  const family = {
    children: vi.fn().mockResolvedValue([]),
    createChild: vi.fn(),
    issueLoginCode: vi.fn().mockResolvedValue({ code: 'TEST' }),
    renewConsent: vi.fn(),
  };
  const plans = {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ status: 'DRAFT' }),
    save: vi.fn(),
    remove: vi.fn(),
  };
  const sid = randomUUID(),
    secret = randomBytes(48).toString('hex');
  const home = '/api/v1/family/children',
    lessons = '/api/v1/teacher/lesson-plans';
  let token: string;
  beforeAll(async () => {
    stubStorageEnvironment();
    vi.stubEnv('JWT_ACCESS_SECRET', secret);
    vi.stubEnv('AUTH_ALLOWED_ORIGINS', 'http://localhost:3000');
    vi.stubEnv('DATABASE_URL', 'postgresql://fixture:fixture@localhost:5433/fixture');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthSessionsRepository)
      .useValue({ isActive: async (id: string) => id === sid })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(UsersService)
      .useValue({
        requireActivePrincipal: async () => ({ ...teacherFixture, permissions: [permission] }),
      })
      .overrideProvider(FamilyService)
      .useValue(family)
      .overrideProvider(LessonPlansService)
      .useValue(plans)
      .compile();
    app = module.createNestApplication();
    configureHttp(app);
    await app.init();
    token = await app
      .get(JwtService)
      .signAsync(
        { sid, tokenUse: 'access' },
        {
          secret,
          subject: teacherFixture.userId,
          issuer: 'lumikids-api',
          audience: 'lumikids-web',
          algorithm: 'HS256',
          expiresIn: 900,
          jwtid: randomUUID(),
        },
      );
  });
  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });
  const api = () => request(app.getHttpServer());
  beforeEach(() => {
    vi.clearAllMocks();
    permission = 'MANAGE_FAMILY';
  });
  it.each([
    [home, 'MANAGE_FAMILY', 'MANAGE_LESSON_PLANS'],
    [lessons, 'MANAGE_LESSON_PLANS', 'MANAGE_FAMILY'],
  ])('enforces 401, 403 and 200 on %s', async (path, allowed, denied) => {
    await api().get(path).expect(401);
    permission = denied;
    await api().get(path).auth(token, { type: 'bearer' }).expect(403);
    expect(family.children).not.toHaveBeenCalled();
    expect(plans.list).not.toHaveBeenCalled();
    permission = allowed;
    await api().get(path).auth(token, { type: 'bearer' }).expect(200);
    expect(path === home ? family.children : plans.list).toHaveBeenCalledTimes(1);
  });
  it('prevents caching child login codes and validates child UUID', async () => {
    await api()
      .post(home + '/bad/login-code')
      .auth(token, { type: 'bearer' })
      .expect(400);
    await api()
      .post(home + '/' + randomUUID() + '/login-code')
      .auth(token, { type: 'bearer' })
      .expect('Cache-Control', /no-store/)
      .expect(201);
    expect(family.issueLoginCode).toHaveBeenCalledTimes(1);
  });
  it('rejects missing birth data and consent enrollment', async () => {
    await api().post(home).auth(token, { type: 'bearer' }).send({ fullName: 'Bé' }).expect(400);
    await api()
      .post(home + '/' + randomUUID() + '/renew-consent')
      .auth(token, { type: 'bearer' })
      .send({})
      .expect(400);
    expect(family.createChild).not.toHaveBeenCalled();
    expect(family.renewConsent).not.toHaveBeenCalled();
  });
  it.each([0, 30, 31])('checks block count %i and normalizes title', async (count) => {
    permission = 'MANAGE_LESSON_PLANS';
    await api()
      .post(lessons)
      .auth(token, { type: 'bearer' })
      .send({ title: ' Đếm ', blocks: Array(count).fill({ title: 'Thẻ' }) })
      .expect(count > 30 ? 400 : 201);
    if (count > 30) expect(plans.create).not.toHaveBeenCalled();
    else
      expect(plans.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: teacherFixture.userId }),
        expect.objectContaining({ title: 'Đếm' }),
      );
  });
  it('rejects zero revision, malformed filters and cross-role deletion', async () => {
    const path = lessons + '/' + randomUUID();
    await api().delete(path).auth(token, { type: 'bearer' }).expect(403);
    permission = 'MANAGE_LESSON_PLANS';
    await api()
      .put(path)
      .auth(token, { type: 'bearer' })
      .send({ revision: 0, title: 'Đếm', status: 'DRAFT' })
      .expect(400);
    await api()
      .get(lessons + '?status=OTHER')
      .auth(token, { type: 'bearer' })
      .expect(400);
    expect(plans.remove).not.toHaveBeenCalled();
    expect(plans.save).not.toHaveBeenCalled();
    expect(plans.list).not.toHaveBeenCalled();
  });
});
