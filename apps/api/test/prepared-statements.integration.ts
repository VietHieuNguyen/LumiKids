import { PrismaService } from '../src/prisma/prisma.service.js';

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('Prepared statements on dedicated PostgreSQL', () => {
  let db: PrismaService;
  beforeAll(async () => {
    const target = new URL(url!);
    if (
      !['postgresql:', 'postgres:'].includes(target.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      !decodeURIComponent(target.pathname).endsWith('_test')
    )
      throw Error('Dedicated local test DB required');
    db = new PrismaService({ url: url! }, { key: Buffer.alloc(32, 7) });
    await db.onModuleInit();
  });
  afterAll(async () => {
    if (db) await db.onModuleDestroy();
  });
  it('binds each new value when the SQL shape is reused', async () => {
    for (const value of [1, 2, 100])
      expect(await db.$queryRaw`SELECT ${value}::int AS value`).toEqual([
        { value },
      ]);
  });
  it('continues executing correctly after the statement-name bound', async () => {
    for (let value = 0; value < 140; value++) {
      // The generated SQL contains only this bounded integer, never external input.
      expect(
        await db.$queryRawUnsafe('SELECT ' + value + '::int AS value'),
      ).toEqual([{ value }]);
    }
  });
});
