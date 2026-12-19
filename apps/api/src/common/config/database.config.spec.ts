import databaseConfig from './database.config.js';

describe('database configuration', () => {
  it.each(['0', '-1', '101', '1.5', 'oops'])(
    'rejects invalid pool size %s',
    (pool) => {
      vi.stubEnv(
        'DATABASE_URL',
        'postgresql://fixture:fixture@localhost:5433/fixture',
      );
      vi.stubEnv('DATABASE_POOL_MAX', pool);
      expect(() => databaseConfig()).toThrow();
    },
  );

  it.each(['1', '10', '50', '100'])('accepts bounded pool size %s', (pool) => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://fixture:fixture@localhost:5433/fixture',
    );
    vi.stubEnv('DATABASE_POOL_MAX', pool);
    expect(databaseConfig()).toEqual({
      url: 'postgresql://fixture:fixture@localhost:5433/fixture',
      poolMax: Number(pool),
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepts a PostgreSQL URL without opening a connection', () => {
    const url = 'postgresql://fixture:fixture@localhost:5433/fixture';
    vi.stubEnv('DATABASE_URL', url);

    expect(databaseConfig()).toEqual({ url });
  });

  it.each([
    undefined,
    '',
    'https://fixture:private-password@localhost/fixture',
    'postgresql:fixture',
  ])(
    'rejects missing or invalid configuration with a sanitized message (%#)',
    (url) => {
      vi.stubEnv('DATABASE_URL', url);

      expect(() => databaseConfig()).toThrow(
        /^DATABASE_URL is required and must be a PostgreSQL connection URL\.$/,
      );
    },
  );
});
